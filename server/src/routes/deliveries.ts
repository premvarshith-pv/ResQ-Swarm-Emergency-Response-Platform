import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { planRouteWithAlternative } from '../services/routePlanner';
import { completeDeliveryTransaction } from '../services/agents';
import { getActiveScenario, logActivity, createNotification } from '../utils/logger';

const router = Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const { status } = req.query;
    const deliveries = await prisma.delivery.findMany({
      where: {
        scenarioId: scenario.id,
        ...(status && status !== 'ALL' ? { status: String(status) } : {}),
      },
      include: {
        request: { include: { location: true } },
        warehouse: true,
        vehicle: true,
        items: true,
        approvedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return res.json({ deliveries });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const delivery = await prisma.delivery.findUnique({
      where: { id: String(req.params.id) },
      include: {
        request: { include: { location: true, items: true } },
        warehouse: true,
        vehicle: true,
        items: true,
        approvedBy: { select: { id: true, name: true, role: true } },
      },
    });
    if (!delivery) {
      return res.status(404).json({ error: 'Delivery not found' });
    }
    return res.json({ delivery });
  } catch (err) {
    return next(err);
  }
});

const createDeliverySchema = z.object({
  requestId: z.string().min(1),
  warehouseId: z.string().min(1),
  vehicleId: z.string().min(1),
  items: z.array(z.object({ category: z.string(), quantity: z.number().int().min(1) })).min(1),
  notes: z.string().optional(),
});

