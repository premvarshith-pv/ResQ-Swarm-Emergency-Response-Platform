import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getActiveScenario, logActivity, createNotification } from '../utils/logger';

const router = Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const roads = await prisma.roadSegment.findMany({
      where: { scenarioId: scenario.id },
      orderBy: { code: 'asc' },
    });
    return res.json({ roads });
  } catch (err) {
    return next(err);
  }
});

const updateRoadSchema = z.object({
  status: z.enum(['OPEN', 'CONGESTED', 'BLOCKED', 'RESTRICTED']),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
});

router.patch('/:id/status', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const data = updateRoadSchema.parse(req.body);
    const road = await prisma.roadSegment.update({
      where: { id: String(req.params.id) },
      data: {
        status: data.status,
        ...(data.riskLevel ? { riskLevel: data.riskLevel } : {}),
      },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'USER',
      actorName: req.user!.name,
      action: 'ROAD_STATUS_CHANGED',
      entityType: 'RoadSegment',
      entityId: road.id,
      details: { code: road.code, name: road.name, status: road.status },
    });

    if (data.status === 'BLOCKED') {
      await createNotification({
        roleTarget: 'ALL',
        type: 'ROUTE_CHANGE',
        title: `Road Blocked: ${road.name} (${road.code})`,
        message: `${road.fromName} ↔ ${road.toName} is now BLOCKED. Route Intelligence recalculation recommended.`,
        severity: 'CRITICAL',
        relatedEntityType: 'RoadSegment',
        relatedEntityId: road.id,
      });
    }

    return res.json({ road });
  } catch (err) {
    return next(err);
  }
});

export default router;
