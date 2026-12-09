import { RoadSegment } from '@prisma/client';

export interface RouteNode {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface RouteSegmentInfo {
  code: string;
  name: string;
  fromCode: string;
  toCode: string;
  distanceKm: number;
  estimatedMinutes: number;
  status: string;
  riskLevel: string;
}

export interface PlannedRoute {
  feasible: boolean;
  originCode: string;
  destinationCode: string;
  nodes: RouteNode[];
  segments: RouteSegmentInfo[];
  totalDistanceKm: number;
  estimatedMinutes: number;
  status: 'OPEN' | 'CONGESTED' | 'RESTRICTED' | 'UNREACHABLE';
  explanation: string;
}

export interface RouteComparison {
  recommended: PlannedRoute;
  alternative: PlannedRoute | null;
}

function getEdgeMultiplier(status: string): number | null {
  switch (status) {
    case 'OPEN':
      return 1.0;
    case 'CONGESTED':
      return 1.5;
    case 'RESTRICTED':
      return 2.0;
    case 'BLOCKED':
    default:
      return null; // Blocked roads are NEVER traversable
  }
}

export function findShortestPath(
  roads: RoadSegment[],
  originCode: string,
  destinationCode: string,
  excludedRoadCodes: Set<string> = new Set()
): PlannedRoute {
  if (originCode === destinationCode) {
    return {
      feasible: true,
      originCode,
      destinationCode,
      nodes: [],
      segments: [],
      totalDistanceKm: 0,
      estimatedMinutes: 0,
      status: 'OPEN',
      explanation: 'Origin and destination are the same node.',
    };
  }

  const nodeMap = new Map<string, RouteNode>();
  const adj = new Map<
    string,
    Array<{ to: string; road: RoadSegment; weight: number; estMin: number }>
  >();

  for (const r of roads) {
    nodeMap.set(r.fromCode, { code: r.fromCode, name: r.fromName, lat: r.fromLat, lng: r.fromLng });
    nodeMap.set(r.toCode, { code: r.toCode, name: r.toName, lat: r.toLat, lng: r.toLng });

    if (excludedRoadCodes.has(r.code)) continue;
    const mult = getEdgeMultiplier(r.status);
    if (mult === null) continue; // Never include BLOCKED roads

    const estMin = Math.round(r.baseTimeMin * mult * 10) / 10;
    const weight = estMin; // Optimize for travel time with congestion/risk penalties

    if (!adj.has(r.fromCode)) adj.set(r.fromCode, []);
    if (!adj.has(r.toCode)) adj.set(r.toCode, []);
    adj.get(r.fromCode)!.push({ to: r.toCode, road: r, weight, estMin });
    adj.get(r.toCode)!.push({ to: r.fromCode, road: r, weight, estMin });
  }

  const dist = new Map<string, number>();
  const prev = new Map<
    string,
    { node: string; road: RoadSegment; estMin: number } | null
  >();
  const visited = new Set<string>();

  for (const code of nodeMap.keys()) {
    dist.set(code, Infinity);
    prev.set(code, null);
  }
  dist.set(originCode, 0);

  while (true) {
    let u: string | null = null;
    let best = Infinity;
    for (const [code, d] of dist.entries()) {
      if (!visited.has(code) && d < best) {
        best = d;
        u = code;
      }
    }
    if (u === null || best === Infinity) break;
    if (u === destinationCode) break;
    visited.add(u);

    const neighbors = adj.get(u) || [];
    for (const edge of neighbors) {
      if (visited.has(edge.to)) continue;
      const alt = best + edge.weight;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, { node: u, road: edge.road, estMin: edge.estMin });
      }
    }
  }

  if (!prev.get(destinationCode)) {
    return {
      feasible: false,
      originCode,
      destinationCode,
      nodes: [],
      segments: [],
      totalDistanceKm: 0,
      estimatedMinutes: 0,
      status: 'UNREACHABLE',
      explanation: `No safe route available from ${originCode} to ${destinationCode} — connecting corridors are blocked.`,
    };
  }

  const nodes: RouteNode[] = [];
  const segments: RouteSegmentInfo[] = [];
  let curr: string | null = destinationCode;

  while (curr) {
    const nodeInfo = nodeMap.get(curr);
    if (nodeInfo) nodes.unshift(nodeInfo);
    const p = prev.get(curr);
    if (p) {
      segments.unshift({
        code: p.road.code,
        name: p.road.name,
        fromCode: p.node,
        toCode: curr,
        distanceKm: p.road.distanceKm,
        estimatedMinutes: p.estMin,
        status: p.road.status,
        riskLevel: p.road.riskLevel,
      });
      curr = p.node;
    } else {
      curr = null;
    }
  }

  const totalDistanceKm = Math.round(segments.reduce((s, seg) => s + seg.distanceKm, 0) * 10) / 10;
  const estimatedMinutes = Math.round(segments.reduce((s, seg) => s + seg.estimatedMinutes, 0));

  const hasRestricted = segments.some((s) => s.status === 'RESTRICTED');
  const hasCongested = segments.some((s) => s.status === 'CONGESTED');
  const status = hasRestricted ? 'RESTRICTED' : hasCongested ? 'CONGESTED' : 'OPEN';

  return {
    feasible: true,
    originCode,
    destinationCode,
    nodes,
    segments,
    totalDistanceKm,
    estimatedMinutes,
    status,
    explanation: `Safe path via ${segments.map((s) => s.name).join(' → ')} (${totalDistanceKm} km, ~${estimatedMinutes} min, ${status}).`,
  };
}

export function planRouteWithAlternative(
  roads: RoadSegment[],
  originCode: string,
  destinationCode: string
): RouteComparison {
  const recommended = findShortestPath(roads, originCode, destinationCode);
  if (!recommended.feasible || recommended.segments.length === 0) {
    return { recommended, alternative: null };
  }

  // Try excluding each segment of the recommended route to find the best distinct alternative
  let bestAlt: PlannedRoute | null = null;
  for (const seg of recommended.segments) {
    const candidate = findShortestPath(roads, originCode, destinationCode, new Set([seg.code]));
    if (candidate.feasible) {
      if (!bestAlt || candidate.estimatedMinutes < bestAlt.estimatedMinutes) {
        bestAlt = candidate;
      }
    }
  }

  return { recommended, alternative: bestAlt };
}
