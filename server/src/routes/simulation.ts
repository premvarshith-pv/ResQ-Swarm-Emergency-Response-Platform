import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { seedDatabase } from '../../prisma/seed';
import { runSwarmWorkflow } from '../services/orchestrator';
import { runDeliveryMonitoringAgent, runRouteIntelligenceAgent } from '../services/agents';
import { calculateDeterministicPriority } from '../services/priorityService';
import { getActiveScenario, logActivity, createNotification } from '../utils/logger';

const router = Router();

let simTimer: NodeJS.Timeout | null = null;

async function runSimulationTick() {
  try {
    const scenario = await prisma.emergencyScenario.findFirst({ orderBy: { createdAt: 'desc' } });
    if (!scenario || scenario.status !== 'ACTIVE') return;

    await prisma.emergencyScenario.update({
      where: { id: scenario.id },
      data: { tickCount: { increment: 1 } },
    });

    await runSwarmWorkflow({
      triggerType: 'SIMULATION',
      advanceSimulationStep: true,
      speedMultiplier: scenario.simulationSpeed,
    });
  } catch (err) {
    console.error('Simulation tick error:', err);
  }
}

function ensureSimLoop(speed: number) {
  if (simTimer) clearInterval(simTimer);
  const intervalMs = Math.max(2000, Math.round(5000 / Math.max(0.5, speed)));
  simTimer = setInterval(runSimulationTick, intervalMs);
}

router.get('/status', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    return res.json({ scenario });
  } catch (err) {
    return next(err);
  }
});

router.post('/start', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const updated = await prisma.emergencyScenario.update({
      where: { id: scenario.id },
      data: { status: 'ACTIVE' },
    });
    ensureSimLoop(updated.simulationSpeed);

    await logActivity({
      userId: req.user!.id,
      actorType: 'SIMULATION',
      actorName: req.user!.name,
      action: 'SIMULATION_STARTED',
      entityType: 'EmergencyScenario',
      entityId: updated.id,
      details: { speed: updated.simulationSpeed },
    });

    // Run immediate first tick
    const workflow = await runSwarmWorkflow({
      triggerType: 'SIMULATION',
      advanceSimulationStep: true,
      speedMultiplier: updated.simulationSpeed,
      userId: req.user!.id,
    });

    return res.json({ scenario: updated, workflow });
  } catch (err) {
    return next(err);
  }
});

