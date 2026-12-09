import { prisma } from '../lib/prisma';

export async function logActivity(params: {
  userId?: string;
  actorType: 'USER' | 'AGENT' | 'SIMULATION' | 'SYSTEM';
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}) {
  return prisma.activityLog.create({
    data: {
      userId: params.userId,
      actorType: params.actorType,
      actorName: params.actorName,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      detailsJson: JSON.stringify(params.details || {}),
    },
  });
}

export async function createNotification(params: {
  userId?: string;
  roleTarget?: 'ADMIN' | 'COORDINATOR' | 'OPERATOR' | 'ALL';
  type: 'ALERT' | 'ROUTE_CHANGE' | 'APPROVAL_NEEDED' | 'DELIVERY_COMPLETE' | 'SHORTAGE';
  title: string;
  message: string;
  severity?: 'INFO' | 'WARNING' | 'CRITICAL' | 'SUCCESS';
  relatedEntityType?: string;
  relatedEntityId?: string;
}) {
  return prisma.notification.create({
    data: {
      userId: params.userId,
      roleTarget: params.roleTarget || 'ALL',
      type: params.type,
      title: params.title,
      message: params.message,
      severity: params.severity || 'INFO',
      relatedEntityType: params.relatedEntityType,
      relatedEntityId: params.relatedEntityId,
    },
  });
}

export async function getActiveScenario() {
  const scenario = await prisma.emergencyScenario.findFirst({
    orderBy: { createdAt: 'desc' },
  });
  if (!scenario) {
    throw new Error('No active emergency scenario found. Please load or seed a scenario.');
  }
  return scenario;
}
