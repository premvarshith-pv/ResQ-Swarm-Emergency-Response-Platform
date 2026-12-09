import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { getActiveScenario, logActivity } from '../utils/logger';

const router = Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const vehicles = await prisma.vehicle.findMany({
      where: { scenarioId: scenario.id },
      include: {
        deliveries: {
          where: { status: { in: ['APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'DELAYED', 'AWAITING_APPROVAL'] } },
          include: { request: { include: { location: true } } },
        },
      },
      orderBy: { code: 'asc' },
    });
    return res.json({ vehicles });
  } catch (err) {
    return next(err);
  }
});

const createVehicleSchema = z.object({
  name: z.string().min(2),
  type: z.enum(['TRUCK', 'BOAT', 'VAN', 'HELICOPTER', 'AMBULANCE']),
  capacity: z.number().int().min(50).max(5000),
  driverName: z.string().min(2),
});

router.post('/', authenticate, requireRole('ADMIN', 'COORDINATOR'), async (req: AuthRequest, res, next) => {
  try {
    const data = createVehicleSchema.parse(req.body);
    const scenario = await getActiveScenario();
    const centralWh = await prisma.warehouse.findFirst({
      where: { scenarioId: scenario.id },
      orderBy: { code: 'asc' },
    });

    const count = await prisma.vehicle.count({ where: { scenarioId: scenario.id } });
    const code = `VEH-${String(count + 1).padStart(2, '0')}`;

    const vehicle = await prisma.vehicle.create({
      data: {
        scenarioId: scenario.id,
        code,
        name: data.name,
        type: data.type,
        capacity: data.capacity,
        status: 'AVAILABLE',
        currentLat: centralWh?.latitude ?? 40.425,
        currentLng: centralWh?.longitude ?? -82.395,
        driverName: data.driverName,
      },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'USER',
      actorName: req.user!.name,
      action: 'VEHICLE_ADDED',
      entityType: 'Vehicle',
      entityId: vehicle.id,
      details: { code: vehicle.code, type: vehicle.type, capacity: vehicle.capacity },
    });

    return res.status(201).json({ vehicle });
  } catch (err) {
    return next(err);
  }
});

const updateStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'ASSIGNED', 'IN_TRANSIT', 'MAINTENANCE']),
});

router.patch('/:id/status', authenticate, requireRole('ADMIN', 'COORDINATOR', 'OPERATOR'), async (req: AuthRequest, res, next) => {
  try {
    const { status } = updateStatusSchema.parse(req.body);
    const updated = await prisma.vehicle.update({
      where: { id: String(req.params.id) },
      data: { status },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'USER',
      actorName: req.user!.name,
      action: 'VEHICLE_STATUS_CHANGED',
      entityType: 'Vehicle',
      entityId: updated.id,
      details: { code: updated.code, status },
    });

    return res.json({ vehicle: updated });
  } catch (err) {
    return next(err);
  }
});

export default router;
