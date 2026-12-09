import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { calculateDeterministicPriority } from '../services/priorityService';
import { getActiveScenario, logActivity, createNotification } from '../utils/logger';

const router = Router();

const createEmergencySchema = z.object({
  locationId: z.string().min(1),
  emergencyType: z.enum(['FLOOD', 'EARTHQUAKE', 'CYCLONE', 'FIRE', 'SUPPLY_DISRUPTION']),
  severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  affectedPeople: z.number().int().min(1),
  rawReport: z.string().min(5),
  accessibilityStatus: z.enum(['ACCESSIBLE', 'PARTIAL', 'ISOLATED']).optional().default('ACCESSIBLE'),
  items: z
    .array(
      z.object({
        category: z.enum([
          'DRINKING_WATER',
          'FOOD_PACKETS',
          'MEDICAL_KITS',
          'BLANKETS',
          'RESCUE_EQUIPMENT',
          'HYGIENE_KITS',
        ]),
        quantityRequired: z.number().int().min(1),
      })
    )
    .min(1),
});

const updateEmergencySchema = z.object({
  severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']).optional(),
  fulfillmentStatus: z
    .enum(['PENDING', 'ANALYZED', 'PLANNED', 'IN_PROGRESS', 'PARTIAL', 'FULFILLED', 'CANCELLED'])
    .optional(),
  accessibilityStatus: z.enum(['ACCESSIBLE', 'PARTIAL', 'ISOLATED']).optional(),
  priorityScore: z.number().min(0).max(150).optional(),
  manualOverride: z.boolean().optional(),
  summary: z.string().optional(),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const { severity, status, search } = req.query;

    const requests = await prisma.emergencyRequest.findMany({
      where: {
        scenarioId: scenario.id,
        ...(severity && severity !== 'ALL' ? { severity: String(severity) } : {}),
        ...(status && status !== 'ALL' ? { fulfillmentStatus: String(status) } : {}),
      },
      include: {
        location: true,
        items: true,
        deliveries: {
          include: { vehicle: true, warehouse: true, items: true },
        },
      },
      orderBy: [{ priorityScore: 'desc' }, { createdAt: 'asc' }],
    });

    const filtered = search
      ? requests.filter(
          (r) =>
            r.location.name.toLowerCase().includes(String(search).toLowerCase()) ||
            r.requestCode.toLowerCase().includes(String(search).toLowerCase()) ||
            r.rawReport.toLowerCase().includes(String(search).toLowerCase())
        )
      : requests;

    return res.json({ requests: filtered });
  } catch (err) {
    return next(err);
  }
});

router.get('/locations', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const locations = await prisma.affectedLocation.findMany({
      where: { scenarioId: scenario.id },
      include: {
        requests: {
          include: { items: true },
        },
      },
      orderBy: { code: 'asc' },
    });
    return res.json({ locations });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const request = await prisma.emergencyRequest.findUnique({
      where: { id: String(req.params.id) },
      include: {
        location: true,
        items: true,
        createdBy: { select: { id: true, name: true, role: true } },
        deliveries: {
          include: { warehouse: true, vehicle: true, items: true },
        },
      },
    });
    if (!request) {
      return res.status(404).json({ error: 'Emergency request not found' });
    }
    return res.json({ request });
  } catch (err) {
    return next(err);
  }
});

router.post('/', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const data = createEmergencySchema.parse(req.body);
    const scenario = await getActiveScenario();

    const location = await prisma.affectedLocation.findUnique({ where: { id: data.locationId } });
    if (!location) {
      return res.status(404).json({ error: 'Affected location not found' });
    }

    const now = new Date();
    const priority = calculateDeterministicPriority({
      severity: data.severity,
      affectedPeople: data.affectedPeople,
      createdAt: now,
      items: data.items,
      accessibilityStatus: data.accessibilityStatus,
    });

    const count = await prisma.emergencyRequest.count({ where: { scenarioId: scenario.id } });
    const requestCode = `REQ-${1001 + count + Math.floor(Math.random() * 90)}`;

    const created = await prisma.emergencyRequest.create({
      data: {
        requestCode,
        scenarioId: scenario.id,
        locationId: data.locationId,
        emergencyType: data.emergencyType,
        severity: data.severity,
        affectedPeople: data.affectedPeople,
        rawReport: data.rawReport,
        summary: `${data.severity} ${data.emergencyType.toLowerCase().replace('_', ' ')} report at ${location.name}`,
        accessibilityStatus: data.accessibilityStatus,
        fulfillmentStatus: 'PENDING',
        priorityScore: priority.score,
        priorityExplanation: priority.explanation,
        createdById: req.user!.id,
        items: {
          create: data.items,
        },
      },
      include: { location: true, items: true },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'USER',
      actorName: req.user!.name,
      action: 'REQUEST_CREATED',
      entityType: 'EmergencyRequest',
      entityId: created.id,
      details: { requestCode: created.requestCode, severity: created.severity, location: location.name },
    });

    if (created.severity === 'CRITICAL') {
      await createNotification({
        roleTarget: 'ALL',
        type: 'ALERT',
        title: `Critical Emergency: ${created.requestCode}`,
        message: `${location.name} reported a CRITICAL ${created.emergencyType} affecting ${created.affectedPeople} people.`,
        severity: 'CRITICAL',
        relatedEntityType: 'EmergencyRequest',
        relatedEntityId: created.id,
      });
    }

    return res.status(201).json({ request: created });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id',
  authenticate,
  requireRole('ADMIN', 'COORDINATOR'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = updateEmergencySchema.parse(req.body);
      const existing = await prisma.emergencyRequest.findUnique({
        where: { id: String(req.params.id) },
        include: { items: true },
      });
      if (!existing) {
        return res.status(404).json({ error: 'Emergency request not found' });
      }

      let priorityScore = data.priorityScore ?? existing.priorityScore;
      let priorityExplanation = existing.priorityExplanation;

      if (data.severity && !data.manualOverride && data.priorityScore === undefined) {
        const calc = calculateDeterministicPriority({
          severity: data.severity,
          affectedPeople: existing.affectedPeople,
          createdAt: existing.createdAt,
          items: existing.items,
          accessibilityStatus: data.accessibilityStatus ?? existing.accessibilityStatus,
        });
        priorityScore = calc.score;
        priorityExplanation = calc.explanation;
      } else if (data.manualOverride || data.priorityScore !== undefined) {
        priorityExplanation = `Manual coordinator override by ${req.user!.name} (score: ${priorityScore})`;
      }

      const updated = await prisma.emergencyRequest.update({
        where: { id: String(req.params.id) },
        data: {
          ...data,
          priorityScore,
          priorityExplanation,
        },
        include: { location: true, items: true },
      });

      await logActivity({
        userId: req.user!.id,
        actorType: 'USER',
        actorName: req.user!.name,
        action: 'REQUEST_UPDATED',
        entityType: 'EmergencyRequest',
        entityId: updated.id,
        details: data,
      });

      return res.json({ request: updated });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
