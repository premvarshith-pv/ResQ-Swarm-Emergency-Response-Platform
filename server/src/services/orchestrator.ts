import { prisma } from '../lib/prisma';
import {
  AgentStepResult,
  runEmergencyIntelligenceAgent,
  runEmergencyPrioritizationAgent,
  runResourceInventoryAgent,
  runRouteIntelligenceAgent,
  runLogisticsCoordinationAgent,
  runDeliveryMonitoringAgent,
} from './agents';
import { getActiveScenario, logActivity } from '../utils/logger';

async function executeWithRetry(
  fn: () => Promise<AgentStepResult>,
  maxRetries = 1
): Promise<{ result?: AgentStepResult; error?: string; retries: number }> {
  let retries = 0;
  while (retries <= maxRetries) {
    try {
      const result = await fn();
      return { result, retries };
    } catch (err) {
      if (retries === maxRetries) {
        return { error: err instanceof Error ? err.message : 'Agent execution error', retries };
      }
      retries++;
    }
  }
  return { error: 'Unknown error', retries };
}

export async function runSwarmWorkflow(params: {
  triggerType: 'MANUAL' | 'SIMULATION' | 'ROAD_BLOCKAGE' | 'NEW_REQUEST';
  advanceSimulationStep?: boolean;
  speedMultiplier?: number;
  userId?: string;
}) {
  const scenario = await getActiveScenario();
  const wfCount = await prisma.agentWorkflow.count({ where: { scenarioId: scenario.id } });
  const workflowCode = `WF-${Date.now().toString().slice(-5)}-${wfCount + 1}`;

  const workflow = await prisma.agentWorkflow.create({
    data: {
      workflowCode,
      scenarioId: scenario.id,
      triggerType: params.triggerType,
      status: 'RUNNING',
      inputSummary: `Triggered by ${params.triggerType} for ${scenario.name}`,
    },
  });

  const steps: Array<() => Promise<AgentStepResult>> = [
    () => runEmergencyIntelligenceAgent(scenario.id),
    () => runEmergencyPrioritizationAgent(scenario.id),
    () => runResourceInventoryAgent(scenario.id),
    () => runRouteIntelligenceAgent(scenario.id),
    () => runLogisticsCoordinationAgent(scenario.id),
    () =>
      runDeliveryMonitoringAgent(
        scenario.id,
        Boolean(params.advanceSimulationStep),
        params.speedMultiplier ?? scenario.simulationSpeed
      ),
  ];

  const executions = [];
  let needsReview = false;
  let failed = false;

  for (let i = 0; i < steps.length; i++) {
    const { result, error, retries } = await executeWithRetry(steps[i], 1);
    if (result) {
      if (result.status === 'NEEDS_REVIEW') needsReview = true;
      const exec = await prisma.agentExecution.create({
        data: {
          workflowId: workflow.id,
          agentName: result.agentName,
          agentRole: result.agentRole,
          stepOrder: result.stepOrder,
          status: result.status,
          inputJson: JSON.stringify(result.input),
          outputJson: JSON.stringify(result.output),
          durationMs: result.durationMs,
          retryCount: retries,
        },
      });
      executions.push(exec);
    } else {
      failed = true;
      const exec = await prisma.agentExecution.create({
        data: {
          workflowId: workflow.id,
          agentName: `Agent Step ${i + 1}`,
          agentRole: 'Pipeline Stage',
          stepOrder: i + 1,
          status: 'FAILED',
          inputJson: '{}',
          outputJson: '{}',
          durationMs: 0,
          errorMessage: error,
          retryCount: retries,
        },
      });
      executions.push(exec);
    }
  }

  const finalStatus = failed ? 'FAILED' : needsReview ? 'NEEDS_REVIEW' : 'COMPLETED';
  const updatedWorkflow = await prisma.agentWorkflow.update({
    where: { id: workflow.id },
    data: {
      status: finalStatus,
      completedAt: new Date(),
      outputSummary: `Executed ${executions.length} agents (${finalStatus}).`,
    },
    include: { executions: { orderBy: { stepOrder: 'asc' } } },
  });

  await logActivity({
    userId: params.userId,
    actorType: 'AGENT',
    actorName: 'Swarm Orchestrator',
    action: 'WORKFLOW_EXECUTED',
    entityType: 'AgentWorkflow',
    entityId: updatedWorkflow.id,
    details: { workflowCode, triggerType: params.triggerType, status: finalStatus },
  });

  return updatedWorkflow;
}
