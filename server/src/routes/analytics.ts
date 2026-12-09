import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { getActiveScenario } from '../utils/logger';

const router = Router();

router.get('/overview', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const [requests, warehouses, vehicles, roads, deliveries, locations] = await Promise.all([
      prisma.emergencyRequest.findMany({ where: { scenarioId: scenario.id }, include: { items: true } }),
      prisma.warehouse.findMany({ where: { scenarioId: scenario.id }, include: { inventory: true } }),
      prisma.vehicle.findMany({ where: { scenarioId: scenario.id } }),
      prisma.roadSegment.findMany({ where: { scenarioId: scenario.id } }),
      prisma.delivery.findMany({ where: { scenarioId: scenario.id }, include: { items: true } }),
      prisma.affectedLocation.findMany({ where: { scenarioId: scenario.id } }),
    ]);

    const totalInventoryUnits = warehouses.reduce(
      (sum, w) => sum + w.inventory.reduce((s, i) => s + i.quantityAvailable, 0),
      0
    );
    const lowStockCount = warehouses.reduce(
      (sum, w) => sum + w.inventory.filter((i) => i.quantityAvailable < i.minThreshold).length,
      0
    );

    const activeDeliveries = deliveries.filter((d) =>
      ['APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'DELAYED'].includes(d.status)
    ).length;
    const completedDeliveries = deliveries.filter((d) => d.status === 'DELIVERED').length;
    const awaitingApproval = deliveries.filter((d) => d.status === 'AWAITING_APPROVAL').length;

    const deliveredItemsCount = deliveries
      .filter((d) => d.status === 'DELIVERED')
      .reduce((sum, d) => sum + d.items.reduce((s, i) => s + i.quantity, 0), 0);

    const avgDistanceKm =
      deliveries.length > 0
        ? Math.round((deliveries.reduce((s, d) => s + d.totalDistanceKm, 0) / deliveries.length) * 10) / 10
        : 0;

    const avgEtaMin =
      deliveries.length > 0
        ? Math.round(deliveries.reduce((s, d) => s + d.estimatedMinutes, 0) / deliveries.length)
        : 0;

    const availableVehicles = vehicles.filter((v) => v.status === 'AVAILABLE').length;
    const vehicleUtilizationPct =
      vehicles.length > 0
        ? Math.round(((vehicles.length - availableVehicles) / vehicles.length) * 100)
        : 0;

    return res.json({
      scenario,
      kpis: {
        activeEmergencies: requests.filter((r) => !['FULFILLED', 'CANCELLED'].includes(r.fulfillmentStatus)).length,
        affectedRegions: locations.filter((l) => !l.isSafeZone).length,
        totalRequests: requests.length,
        pendingRequests: requests.filter((r) => ['PENDING', 'ANALYZED'].includes(r.fulfillmentStatus)).length,
        criticalRequests: requests.filter((r) => r.severity === 'CRITICAL' && r.fulfillmentStatus !== 'FULFILLED').length,
        fulfilledRequests: requests.filter((r) => r.fulfillmentStatus === 'FULFILLED').length,
        totalInventoryUnits,
        lowStockCount,
        totalVehicles: vehicles.length,
        availableVehicles,
        vehicleUtilizationPct,
        activeDeliveries,
        awaitingApproval,
        completedDeliveries,
        deliveredItemsCount,
        blockedRoads: roads.filter((r) => r.status === 'BLOCKED').length,
        avgDistanceKm,
        avgEtaMin,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/resources', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const warehouses = await prisma.warehouse.findMany({
      where: { scenarioId: scenario.id },
      include: { inventory: true },
    });

    const byCategory: Record<string, { category: string; available: number; reserved: number }> = {};
    for (const wh of warehouses) {
      for (const inv of wh.inventory) {
        if (!byCategory[inv.category]) {
          byCategory[inv.category] = { category: inv.category, available: 0, reserved: 0 };
        }
        byCategory[inv.category].available += inv.quantityAvailable;
        byCategory[inv.category].reserved += inv.quantityReserved;
      }
    }

    return res.json({
      byCategory: Object.values(byCategory),
      byWarehouse: warehouses.map((w) => ({
        code: w.code,
        name: w.name,
        totalAvailable: w.inventory.reduce((s, i) => s + i.quantityAvailable, 0),
        totalReserved: w.inventory.reduce((s, i) => s + i.quantityReserved, 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/deliveries', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const deliveries = await prisma.delivery.findMany({
      where: { scenarioId: scenario.id },
      include: { items: true },
    });

    const statusCounts: Record<string, number> = {};
    for (const d of deliveries) {
      statusCounts[d.status] = (statusCounts[d.status] || 0) + 1;
    }

    const requests = await prisma.emergencyRequest.findMany({ where: { scenarioId: scenario.id } });
    const severityCounts: Record<string, number> = {};
    for (const r of requests) {
      severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
    }

    return res.json({
      deliveryStatusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
      requestSeverityBreakdown: Object.entries(severityCounts).map(([severity, count]) => ({ severity, count })),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/notifications', authenticate, async (_req, res, next) => {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
    return res.json({ notifications });
  } catch (err) {
    return next(err);
  }
});

router.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    const notification = await prisma.notification.update({
      where: { id: String(req.params.id) },
      data: { isRead: true },
    });
    return res.json({ notification });
  } catch (err) {
    return next(err);
  }
});

export default router;
