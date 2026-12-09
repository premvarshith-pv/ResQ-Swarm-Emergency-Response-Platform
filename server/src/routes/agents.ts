import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { runSwarmWorkflow } from '../services/orchestrator';
import { planRouteWithAlternative } from '../services/routePlanner';
import { aiProvider } from '../services/aiProvider';
import { getActiveScenario } from '../utils/logger';

const router = Router();

router.post('/run', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const workflow = await runSwarmWorkflow({
      triggerType: 'MANUAL',
      advanceSimulationStep: false,
      userId: req.user!.id,
    });
    return res.status(201).json({ workflow });
  } catch (err) {
    return next(err);
  }
});

router.get('/workflows', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const workflows = await prisma.agentWorkflow.findMany({
      where: { scenarioId: scenario.id },
      include: { executions: { orderBy: { stepOrder: 'asc' } } },
      orderBy: { startedAt: 'desc' },
      take: 20,
    });
    return res.json({ workflows });
  } catch (err) {
    return next(err);
  }
});

router.get('/workflows/:id', authenticate, async (req, res, next) => {
  try {
    const workflow = await prisma.agentWorkflow.findUnique({
      where: { id: String(req.params.id) },
      include: { executions: { orderBy: { stepOrder: 'asc' } } },
    });
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }
    return res.json({ workflow });
  } catch (err) {
    return next(err);
  }
});

router.get('/activity', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const executions = await prisma.agentExecution.findMany({
      where: { workflow: { scenarioId: scenario.id } },
      orderBy: { executedAt: 'desc' },
      take: 100,
    });

    const agentNames = [
      'Emergency Intelligence Agent',
      'Emergency Prioritization Agent',
      'Resource Inventory Agent',
      'Route Intelligence Agent',
      'Logistics Coordination Agent',
      'Delivery Monitoring Agent',
    ];

    const agents = agentNames.map((name) => {
      const myExecs = executions.filter((e) => e.agentName === name);
      const latest = myExecs[0];
      const completedTasks = myExecs.filter((e) => e.status === 'COMPLETED' || e.status === 'NEEDS_REVIEW').length;
      const failedTasks = myExecs.filter((e) => e.status === 'FAILED').length;
      return {
        agentName: name,
        agentRole: latest?.agentRole || 'Specialized Swarm Agent',
        status: latest?.status || 'IDLE',
        latestOutput: latest ? JSON.parse(latest.outputJson) : null,
        executionTimeMs: latest?.durationMs || 0,
        lastExecutedAt: latest?.executedAt || null,
        completedTasks,
        failedTasks,
      };
    });

    const logs = await prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return res.json({
      aiStatus: aiProvider.getStatus(),
      agents,
      timeline: logs,
    });
  } catch (err) {
    return next(err);
  }
});

const routePlanSchema = z.object({
  originCode: z.string().min(1),
  destinationCode: z.string().min(1),
});

router.post('/route-plan', authenticate, async (req, res, next) => {
  try {
    const { originCode, destinationCode } = routePlanSchema.parse(req.body);
    const scenario = await getActiveScenario();
    const roads = await prisma.roadSegment.findMany({ where: { scenarioId: scenario.id } });
    const comparison = planRouteWithAlternative(roads, originCode, destinationCode);
    return res.json({ comparison });
  } catch (err) {
    return next(err);
  }
});

export default router;