router.post(
  '/',
  authenticate,
  requireRole('ADMIN', 'COORDINATOR'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = createDeliverySchema.parse(req.body);
      const scenario = await getActiveScenario();

      const [request, warehouse, vehicle, roads] = await Promise.all([
        prisma.emergencyRequest.findUnique({ where: { id: data.requestId }, include: { location: true, items: true } }),
        prisma.warehouse.findUnique({ where: { id: data.warehouseId } }),
        prisma.vehicle.findUnique({ where: { id: data.vehicleId } }),
        prisma.roadSegment.findMany({ where: { scenarioId: scenario.id } }),
      ]);

      if (!request || !warehouse || !vehicle) {
        return res.status(404).json({ error: 'Request, warehouse, or vehicle not found' });
      }

      if (vehicle.status !== 'AVAILABLE') {
        return res.status(400).json({ error: `Vehicle ${vehicle.code} is currently ${vehicle.status}` });
      }

      const totalUnits = data.items.reduce((s, i) => s + i.quantity, 0);
      if (totalUnits > vehicle.capacity) {
        return res.status(400).json({
          error: `Total units (${totalUnits}) exceed vehicle ${vehicle.code} capacity (${vehicle.capacity})`,
        });
      }

      const routeComp = planRouteWithAlternative(roads, warehouse.code, request.location.code);
      if (!routeComp.recommended.feasible) {
        return res.status(400).json({ error: routeComp.recommended.explanation });
      }

      const delivery = await prisma.$transaction(async (tx) => {
        for (const item of data.items) {
          const inv = await tx.inventoryItem.findUnique({
            where: { warehouseId_category: { warehouseId: warehouse.id, category: item.category } },
          });
          if (!inv || inv.quantityAvailable < item.quantity) {
            throw new Error(`Insufficient ${item.category} in ${warehouse.code}`);
          }
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: {
              quantityAvailable: { decrement: item.quantity },
              quantityReserved: { increment: item.quantity },
            },
          });

          const reqItem = request.items.find((ri) => ri.category === item.category);
          if (reqItem) {
            await tx.emergencyRequestItem.update({
              where: { id: reqItem.id },
              data: { quantityAllocated: { increment: item.quantity } },
            });
          }
        }

        await tx.vehicle.update({
          where: { id: vehicle.id },
          data: { status: 'ASSIGNED', currentLat: warehouse.latitude, currentLng: warehouse.longitude },
        });

        await tx.emergencyRequest.update({
          where: { id: request.id },
          data: { fulfillmentStatus: 'PLANNED' },
        });

        const count = await tx.delivery.count({ where: { scenarioId: scenario.id } });
        const deliveryCode = `DEL-${5001 + count + Math.floor(Math.random() * 50)}`;

        return tx.delivery.create({
          data: {
            deliveryCode,
            scenarioId: scenario.id,
            requestId: request.id,
            warehouseId: warehouse.id,
            vehicleId: vehicle.id,
            status: 'AWAITING_APPROVAL',
            routeJson: JSON.stringify(routeComp.recommended.nodes),
            alternativeJson: routeComp.alternative ? JSON.stringify(routeComp.alternative.nodes) : null,
            totalDistanceKm: routeComp.recommended.totalDistanceKm,
            estimatedMinutes: routeComp.recommended.estimatedMinutes,
            progressPct: 0,
            currentLat: warehouse.latitude,
            currentLng: warehouse.longitude,
            notes: data.notes || routeComp.recommended.explanation,
            items: { create: data.items },
          },
          include: { items: true, vehicle: true, warehouse: true, request: { include: { location: true } } },
        });
      });

      await logActivity({
        userId: req.user!.id,
        actorType: 'USER',
        actorName: req.user!.name,
        action: 'DELIVERY_CREATED',
        entityType: 'Delivery',
        entityId: delivery.id,
        details: { deliveryCode: delivery.deliveryCode },
      });

      return res.status(201).json({ delivery });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/approve',
  authenticate,
  requireRole('ADMIN', 'COORDINATOR'),
  async (req: AuthRequest, res, next) => {
    try {
      const del = await prisma.delivery.findUnique({ where: { id: String(req.params.id) } });
      if (!del) return res.status(404).json({ error: 'Delivery not found' });
      if (!['PROPOSED', 'AWAITING_APPROVAL'].includes(del.status)) {
        return res.status(400).json({ error: `Cannot approve delivery in status ${del.status}` });
      }

      const updated = await prisma.$transaction(async (tx) => {
        const d = await tx.delivery.update({
          where: { id: del.id },
          data: {
            status: 'DISPATCHED',
            approvedById: req.user!.id,
            approvedAt: new Date(),
            dispatchedAt: new Date(),
          },
          include: { vehicle: true, warehouse: true, request: { include: { location: true } }, items: true },
        });

        if (d.vehicleId) {
          await tx.vehicle.update({ where: { id: d.vehicleId }, data: { status: 'IN_TRANSIT' } });
        }
        await tx.emergencyRequest.update({
          where: { id: d.requestId },
          data: { fulfillmentStatus: 'IN_PROGRESS' },
        });
        return d;
      });

      await logActivity({
        userId: req.user!.id,
        actorType: 'USER',
        actorName: req.user!.name,
        action: 'DELIVERY_APPROVED_AND_DISPATCHED',
        entityType: 'Delivery',
        entityId: updated.id,
        details: { deliveryCode: updated.deliveryCode },
      });

      return res.json({ delivery: updated });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/reject',
  authenticate,
  requireRole('ADMIN', 'COORDINATOR'),
  async (req: AuthRequest, res, next) => {
    try {
      const del = await prisma.delivery.findUnique({
        where: { id: String(req.params.id) },
        include: { items: true, request: { include: { items: true } } },
      });
      if (!del) return res.status(404).json({ error: 'Delivery not found' });
      if (del.status === 'DELIVERED' || del.status === 'CANCELLED') {
        return res.status(400).json({ error: `Delivery already ${del.status}` });
      }

      const updated = await prisma.$transaction(async (tx) => {
        for (const item of del.items) {
          const inv = await tx.inventoryItem.findUnique({
            where: { warehouseId_category: { warehouseId: del.warehouseId, category: item.category } },
          });
          if (inv) {
            await tx.inventoryItem.update({
              where: { id: inv.id },
              data: {
                quantityAvailable: { increment: item.quantity },
                quantityReserved: Math.max(0, inv.quantityReserved - item.quantity),
              },
            });
          }
          const reqItem = del.request.items.find((ri) => ri.category === item.category);
          if (reqItem) {
            await tx.emergencyRequestItem.update({
              where: { id: reqItem.id },
              data: { quantityAllocated: Math.max(0, reqItem.quantityAllocated - item.quantity) },
            });
          }
        }

        if (del.vehicleId) {
          await tx.vehicle.update({ where: { id: del.vehicleId }, data: { status: 'AVAILABLE' } });
        }

        await tx.emergencyRequest.update({
          where: { id: del.requestId },
          data: { fulfillmentStatus: 'PENDING' },
        });

        return tx.delivery.update({
          where: { id: del.id },
          data: { status: 'CANCELLED', notes: `Rejected by ${req.user!.name}` },
        });
      });

      await logActivity({
        userId: req.user!.id,
        actorType: 'USER',
        actorName: req.user!.name,
        action: 'DELIVERY_REJECTED',
        entityType: 'Delivery',
        entityId: updated.id,
        details: { deliveryCode: updated.deliveryCode },
      });

      return res.json({ delivery: updated });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch('/:id/status', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'DELAYED', 'DELIVERED', 'CANCELLED']),
      vehicleId: z.string().optional(),
    });
    const data = schema.parse(req.body);

    if (data.status === 'DELIVERED') {
      const completed = await completeDeliveryTransaction(String(req.params.id), req.user!.name, req.user!.id);
      return res.json({ delivery: completed });
    }

    const updated = await prisma.delivery.update({
      where: { id: String(req.params.id) },
      data: {
        status: data.status,
        ...(data.vehicleId ? { vehicleId: data.vehicleId } : {}),
      },
      include: { vehicle: true, warehouse: true, request: { include: { location: true } }, items: true },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'USER',
      actorName: req.user!.name,
      action: 'DELIVERY_STATUS_UPDATED',
      entityType: 'Delivery',
      entityId: updated.id,
      details: { deliveryCode: updated.deliveryCode, status: data.status },
    });

    return res.json({ delivery: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/complete', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const completed = await completeDeliveryTransaction(String(req.params.id), req.user!.name, req.user!.id);
    return res.json({ delivery: completed });
  } catch (err) {
    return next(err);
  }
});

export default router;