router.post('/pause', authenticate, async (req: AuthRequest, res, next) => {
  try {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    const scenario = await getActiveScenario();
    const updated = await prisma.emergencyScenario.update({
      where: { id: scenario.id },
      data: { status: 'PAUSED' },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'SIMULATION',
      actorName: req.user!.name,
      action: 'SIMULATION_PAUSED',
      entityType: 'EmergencyScenario',
      entityId: updated.id,
    });

    return res.json({ scenario: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/resume', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const updated = await prisma.emergencyScenario.update({
      where: { id: scenario.id },
      data: { status: 'ACTIVE' },
    });
    ensureSimLoop(updated.simulationSpeed);

    await logActivity({
      userId: req.user!.id,
      actorType: 'SIMULATION',
      actorName: req.user!.name,
      action: 'SIMULATION_RESUMED',
      entityType: 'EmergencyScenario',
      entityId: updated.id,
    });

    return res.json({ scenario: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/step', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const scenario = await getActiveScenario();
    await prisma.emergencyScenario.update({
      where: { id: scenario.id },
      data: { tickCount: { increment: 1 } },
    });
    const workflow = await runSwarmWorkflow({
      triggerType: 'SIMULATION',
      advanceSimulationStep: true,
      speedMultiplier: scenario.simulationSpeed,
      userId: req.user!.id,
    });
    return res.json({ workflow });
  } catch (err) {
    return next(err);
  }
});

router.post('/speed', authenticate, async (req, res, next) => {
  try {
    const speed = Math.min(4, Math.max(0.5, Number(req.body.speed || 1)));
    const scenario = await getActiveScenario();
    const updated = await prisma.emergencyScenario.update({
      where: { id: scenario.id },
      data: { simulationSpeed: speed },
    });
    if (updated.status === 'ACTIVE') ensureSimLoop(speed);
    return res.json({ scenario: updated });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset', authenticate, async (_req, res, next) => {
  try {
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    const result = await seedDatabase(prisma);
    const scenario = await getActiveScenario();
    return res.json({ message: 'Operation Flood Shield reset to initial state', scenario, result });
  } catch (err) {
    return next(err);
  }
});

router.post('/block-road', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const roadCode = req.body.roadCode || 'RD-04';
    const road = await prisma.roadSegment.findFirst({
      where: { scenarioId: scenario.id, code: roadCode },
    });
    if (!road) return res.status(404).json({ error: 'Road segment not found' });

    const updatedRoad = await prisma.roadSegment.update({
      where: { id: road.id },
      data: { status: 'BLOCKED', riskLevel: 'CRITICAL' },
    });

    await createNotification({
      roleTarget: 'ALL',
      type: 'ROUTE_CHANGE',
      title: `Simulated Road Blockage: ${road.name}`,
      message: `${road.code} (${road.fromName} ↔ ${road.toName}) flooded & BLOCKED. Swarm recalculating routes.`,
      severity: 'CRITICAL',
      relatedEntityType: 'RoadSegment',
      relatedEntityId: road.id,
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'SIMULATION',
      actorName: req.user!.name,
      action: 'ROAD_BLOCKED',
      entityType: 'RoadSegment',
      entityId: road.id,
      details: { code: road.code, name: road.name },
    });

    const routeResult = await runRouteIntelligenceAgent(scenario.id);
    const monitorResult = await runDeliveryMonitoringAgent(scenario.id, false);

    return res.json({
      road: updatedRoad,
      routeIntelligence: routeResult.output,
      deliveryMonitoring: monitorResult.output,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/restore-road', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const roadCode = req.body.roadCode;
    const road = roadCode
      ? await prisma.roadSegment.findFirst({ where: { scenarioId: scenario.id, code: roadCode } })
      : await prisma.roadSegment.findFirst({ where: { scenarioId: scenario.id, status: 'BLOCKED' } });

    if (!road) return res.status(404).json({ error: 'No blocked road found to restore' });

    const updatedRoad = await prisma.roadSegment.update({
      where: { id: road.id },
      data: { status: 'OPEN', riskLevel: 'LOW' },
    });

    await logActivity({
      userId: req.user!.id,
      actorType: 'SIMULATION',
      actorName: req.user!.name,
      action: 'ROAD_RESTORED',
      entityType: 'RoadSegment',
      entityId: road.id,
      details: { code: road.code, name: road.name },
    });

    return res.json({ road: updatedRoad });
  } catch (err) {
    return next(err);
  }
});

router.post('/generate-request', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const locations = await prisma.affectedLocation.findMany({ where: { scenarioId: scenario.id } });
    const loc = locations[Math.floor(Math.random() * locations.length)];
    const urgent = Boolean(req.body.urgent);
    const severity = urgent ? 'CRITICAL' : ['HIGH', 'MEDIUM'][Math.floor(Math.random() * 2)];
    const people = urgent ? 1400 : 600 + Math.floor(Math.random() * 1200);
    const items = urgent
      ? [
          { category: 'MEDICAL_KITS', quantityRequired: 55 },
          { category: 'DRINKING_WATER', quantityRequired: 140 },
        ]
      : [
          { category: 'FOOD_PACKETS', quantityRequired: 160 },
          { category: 'HYGIENE_KITS', quantityRequired: 90 },
        ];

    const priority = calculateDeterministicPriority({
      severity,
      affectedPeople: people,
      createdAt: new Date(),
      items,
      accessibilityStatus: loc.accessibilityStatus,
    });

    const count = await prisma.emergencyRequest.count({ where: { scenarioId: scenario.id } });
    const requestCode = `REQ-${1001 + count + Math.floor(Math.random() * 90)}`;

    const created = await prisma.emergencyRequest.create({
      data: {
        requestCode,
        scenarioId: scenario.id,
        locationId: loc.id,
        emergencyType: urgent ? 'FLOOD' : 'SUPPLY_DISRUPTION',
        severity,
        affectedPeople: people,
        rawReport: urgent
          ? `SIMULATED URGENT ALERT: Flash surge at ${loc.name} requiring immediate medical kits and drinking water.`
          : `SIMULATED REPORT: ${loc.name} shelter requesting supplemental food and hygiene kits.`,
        summary: `${severity} simulated request at ${loc.name}`,
        accessibilityStatus: loc.accessibilityStatus,
        fulfillmentStatus: 'PENDING',
        priorityScore: priority.score,
        priorityExplanation: priority.explanation,
        createdById: req.user!.id,
        items: { create: items },
      },
      include: { location: true, items: true },
    });

    return res.status(201).json({ request: created });
  } catch (err) {
    return next(err);
  }
});

export default router;
