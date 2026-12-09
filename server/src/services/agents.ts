import { prisma } from '../lib/prisma';
import { aiProvider } from './aiProvider';
import { calculateDeterministicPriority } from './priorityService';
import { planRouteWithAlternative, RouteNode } from './routePlanner';
import { createNotification, logActivity } from '../utils/logger';

export interface AgentStepResult {
  agentName: string;
  agentRole: string;
  stepOrder: number;
  status: 'COMPLETED' | 'NEEDS_REVIEW' | 'FAILED';
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  durationMs: number;
}

// Agent 1: Emergency Intelligence Agent
export async function runEmergencyIntelligenceAgent(scenarioId: string): Promise<AgentStepResult> {
  const start = Date.now();
  const requests = await prisma.emergencyRequest.findMany({
    where: {
      scenarioId,
      fulfillmentStatus: { in: ['PENDING', 'ANALYZED', 'PARTIAL', 'IN_PROGRESS'] },
    },
    include: { location: true, items: true },
  });

  const payload = requests.map((r) => ({
    requestCode: r.requestCode,
    locationName: r.location.name,
    emergencyType: r.emergencyType,
    severity: r.severity,
    affectedPeople: r.affectedPeople,
    rawReport: r.rawReport,
    accessibilityStatus: r.accessibilityStatus,
  }));

  const analysis = await aiProvider.analyzeEmergencyReports(payload);

  // Mark PENDING requests as ANALYZED
  const pendingIds = requests.filter((r) => r.fulfillmentStatus === 'PENDING').map((r) => r.id);
  if (pendingIds.length > 0) {
    await prisma.emergencyRequest.updateMany({
      where: { id: { in: pendingIds } },
      data: {
        fulfillmentStatus: 'ANALYZED',
        uncertaintyNotes: analysis.uncertaintyIndicators.join(' | '),
      },
    });
  }

  return {
    agentName: 'Emergency Intelligence Agent',
    agentRole: 'Report Analysis & Extraction',
    stepOrder: 1,
    status: 'COMPLETED',
    input: { analyzedRequestsCount: requests.length },
    output: {
      provider: analysis.provider,
      summary: analysis.summary,
      criticalLocations: analysis.criticalLocations,
      recommendedActions: analysis.recommendedActions,
      uncertaintyIndicators: analysis.uncertaintyIndicators,
    },
    durationMs: Math.max(15, Date.now() - start),
  };
}

// Agent 2: Emergency Prioritization Agent
export async function runEmergencyPrioritizationAgent(scenarioId: string): Promise<AgentStepResult> {
  const start = Date.now();
  const openRequests = await prisma.emergencyRequest.findMany({
    where: {
      scenarioId,
      fulfillmentStatus: { notIn: ['FULFILLED', 'CANCELLED'] },
    },
    include: { location: true, items: true },
  });

  const scored = openRequests.map((r) => {
    if (r.manualOverride) {
      return {
        id: r.id,
        requestCode: r.requestCode,
        locationName: r.location.name,
        severity: r.severity,
        score: r.priorityScore,
        explanation: r.priorityExplanation || 'Manual coordinator override',
      };
    }
    const calc = calculateDeterministicPriority({
      severity: r.severity,
      affectedPeople: r.affectedPeople,
      createdAt: r.createdAt,
      items: r.items,
      accessibilityStatus: r.accessibilityStatus,
    });
    return {
      id: r.id,
      requestCode: r.requestCode,
      locationName: r.location.name,
      severity: r.severity,
      score: calc.score,
      explanation: calc.explanation,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  for (let i = 0; i < scored.length; i++) {
    await prisma.emergencyRequest.update({
      where: { id: scored[i].id },
      data: {
        priorityScore: scored[i].score,
        priorityRank: i + 1,
        priorityExplanation: scored[i].explanation,
      },
    });
  }

  return {
    agentName: 'Emergency Prioritization Agent',
    agentRole: 'Deterministic Urgency Scoring',
    stepOrder: 2,
    status: 'COMPLETED',
    input: { openRequestsCount: openRequests.length },
    output: {
      topRanked: scored.slice(0, 5).map((s, idx) => ({
        rank: idx + 1,
        requestCode: s.requestCode,
        location: s.locationName,
        severity: s.severity,
        score: s.score,
        explanation: s.explanation,
      })),
    },
    durationMs: Math.max(10, Date.now() - start),
  };
}

// Agent 3: Resource Inventory Agent
export async function runResourceInventoryAgent(scenarioId: string): Promise<AgentStepResult> {
  const start = Date.now();
  const warehouses = await prisma.warehouse.findMany({
    where: { scenarioId },
    include: { inventory: true },
    orderBy: { code: 'asc' },
  });

  const requests = await prisma.emergencyRequest.findMany({
    where: {
      scenarioId,
      fulfillmentStatus: { in: ['PENDING', 'ANALYZED', 'PARTIAL'] },
    },
    include: { items: true, location: true },
    orderBy: { priorityScore: 'desc' },
  });

  const totalByCategory: Record<string, number> = {};
  const lowStockAlerts: Array<{ warehouseCode: string; category: string; available: number; threshold: number }> = [];

  for (const wh of warehouses) {
    for (const inv of wh.inventory) {
      totalByCategory[inv.category] = (totalByCategory[inv.category] || 0) + inv.quantityAvailable;
      if (inv.quantityAvailable < inv.minThreshold) {
        lowStockAlerts.push({
          warehouseCode: wh.code,
          category: inv.category,
          available: inv.quantityAvailable,
          threshold: inv.minThreshold,
        });
      }
    }
  }

  const demandByCategory: Record<string, number> = {};
  for (const req of requests) {
    for (const item of req.items) {
      const remaining = Math.max(0, item.quantityRequired - item.quantityAllocated);
      if (remaining > 0) {
        demandByCategory[item.category] = (demandByCategory[item.category] || 0) + remaining;
      }
    }
  }

  const shortages: Array<{ category: string; available: number; demanded: number; deficit: number }> = [];
  for (const [cat, demanded] of Object.entries(demandByCategory)) {
    const avail = totalByCategory[cat] || 0;
    if (avail < demanded) {
      shortages.push({ category: cat, available: avail, demanded, deficit: demanded - avail });
    }
  }

  return {
    agentName: 'Resource Inventory Agent',
    agentRole: 'Stock Matching & Reservation',
    stepOrder: 3,
    status: shortages.length > 0 || lowStockAlerts.length > 0 ? 'NEEDS_REVIEW' : 'COMPLETED',
    input: { warehousesCount: warehouses.length, openRequestsCount: requests.length },
    output: {
      availableTotals: totalByCategory,
      openDemand: demandByCategory,
      shortages,
      lowStockAlerts,
    },
    durationMs: Math.max(10, Date.now() - start),
  };
}

// Agent 4: Route Intelligence Agent
export async function runRouteIntelligenceAgent(scenarioId: string): Promise<AgentStepResult> {
  const start = Date.now();
  const roads = await prisma.roadSegment.findMany({ where: { scenarioId } });
  const warehouses = await prisma.warehouse.findMany({ where: { scenarioId } });
  const topRequests = await prisma.emergencyRequest.findMany({
    where: {
      scenarioId,
      fulfillmentStatus: { in: ['PENDING', 'ANALYZED', 'PARTIAL'] },
    },
    include: { location: true },
    orderBy: { priorityScore: 'desc' },
    take: 5,
  });

  const blockedRoads = roads.filter((r) => r.status === 'BLOCKED').map((r) => `${r.code} (${r.name})`);
  const routeMatrix: Array<{
    requestCode: string;
    destination: string;
    bestWarehouse: string | null;
    distanceKm: number | null;
    estimatedMinutes: number | null;
    status: string;
    alternativeMinutes: number | null;
  }> = [];

  for (const req of topRequests) {
    let bestRoute: ReturnType<typeof planRouteWithAlternative> | null = null;
    let bestWhCode: string | null = null;

    for (const wh of warehouses) {
      const comparison = planRouteWithAlternative(roads, wh.code, req.location.code);
      if (comparison.recommended.feasible) {
        if (
          !bestRoute ||
          comparison.recommended.estimatedMinutes < bestRoute.recommended.estimatedMinutes
        ) {
          bestRoute = comparison;
          bestWhCode = wh.code;
        }
      }
    }

    routeMatrix.push({
      requestCode: req.requestCode,
      destination: req.location.name,
      bestWarehouse: bestWhCode,
      distanceKm: bestRoute ? bestRoute.recommended.totalDistanceKm : null,
      estimatedMinutes: bestRoute ? bestRoute.recommended.estimatedMinutes : null,
      status: bestRoute ? bestRoute.recommended.status : 'UNREACHABLE',
      alternativeMinutes: bestRoute?.alternative ? bestRoute.alternative.estimatedMinutes : null,
    });
  }

  const unreachableCount = routeMatrix.filter((r) => r.status === 'UNREACHABLE').length;

  return {
    agentName: 'Route Intelligence Agent',
    agentRole: 'Graph Shortest-Path & Safety',
    stepOrder: 4,
    status: unreachableCount > 0 ? 'NEEDS_REVIEW' : 'COMPLETED',
    input: { roadSegmentsCount: roads.length, blockedCount: blockedRoads.length },
    output: {
      blockedRoads,
      calculatedRoutes: routeMatrix,
      unreachableDestinations: unreachableCount,
    },
    durationMs: Math.max(10, Date.now() - start),
  };
}

// Agent 5: Logistics Coordination Agent (Transactional reservation + delivery proposal)
export async function runLogisticsCoordinationAgent(scenarioId: string): Promise<AgentStepResult> {
  const start = Date.now();
  const roads = await prisma.roadSegment.findMany({ where: { scenarioId } });

  const candidateRequests = await prisma.emergencyRequest.findMany({
    where: {
      scenarioId,
      fulfillmentStatus: { in: ['ANALYZED', 'PENDING', 'PARTIAL'] },
    },
    include: { location: true, items: true },
    orderBy: { priorityScore: 'desc' },
    take: 4,
  });

  const proposedDeliveries: Array<{
    deliveryCode: string;
    requestCode: string;
    warehouseCode: string;
    vehicleCode: string;
    totalUnits: number;
    distanceKm: number;
    estimatedMinutes: number;
  }> = [];
  const skippedReasons: string[] = [];

  for (const req of candidateRequests) {
    // Skip if already has an active/awaiting delivery
    const existingDelivery = await prisma.delivery.findFirst({
      where: {
        requestId: req.id,
        status: { in: ['PROPOSED', 'AWAITING_APPROVAL', 'APPROVED', 'DISPATCHED', 'IN_TRANSIT'] },
      },
    });
    if (existingDelivery) continue;

    // Determine remaining needed items
    const neededItems = req.items
      .map((it) => ({
        itemId: it.id,
        category: it.category,
        needed: Math.max(0, it.quantityRequired - it.quantityAllocated),
      }))
      .filter((it) => it.needed > 0);

    if (neededItems.length === 0) continue;

    // Find available vehicles and warehouses
    const warehouses = await prisma.warehouse.findMany({
      where: { scenarioId, status: 'OPERATIONAL' },
      include: { inventory: true },
    });

    const availableVehicles = await prisma.vehicle.findMany({
      where: { scenarioId, status: 'AVAILABLE' },
      orderBy: { capacity: 'desc' },
    });

    if (availableVehicles.length === 0) {
      skippedReasons.push(`${req.requestCode}: No AVAILABLE vehicles in fleet.`);
      continue;
    }

    // Rank warehouses by route feasibility & stock coverage
    let chosenPlan: {
      wh: (typeof warehouses)[0];
      route: ReturnType<typeof planRouteWithAlternative>;
      vehicle: (typeof availableVehicles)[0];
      allocations: Array<{ itemId: string; category: string; quantity: number }>;
      totalUnits: number;
    } | null = null;

    for (const wh of warehouses) {
      const routeComp = planRouteWithAlternative(roads, wh.code, req.location.code);
      if (!routeComp.recommended.feasible) continue;

      // Check how much stock this warehouse has
      const candidateAllocs: Array<{ itemId: string; category: string; quantity: number }> = [];
      for (const need of neededItems) {
        const inv = wh.inventory.find((i) => i.category === need.category);
        if (inv && inv.quantityAvailable > 0) {
          candidateAllocs.push({
            itemId: need.itemId,
            category: need.category,
            quantity: Math.min(need.needed, inv.quantityAvailable),
          });
        }
      }
      if (candidateAllocs.length === 0) continue;

      // Pick best vehicle whose capacity fits (or scale down to vehicle capacity)
      const totalNeededUnits = candidateAllocs.reduce((s, a) => s + a.quantity, 0);
      const fittingVehicle =
        availableVehicles.find((v) => v.capacity >= totalNeededUnits) || availableVehicles[0];

      // Cap allocations to fittingVehicle.capacity
      let remainingCap = fittingVehicle.capacity;
      const cappedAllocs: Array<{ itemId: string; category: string; quantity: number }> = [];
      for (const alloc of candidateAllocs) {
        if (remainingCap <= 0) break;
        const take = Math.min(alloc.quantity, remainingCap);
        if (take > 0) {
          cappedAllocs.push({ ...alloc, quantity: take });
          remainingCap -= take;
        }
      }

      const totalUnits = cappedAllocs.reduce((s, a) => s + a.quantity, 0);
      if (totalUnits === 0) continue;

      if (
        !chosenPlan ||
        totalUnits > chosenPlan.totalUnits ||
        (totalUnits === chosenPlan.totalUnits &&
          routeComp.recommended.estimatedMinutes < chosenPlan.route.recommended.estimatedMinutes)
      ) {
        chosenPlan = {
          wh,
          route: routeComp,
          vehicle: fittingVehicle,
          allocations: cappedAllocs,
          totalUnits,
        };
      }
    }

    if (!chosenPlan) {
      skippedReasons.push(`${req.requestCode}: No reachable warehouse with matching stock.`);
      continue;
    }

    // Execute atomic DB transaction to reserve stock, lock vehicle, and create AWAITING_APPROVAL delivery
    try {
      const createdDelivery = await prisma.$transaction(async (tx) => {
        // Re-check vehicle inside transaction
        const veh = await tx.vehicle.findUnique({ where: { id: chosenPlan!.vehicle.id } });
        if (!veh || veh.status !== 'AVAILABLE') {
          throw new Error('Vehicle no longer available');
        }

        // Reserve inventory safely (prevent negative inventory)
        for (const alloc of chosenPlan!.allocations) {
          const inv = await tx.inventoryItem.findUnique({
            where: {
              warehouseId_category: { warehouseId: chosenPlan!.wh.id, category: alloc.category },
            },
          });
          if (!inv || inv.quantityAvailable < alloc.quantity) {
            throw new Error(`Insufficient ${alloc.category} in ${chosenPlan!.wh.code}`);
          }
          await tx.inventoryItem.update({
            where: { id: inv.id },
            data: {
              quantityAvailable: { decrement: alloc.quantity },
              quantityReserved: { increment: alloc.quantity },
            },
          });
          await tx.emergencyRequestItem.update({
            where: { id: alloc.itemId },
            data: { quantityAllocated: { increment: alloc.quantity } },
          });
        }

        await tx.vehicle.update({
          where: { id: veh.id },
          data: {
            status: 'ASSIGNED',
            currentLat: chosenPlan!.wh.latitude,
            currentLng: chosenPlan!.wh.longitude,
          },
        });

        await tx.emergencyRequest.update({
          where: { id: req.id },
          data: { fulfillmentStatus: 'PLANNED' },
        });

        const delCount = await tx.delivery.count({ where: { scenarioId } });
        const deliveryCode = `DEL-${5001 + delCount + Math.floor(Math.random() * 50)}`;

        return tx.delivery.create({
          data: {
            deliveryCode,
            scenarioId,
            requestId: req.id,
            warehouseId: chosenPlan!.wh.id,
            vehicleId: veh.id,
            status: 'AWAITING_APPROVAL',
            routeJson: JSON.stringify(chosenPlan!.route.recommended.nodes),
            alternativeJson: chosenPlan!.route.alternative
              ? JSON.stringify(chosenPlan!.route.alternative.nodes)
              : null,
            totalDistanceKm: chosenPlan!.route.recommended.totalDistanceKm,
            estimatedMinutes: chosenPlan!.route.recommended.estimatedMinutes,
            progressPct: 0,
            currentLat: chosenPlan!.wh.latitude,
            currentLng: chosenPlan!.wh.longitude,
            notes: `Swarm-generated plan: ${chosenPlan!.route.recommended.explanation}`,
            items: {
              create: chosenPlan!.allocations.map((a) => ({
                category: a.category,
                quantity: a.quantity,
              })),
            },
          },
        });
      });

      proposedDeliveries.push({
        deliveryCode: createdDelivery.deliveryCode,
        requestCode: req.requestCode,
        warehouseCode: chosenPlan.wh.code,
        vehicleCode: chosenPlan.vehicle.code,
        totalUnits: chosenPlan.totalUnits,
        distanceKm: chosenPlan.route.recommended.totalDistanceKm,
        estimatedMinutes: chosenPlan.route.recommended.estimatedMinutes,
      });

      await createNotification({
        roleTarget: 'COORDINATOR',
        type: 'APPROVAL_NEEDED',
        title: `Approval Needed: ${createdDelivery.deliveryCode}`,
        message: `Proposed dispatch from ${chosenPlan.wh.code} to ${req.location.name} (${chosenPlan.totalUnits} units via ${chosenPlan.vehicle.code}).`,
        severity: req.severity === 'CRITICAL' ? 'CRITICAL' : 'INFO',
        relatedEntityType: 'Delivery',
        relatedEntityId: createdDelivery.id,
      });
    } catch (err) {
      skippedReasons.push(
        `${req.requestCode}: Transaction aborted (${err instanceof Error ? err.message : 'conflict'}).`
      );
    }
  }

  return {
    agentName: 'Logistics Coordination Agent',
    agentRole: 'Vehicle & Delivery Planning',
    stepOrder: 5,
    status: proposedDeliveries.length > 0 ? 'NEEDS_REVIEW' : 'COMPLETED',
    input: { candidatesEvaluated: candidateRequests.length },
    output: {
      proposedDeliveries,
      skippedReasons,
      requiresCoordinatorApproval: proposedDeliveries.length > 0,
    },
    durationMs: Math.max(15, Date.now() - start),
  };
}

// Agent 6: Delivery Monitoring Agent
export async function runDeliveryMonitoringAgent(
  scenarioId: string,
  advanceSimulationStep = false,
  speedMultiplier = 1.0
): Promise<AgentStepResult> {
  const start = Date.now();
  const roads = await prisma.roadSegment.findMany({ where: { scenarioId } });
  const activeDeliveries = await prisma.delivery.findMany({
    where: {
      scenarioId,
      status: { in: ['APPROVED', 'DISPATCHED', 'IN_TRANSIT', 'DELAYED'] },
    },
    include: { warehouse: true, request: { include: { location: true } }, vehicle: true, items: true },
  });

  const rerouted: string[] = [];
  const delayed: string[] = [];
  const completed: string[] = [];

  for (const del of activeDeliveries) {
    let nodes: RouteNode[] = [];
    try {
      nodes = JSON.parse(del.routeJson);
    } catch {
      nodes = [];
    }

    // Check if any segment along the current route is now BLOCKED
    let routeBlocked = false;
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i].code;
      const b = nodes[i + 1].code;
      const seg = roads.find(
        (r) => (r.fromCode === a && r.toCode === b) || (r.fromCode === b && r.toCode === a)
      );
      if (seg && seg.status === 'BLOCKED') {
        routeBlocked = true;
        break;
      }
    }

    if (routeBlocked) {
      const recalc = planRouteWithAlternative(roads, del.warehouse.code, del.request.location.code);
      if (recalc.recommended.feasible) {
        nodes = recalc.recommended.nodes;
        await prisma.delivery.update({
          where: { id: del.id },
          data: {
            routeJson: JSON.stringify(recalc.recommended.nodes),
            alternativeJson: recalc.alternative ? JSON.stringify(recalc.alternative.nodes) : null,
            totalDistanceKm: recalc.recommended.totalDistanceKm,
            estimatedMinutes: recalc.recommended.estimatedMinutes,
            status: del.status === 'DELAYED' ? 'IN_TRANSIT' : del.status,
            notes: `Auto-rerouted due to road blockage: ${recalc.recommended.explanation}`,
          },
        });
        rerouted.push(del.deliveryCode);
        await createNotification({
          roleTarget: 'ALL',
          type: 'ROUTE_CHANGE',
          title: `Route Recalculated: ${del.deliveryCode}`,
          message: `Blocked corridor detected. Rerouted to ${del.request.location.name} (${recalc.recommended.totalDistanceKm} km, ~${recalc.recommended.estimatedMinutes} min).`,
          severity: 'WARNING',
          relatedEntityType: 'Delivery',
          relatedEntityId: del.id,
        });
      } else {
        await prisma.delivery.update({
          where: { id: del.id },
          data: {
            status: 'DELAYED',
            notes: 'HOLD: All connecting roads to destination are currently BLOCKED.',
          },
        });
        delayed.push(del.deliveryCode);
        continue;
      }
    }

    // Advance simulated vehicle movement if requested
    if (advanceSimulationStep && (del.status === 'DISPATCHED' || del.status === 'IN_TRANSIT' || del.status === 'APPROVED')) {
      const nextStatus = del.status === 'APPROVED' ? 'IN_TRANSIT' : del.status === 'DISPATCHED' ? 'IN_TRANSIT' : del.status;
      const nextPct = Math.min(100, del.progressPct + 25 * speedMultiplier);

      // Interpolate lat/lng along route nodes
      let lat = del.currentLat;
      let lng = del.currentLng;
      if (nodes.length >= 2) {
        const ratio = nextPct / 100;
        const scaled = ratio * (nodes.length - 1);
        const idx = Math.min(nodes.length - 2, Math.floor(scaled));
        const frac = scaled - idx;
        lat = nodes[idx].lat + (nodes[idx + 1].lat - nodes[idx].lat) * frac;
        lng = nodes[idx].lng + (nodes[idx + 1].lng - nodes[idx].lng) * frac;
      }

      if (nextPct >= 100) {
        await completeDeliveryTransaction(del.id, 'Delivery Monitoring Agent');
        completed.push(del.deliveryCode);
      } else {
        await prisma.delivery.update({
          where: { id: del.id },
          data: {
            status: nextStatus,
            progressPct: nextPct,
            currentLat: lat,
            currentLng: lng,
            dispatchedAt: del.dispatchedAt ?? new Date(),
          },
        });
        if (del.vehicleId) {
          await prisma.vehicle.update({
            where: { id: del.vehicleId },
            data: { status: 'IN_TRANSIT', currentLat: lat, currentLng: lng },
          });
        }
      }
    }
  }

  return {
    agentName: 'Delivery Monitoring Agent',
    agentRole: 'Transit & Anomaly Tracking',
    stepOrder: 6,
    status: delayed.length > 0 ? 'NEEDS_REVIEW' : 'COMPLETED',
    input: { activeDeliveriesCount: activeDeliveries.length, advanceSimulationStep },
    output: {
      monitoredCount: activeDeliveries.length,
      reroutedDeliveries: rerouted,
      delayedDeliveries: delayed,
      completedDeliveries: completed,
    },
    durationMs: Math.max(10, Date.now() - start),
  };
}

export async function completeDeliveryTransaction(deliveryId: string, actorName: string, userId?: string) {
  return prisma.$transaction(async (tx) => {
    const del = await tx.delivery.findUnique({
      where: { id: deliveryId },
      include: { items: true, request: { include: { location: true, items: true } } },
    });
    if (!del) throw new Error('Delivery not found');
    if (del.status === 'DELIVERED') return del;

    // Release reserved inventory
    for (const item of del.items) {
      const inv = await tx.inventoryItem.findUnique({
        where: { warehouseId_category: { warehouseId: del.warehouseId, category: item.category } },
      });
      if (inv) {
        await tx.inventoryItem.update({
          where: { id: inv.id },
          data: {
            quantityReserved: Math.max(0, inv.quantityReserved - item.quantity),
          },
        });
      }

      const reqItem = del.request.items.find((ri) => ri.category === item.category);
      if (reqItem) {
        await tx.emergencyRequestItem.update({
          where: { id: reqItem.id },
          data: { quantityDelivered: { increment: item.quantity } },
        });
      }
    }

    // Check if request is now fully delivered
    const updatedReqItems = await tx.emergencyRequestItem.findMany({
      where: { requestId: del.requestId },
    });
    const allDelivered = updatedReqItems.every((i) => i.quantityDelivered >= i.quantityRequired);
    await tx.emergencyRequest.update({
      where: { id: del.requestId },
      data: { fulfillmentStatus: allDelivered ? 'FULFILLED' : 'PARTIAL' },
    });

    // Free vehicle
    if (del.vehicleId) {
      await tx.vehicle.update({
        where: { id: del.vehicleId },
        data: {
          status: 'AVAILABLE',
          currentLat: del.request.location.latitude,
          currentLng: del.request.location.longitude,
        },
      });
    }

    const updated = await tx.delivery.update({
      where: { id: del.id },
      data: {
        status: 'DELIVERED',
        progressPct: 100,
        currentLat: del.request.location.latitude,
        currentLng: del.request.location.longitude,
        deliveredAt: new Date(),
      },
    });

    await tx.notification.create({
      data: {
        roleTarget: 'ALL',
        type: 'DELIVERY_COMPLETE',
        title: `Delivery Completed: ${del.deliveryCode}`,
        message: `Supplies delivered to ${del.request.location.name} (${del.request.requestCode}).`,
        severity: 'SUCCESS',
        relatedEntityType: 'Delivery',
        relatedEntityId: del.id,
      },
    });

    await tx.activityLog.create({
      data: {
        userId,
        actorType: userId ? 'USER' : 'AGENT',
        actorName,
        action: 'DELIVERY_COMPLETED',
        entityType: 'Delivery',
        entityId: del.id,
        detailsJson: JSON.stringify({ deliveryCode: del.deliveryCode, requestCode: del.request.requestCode }),
      },
    });

    return updated;
  });
}
