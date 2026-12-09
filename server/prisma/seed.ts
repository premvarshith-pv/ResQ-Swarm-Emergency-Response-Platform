import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export async function seedDatabase(client: PrismaClient = prisma) {
  // 1. Ensure demo users exist
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const coordHash = await bcrypt.hash('Coord@123', 10);
  const operHash = await bcrypt.hash('Oper@123', 10);

  const admin = await client.user.upsert({
    where: { email: 'admin@resqswarm.demo' },
    update: {},
    create: {
      email: 'admin@resqswarm.demo',
      passwordHash: adminHash,
      name: 'Elena Vance (Commander)',
      role: 'ADMIN',
      badgeId: 'ADM-001',
      phone: '555-0101',
    },
  });

  const coordinator = await client.user.upsert({
    where: { email: 'coordinator@resqswarm.demo' },
    update: {},
    create: {
      email: 'coordinator@resqswarm.demo',
      passwordHash: coordHash,
      name: 'Marcus Chen (Relief Coordinator)',
      role: 'COORDINATOR',
      badgeId: 'CRD-014',
      phone: '555-0102',
    },
  });

  const operator = await client.user.upsert({
    where: { email: 'operator@resqswarm.demo' },
    update: {},
    create: {
      email: 'operator@resqswarm.demo',
      passwordHash: operHash,
      name: 'Sarah Jenkins (Field Operator)',
      role: 'OPERATOR',
      badgeId: 'OPR-088',
      phone: '555-0103',
    },
  });

  // Clear existing scenario data for a clean deterministic reset
  await client.activityLog.deleteMany({});
  await client.notification.deleteMany({});
  await client.agentExecution.deleteMany({});
  await client.agentWorkflow.deleteMany({});
  await client.deliveryItem.deleteMany({});
  await client.delivery.deleteMany({});
  await client.emergencyRequestItem.deleteMany({});
  await client.emergencyRequest.deleteMany({});
  await client.roadSegment.deleteMany({});
  await client.vehicle.deleteMany({});
  await client.inventoryItem.deleteMany({});
  await client.warehouse.deleteMany({});
  await client.affectedLocation.deleteMany({});
  await client.emergencyScenario.deleteMany({});

  // 2. Create Scenario: Operation Flood Shield
  const scenario = await client.emergencyScenario.create({
    data: {
      name: 'Operation Flood Shield',
      description:
        'Simulated severe flash-flooding across the fictional Riverdale Flood Basin. Coordinates multi-agent emergency triage, supply allocation, and adaptive routing.',
      region: 'Riverdale Flood Basin (Simulated)',
      status: 'PAUSED',
      isSimulated: true,
      simulationSpeed: 1.0,
      tickCount: 0,
    },
  });

  // 3. Create 3 Warehouses
  const whNorth = await client.warehouse.create({
    data: {
      scenarioId: scenario.id,
      code: 'WH-NORTH',
      name: 'Riverdale North Depot',
      regionName: 'North Ridge',
      latitude: 40.485,
      longitude: -82.415,
      status: 'OPERATIONAL',
      capacity: 6000,
      managerName: 'D. Morales',
    },
  });

  const whCentral = await client.warehouse.create({
    data: {
      scenarioId: scenario.id,
      code: 'WH-CENTRAL',
      name: 'Riverdale Central Hub',
      regionName: 'Downtown Core',
      latitude: 40.425,
      longitude: -82.395,
      status: 'OPERATIONAL',
      capacity: 8500,
      managerName: 'K. Patel',
    },
  });

  const whSouth = await client.warehouse.create({
    data: {
      scenarioId: scenario.id,
      code: 'WH-SOUTH',
      name: 'Riverdale South Staging',
      regionName: 'South Valley',
      latitude: 40.365,
      longitude: -82.420,
      status: 'OPERATIONAL',
      capacity: 5000,
      managerName: 'L. Brooks',
    },
  });

  const inventorySeed = [
    // WH-NORTH
    { warehouseId: whNorth.id, category: 'DRINKING_WATER', quantityAvailable: 950, quantityReserved: 50, minThreshold: 150, unit: 'cases' },
    { warehouseId: whNorth.id, category: 'FOOD_PACKETS', quantityAvailable: 700, quantityReserved: 40, minThreshold: 120, unit: 'packets' },
    { warehouseId: whNorth.id, category: 'MEDICAL_KITS', quantityAvailable: 140, quantityReserved: 10, minThreshold: 30, unit: 'kits' },
    { warehouseId: whNorth.id, category: 'BLANKETS', quantityAvailable: 400, quantityReserved: 0, minThreshold: 80, unit: 'units' },
    { warehouseId: whNorth.id, category: 'RESCUE_EQUIPMENT', quantityAvailable: 85, quantityReserved: 0, minThreshold: 15, unit: 'sets' },
    { warehouseId: whNorth.id, category: 'HYGIENE_KITS', quantityAvailable: 320, quantityReserved: 0, minThreshold: 60, unit: 'kits' },
    // WH-CENTRAL
    { warehouseId: whCentral.id, category: 'DRINKING_WATER', quantityAvailable: 1200, quantityReserved: 100, minThreshold: 200, unit: 'cases' },
    { warehouseId: whCentral.id, category: 'FOOD_PACKETS', quantityAvailable: 900, quantityReserved: 60, minThreshold: 150, unit: 'packets' },
    { warehouseId: whCentral.id, category: 'MEDICAL_KITS', quantityAvailable: 260, quantityReserved: 20, minThreshold: 40, unit: 'kits' },
    { warehouseId: whCentral.id, category: 'BLANKETS', quantityAvailable: 550, quantityReserved: 0, minThreshold: 100, unit: 'units' },
    { warehouseId: whCentral.id, category: 'RESCUE_EQUIPMENT', quantityAvailable: 110, quantityReserved: 10, minThreshold: 20, unit: 'sets' },
    { warehouseId: whCentral.id, category: 'HYGIENE_KITS', quantityAvailable: 480, quantityReserved: 0, minThreshold: 80, unit: 'kits' },
    // WH-SOUTH
    { warehouseId: whSouth.id, category: 'DRINKING_WATER', quantityAvailable: 650, quantityReserved: 0, minThreshold: 150, unit: 'cases' },
    { warehouseId: whSouth.id, category: 'FOOD_PACKETS', quantityAvailable: 520, quantityReserved: 0, minThreshold: 100, unit: 'packets' },
    { warehouseId: whSouth.id, category: 'MEDICAL_KITS', quantityAvailable: 95, quantityReserved: 0, minThreshold: 25, unit: 'kits' },
    { warehouseId: whSouth.id, category: 'BLANKETS', quantityAvailable: 350, quantityReserved: 30, minThreshold: 60, unit: 'units' },
    { warehouseId: whSouth.id, category: 'RESCUE_EQUIPMENT', quantityAvailable: 60, quantityReserved: 0, minThreshold: 15, unit: 'sets' },
    { warehouseId: whSouth.id, category: 'HYGIENE_KITS', quantityAvailable: 240, quantityReserved: 0, minThreshold: 50, unit: 'kits' },
  ];

  await client.inventoryItem.createMany({ data: inventorySeed });

  // 4. Create 8 Affected Locations
  const locationsData = [
    {
      code: 'LOC-01',
      name: 'Oakridge Medical Clinic',
      latitude: 40.455,
      longitude: -82.355,
      population: 1850,
      floodLevel: 'CRITICAL',
      accessibilityStatus: 'PARTIAL',
      isSafeZone: false,
      description: 'Regional clinic with backup generator failing; critical medical & insulin supply shortage.',
    },
    {
      code: 'LOC-02',
      name: 'Cedar Valley Shelter',
      latitude: 40.440,
      longitude: -82.455,
      population: 3200,
      floodLevel: 'SEVERE',
      accessibilityStatus: 'ACCESSIBLE',
      isSafeZone: false,
      description: 'Evacuee gymnasium housing 3,200 displaced residents; high demand for water and food.',
    },
    {
      code: 'LOC-03',
      name: 'Maple Creek Estates',
      latitude: 40.405,
      longitude: -82.340,
      population: 2400,
      floodLevel: 'CRITICAL',
      accessibilityStatus: 'PARTIAL',
      isSafeZone: false,
      description: 'Low-lying residential district with contaminated water mains and rising floodwaters.',
    },
    {
      code: 'LOC-04',
      name: 'Riverside High School',
      latitude: 40.465,
      longitude: -82.385,
      population: 4100,
      floodLevel: 'LOW',
      accessibilityStatus: 'ACCESSIBLE',
      isSafeZone: true,
      description: 'Elevated designated Safe Zone & emergency staging shelter.',
    },
    {
      code: 'LOC-05',
      name: 'Willowbend Crossing',
      latitude: 40.390,
      longitude: -82.460,
      population: 1650,
      floodLevel: 'SEVERE',
      accessibilityStatus: 'ACCESSIBLE',
      isSafeZone: false,
      description: 'Submerged agricultural crossing; families stranded on upper floors.',
    },
    {
      code: 'LOC-06',
      name: 'Pinehurst District',
      latitude: 40.415,
      longitude: -82.425,
      population: 2900,
      floodLevel: 'MODERATE',
      accessibilityStatus: 'ACCESSIBLE',
      isSafeZone: false,
      description: 'Power outage affecting 2,900 residents; hygiene and food packets needed.',
    },
    {
      code: 'LOC-07',
      name: 'Brookside Elderly Home',
      latitude: 40.380,
      longitude: -82.375,
      population: 620,
      floodLevel: 'CRITICAL',
      accessibilityStatus: 'ACCESSIBLE',
      isSafeZone: false,
      description: 'Assisted living facility requiring urgent medical kits, blankets, and potable water.',
    },
    {
      code: 'LOC-08',
      name: 'Sunnyside Ridge',
      latitude: 40.470,
      longitude: -82.450,
      population: 2100,
      floodLevel: 'LOW',
      accessibilityStatus: 'ACCESSIBLE',
      isSafeZone: true,
      description: 'Elevated Safe Zone serving as secondary medical triage point.',
    },
  ];

  const createdLocations: Record<string, any> = {};
  for (const loc of locationsData) {
    const created = await client.affectedLocation.create({
      data: { ...loc, scenarioId: scenario.id },
    });
    createdLocations[loc.code] = created;
  }

  // 5. Create 10 Vehicles
  const vehiclesData = [
    { code: 'VEH-01', name: 'Rescue Truck Alpha', type: 'TRUCK', capacity: 600, status: 'AVAILABLE', currentLat: whCentral.latitude, currentLng: whCentral.longitude, driverName: 'J. Vance' },
    { code: 'VEH-02', name: 'MedEvac Sprinter 1', type: 'AMBULANCE', capacity: 250, status: 'AVAILABLE', currentLat: whCentral.latitude, currentLng: whCentral.longitude, driverName: 'R. Alvarez' },
    { code: 'VEH-03', name: 'SwiftWater Boat 4', type: 'BOAT', capacity: 300, status: 'AVAILABLE', currentLat: whNorth.latitude, currentLng: whNorth.longitude, driverName: 'T. Nguyen' },
    { code: 'VEH-04', name: 'Heavy Hauler Bravo', type: 'TRUCK', capacity: 800, status: 'IN_TRANSIT', currentLat: 40.435, currentLng: -82.430, driverName: 'M. Kowalski' },
    { code: 'VEH-05', name: 'Rapid Van Echo', type: 'VAN', capacity: 350, status: 'AVAILABLE', currentLat: whNorth.latitude, currentLng: whNorth.longitude, driverName: 'A. Okafor' },
    { code: 'VEH-06', name: 'Utility Truck Charlie', type: 'TRUCK', capacity: 650, status: 'AVAILABLE', currentLat: whSouth.latitude, currentLng: whSouth.longitude, driverName: 'S. Jenkins' },
    { code: 'VEH-07', name: 'AirLift Chopper 2', type: 'HELICOPTER', capacity: 400, status: 'AVAILABLE', currentLat: whCentral.latitude, currentLng: whCentral.longitude, driverName: 'Capt. H. Lin' },
    { code: 'VEH-08', name: 'Supply Van Delta', type: 'VAN', capacity: 320, status: 'ASSIGNED', currentLat: whSouth.latitude, currentLng: whSouth.longitude, driverName: 'P. Rivera' },
    { code: 'VEH-09', name: 'Amphibious Craft 7', type: 'BOAT', capacity: 350, status: 'AVAILABLE', currentLat: whSouth.latitude, currentLng: whSouth.longitude, driverName: 'E. Wright' },
    { code: 'VEH-10', name: 'Logistics Rig Foxtrot', type: 'TRUCK', capacity: 750, status: 'AVAILABLE', currentLat: whNorth.latitude, currentLng: whNorth.longitude, driverName: 'B. Carter' },
  ];

  const createdVehicles: Record<string, any> = {};
  for (const v of vehiclesData) {
    const created = await client.vehicle.create({
      data: { ...v, scenarioId: scenario.id },
    });
    createdVehicles[v.code] = created;
  }

  // 6. Create 20 Road Segments (connected bidirectional graph across warehouses & locations)
  const nodes: Record<string, { name: string; lat: number; lng: number }> = {
    'WH-NORTH': { name: whNorth.name, lat: whNorth.latitude, lng: whNorth.longitude },
    'WH-CENTRAL': { name: whCentral.name, lat: whCentral.latitude, lng: whCentral.longitude },
    'WH-SOUTH': { name: whSouth.name, lat: whSouth.latitude, lng: whSouth.longitude },
  };
  for (const [code, loc] of Object.entries(createdLocations)) {
    nodes[code] = { name: loc.name, lat: loc.latitude, lng: loc.longitude };
  }

  const roadDefs = [
    { code: 'RD-01', name: 'North Ridge Expressway', from: 'WH-NORTH', to: 'LOC-04', distanceKm: 3.4, baseTimeMin: 7, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-02', name: 'Sunnyside Parkway', from: 'WH-NORTH', to: 'LOC-08', distanceKm: 3.8, baseTimeMin: 8, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-03', name: 'Riverside Connector', from: 'LOC-04', to: 'LOC-01', distanceKm: 3.2, baseTimeMin: 8, status: 'CONGESTED', riskLevel: 'MEDIUM' },
    { code: 'RD-04', name: 'Riverdale East Bridge', from: 'WH-CENTRAL', to: 'LOC-01', distanceKm: 4.8, baseTimeMin: 10, status: 'OPEN', riskLevel: 'HIGH' },
    { code: 'RD-05', name: 'Central-Riverside Ave', from: 'WH-CENTRAL', to: 'LOC-04', distanceKm: 4.6, baseTimeMin: 9, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-06', name: 'Pinehurst Boulevard', from: 'WH-CENTRAL', to: 'LOC-06', distanceKm: 2.9, baseTimeMin: 6, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-07', name: 'Cedar Valley Causeway', from: 'LOC-06', to: 'LOC-02', distanceKm: 3.9, baseTimeMin: 9, status: 'CONGESTED', riskLevel: 'MEDIUM' },
    { code: 'RD-08', name: 'Sunnyside-Cedar Rd', from: 'LOC-08', to: 'LOC-02', distanceKm: 3.5, baseTimeMin: 7, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-09', name: 'Maple Creek Highway', from: 'WH-CENTRAL', to: 'LOC-03', distanceKm: 5.4, baseTimeMin: 13, status: 'OPEN', riskLevel: 'HIGH' },
    { code: 'RD-10', name: 'Oakridge-Maple Link', from: 'LOC-01', to: 'LOC-03', distanceKm: 5.8, baseTimeMin: 14, status: 'CONGESTED', riskLevel: 'HIGH' },
    { code: 'RD-11', name: 'Brookside East Rd', from: 'LOC-03', to: 'LOC-07', distanceKm: 4.2, baseTimeMin: 10, status: 'OPEN', riskLevel: 'MEDIUM' },
    { code: 'RD-12', name: 'Central-Brookside Hwy', from: 'WH-CENTRAL', to: 'LOC-07', distanceKm: 5.3, baseTimeMin: 11, status: 'OPEN', riskLevel: 'MEDIUM' },
    { code: 'RD-13', name: 'South-Brookside Way', from: 'WH-SOUTH', to: 'LOC-07', distanceKm: 4.5, baseTimeMin: 9, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-14', name: 'Willowbend South Rd', from: 'WH-SOUTH', to: 'LOC-05', distanceKm: 4.7, baseTimeMin: 11, status: 'OPEN', riskLevel: 'MEDIUM' },
    { code: 'RD-15', name: 'Pinehurst-Willowbend Link', from: 'LOC-06', to: 'LOC-05', distanceKm: 4.1, baseTimeMin: 10, status: 'OPEN', riskLevel: 'MEDIUM' },
    { code: 'RD-16', name: 'Cedar-Willowbend West', from: 'LOC-02', to: 'LOC-05', distanceKm: 5.6, baseTimeMin: 13, status: 'OPEN', riskLevel: 'MEDIUM' },
    { code: 'RD-17', name: 'South-Pinehurst Arterial', from: 'WH-SOUTH', to: 'LOC-06', distanceKm: 5.7, baseTimeMin: 12, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-18', name: 'North-Central Spine', from: 'WH-NORTH', to: 'WH-CENTRAL', distanceKm: 6.9, baseTimeMin: 12, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-19', name: 'Riverdale Old Dam Rd', from: 'LOC-04', to: 'LOC-08', distanceKm: 5.6, baseTimeMin: 11, status: 'OPEN', riskLevel: 'LOW' },
    { code: 'RD-20', name: 'Floodplain Bypass', from: 'LOC-01', to: 'WH-NORTH', distanceKm: 6.4, baseTimeMin: 15, status: 'RESTRICTED', riskLevel: 'HIGH' },
  ];

  for (const r of roadDefs) {
    const f = nodes[r.from];
    const t = nodes[r.to];
    await client.roadSegment.create({
      data: {
        scenarioId: scenario.id,
        code: r.code,
        name: r.name,
        fromCode: r.from,
        toCode: r.to,
        fromName: f.name,
        toName: t.name,
        fromLat: f.lat,
        fromLng: f.lng,
        toLat: t.lat,
        toLng: t.lng,
        distanceKm: r.distanceKm,
        baseTimeMin: r.baseTimeMin,
        status: r.status,
        riskLevel: r.riskLevel,
      },
    });
  }

  // 7. Create 15 Emergency Requests
  const now = Date.now();
  const requestsData = [
    {
      requestCode: 'REQ-1001',
      locationCode: 'LOC-01',
      emergencyType: 'FLOOD',
      severity: 'CRITICAL',
      affectedPeople: 1850,
      rawReport: 'URGENT: Oakridge Medical Clinic basement flooded. Generator at 12% fuel. 42 ICU & dialysis patients need immediate medical kits and clean drinking water.',
      summary: 'Critical medical supply & water emergency at Oakridge Medical Clinic affecting 1,850 people.',
      accessibilityStatus: 'PARTIAL',
      fulfillmentStatus: 'PENDING',
      priorityScore: 96.4,
      priorityRank: 1,
      priorityExplanation: 'Critical severity (40) + Medical urgency (20) + 1,850 affected (18.5) + Wait time (17.9)',
      minutesAgo: 45,
      items: [
        { category: 'MEDICAL_KITS', quantityRequired: 80 },
        { category: 'DRINKING_WATER', quantityRequired: 150 },
        { category: 'RESCUE_EQUIPMENT', quantityRequired: 15 },
      ],
    },
    {
      requestCode: 'REQ-1002',
      locationCode: 'LOC-03',
      emergencyType: 'SUPPLY_DISRUPTION',
      severity: 'CRITICAL',
      affectedPeople: 2400,
      rawReport: 'Maple Creek Estates water main ruptured due to flood surge. 2,400 residents without potable water for 14 hours. Infant formula water critically low.',
      summary: 'Severe potable water shortage at Maple Creek Estates impacting 2,400 residents.',
      accessibilityStatus: 'PARTIAL',
      fulfillmentStatus: 'PENDING',
      priorityScore: 91.8,
      priorityRank: 2,
      priorityExplanation: 'Critical severity (40) + 2,400 affected (20) + Water/Medical urgency (16) + Wait time (15.8)',
      minutesAgo: 65,
      items: [
        { category: 'DRINKING_WATER', quantityRequired: 300 },
        { category: 'HYGIENE_KITS', quantityRequired: 120 },
      ],
    },
    {
      requestCode: 'REQ-1003',
      locationCode: 'LOC-07',
      emergencyType: 'FLOOD',
      severity: 'CRITICAL',
      affectedPeople: 620,
      rawReport: 'Brookside Elderly Home ground floor inundated. 620 residents & staff moved to 2nd floor. Need blankets, medical kits, and water.',
      summary: 'Elderly care facility flooded; vulnerable population needs medical kits and blankets.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'PENDING',
      priorityScore: 86.2,
      priorityRank: 3,
      priorityExplanation: 'Critical severity (40) + Vulnerable medical urgency (20) + 620 affected (12.4) + Wait time (13.8)',
      minutesAgo: 38,
      items: [
        { category: 'MEDICAL_KITS', quantityRequired: 45 },
        { category: 'BLANKETS', quantityRequired: 180 },
        { category: 'DRINKING_WATER', quantityRequired: 100 },
      ],
    },
    {
      requestCode: 'REQ-1004',
      locationCode: 'LOC-02',
      emergencyType: 'FLOOD',
      severity: 'HIGH',
      affectedPeople: 3200,
      rawReport: 'Cedar Valley Shelter at 110% capacity with 3,200 evacuees. Food packets and drinking water running low for evening meal.',
      summary: 'High-volume evacuee shelter requesting food packets and drinking water.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'IN_PROGRESS',
      priorityScore: 78.5,
      priorityRank: 4,
      priorityExplanation: 'High severity (28) + 3,200 affected (25) + Wait time (15.5) + Supply urgency (10)',
      minutesAgo: 80,
      items: [
        { category: 'FOOD_PACKETS', quantityRequired: 350 },
        { category: 'DRINKING_WATER', quantityRequired: 250 },
      ],
    },
    {
      requestCode: 'REQ-1005',
      locationCode: 'LOC-05',
      emergencyType: 'FLOOD',
      severity: 'HIGH',
      affectedPeople: 1650,
      rawReport: 'Willowbend Crossing roads submerged 1.2m. 1,650 residents stranded; rescue boats/equipment and food packets requested.',
      summary: 'Stranded community at Willowbend Crossing needing rescue gear and food.',
      accessibilityStatus: 'PARTIAL',
      fulfillmentStatus: 'PENDING',
      priorityScore: 74.1,
      priorityRank: 5,
      priorityExplanation: 'High severity (28) + 1,650 affected (16.5) + Rescue urgency (15) + Wait time (14.6)',
      minutesAgo: 52,
      items: [
        { category: 'RESCUE_EQUIPMENT', quantityRequired: 25 },
        { category: 'FOOD_PACKETS', quantityRequired: 180 },
        { category: 'DRINKING_WATER', quantityRequired: 150 },
      ],
    },
    {
      requestCode: 'REQ-1006',
      locationCode: 'LOC-06',
      emergencyType: 'SUPPLY_DISRUPTION',
      severity: 'HIGH',
      affectedPeople: 2900,
      rawReport: 'Pinehurst District substation offline. 2,900 residents without refrigeration; requesting shelf-stable food and hygiene kits.',
      summary: 'Power-outage supply disruption in Pinehurst District.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'PENDING',
      priorityScore: 71.0,
      priorityRank: 6,
      priorityExplanation: 'High severity (28) + 2,900 affected (22) + Wait time (12) + Supply urgency (9)',
      minutesAgo: 40,
      items: [
        { category: 'FOOD_PACKETS', quantityRequired: 220 },
        { category: 'HYGIENE_KITS', quantityRequired: 150 },
      ],
    },
    {
      requestCode: 'REQ-1007',
      locationCode: 'LOC-04',
      emergencyType: 'FLOOD',
      severity: 'MEDIUM',
      affectedPeople: 4100,
      rawReport: 'Riverside High School Safe Zone receiving new evacuees from North Ridge. Additional blankets and hygiene kits needed.',
      summary: 'Safe Zone shelter restock for incoming evacuees.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'IN_PROGRESS',
      priorityScore: 61.5,
      priorityRank: 7,
      priorityExplanation: 'Medium severity (18) + 4,100 affected (25) + Wait time (10.5) + Safe zone buffer (8)',
      minutesAgo: 35,
      items: [
        { category: 'BLANKETS', quantityRequired: 200 },
        { category: 'HYGIENE_KITS', quantityRequired: 160 },
      ],
    },
    {
      requestCode: 'REQ-1008',
      locationCode: 'LOC-08',
      emergencyType: 'CYCLONE',
      severity: 'MEDIUM',
      affectedPeople: 2100,
      rawReport: 'Sunnyside Ridge triage tent experienced wind damage. Requesting medical kits and blankets for 2,100 sheltered civilians.',
      summary: 'Triage tent resupply at Sunnyside Ridge.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'PENDING',
      priorityScore: 56.8,
      priorityRank: 8,
      priorityExplanation: 'Medium severity (18) + 2,100 affected (18) + Medical need (12) + Wait time (8.8)',
      minutesAgo: 28,
      items: [
        { category: 'MEDICAL_KITS', quantityRequired: 35 },
        { category: 'BLANKETS', quantityRequired: 120 },
      ],
    },
    {
      requestCode: 'REQ-1009',
      locationCode: 'LOC-01',
      emergencyType: 'FIRE',
      severity: 'HIGH',
      affectedPeople: 420,
      rawReport: 'Electrical short in Oakridge Clinic annex caused minor fire; extinguished, but smoke-damaged medical supplies need replacement.',
      summary: 'Secondary medical kit replacement at Oakridge Clinic.',
      accessibilityStatus: 'PARTIAL',
      fulfillmentStatus: 'PENDING',
      priorityScore: 68.4,
      priorityRank: 9,
      priorityExplanation: 'High severity (28) + Medical urgency (18) + 420 affected (10) + Wait time (12.4)',
      minutesAgo: 30,
      items: [
        { category: 'MEDICAL_KITS', quantityRequired: 30 },
        { category: 'RESCUE_EQUIPMENT', quantityRequired: 10 },
      ],
    },
    {
      requestCode: 'REQ-1010',
      locationCode: 'LOC-03',
      emergencyType: 'FLOOD',
      severity: 'HIGH',
      affectedPeople: 900,
      rawReport: 'Maple Creek North block cut off by debris; requesting rescue equipment and blankets.',
      summary: 'Debris-isolated block at Maple Creek requesting rescue gear.',
      accessibilityStatus: 'PARTIAL',
      fulfillmentStatus: 'PENDING',
      priorityScore: 66.0,
      priorityRank: 10,
      priorityExplanation: 'High severity (28) + Rescue urgency (14) + 900 affected (13) + Wait time (11)',
      minutesAgo: 25,
      items: [
        { category: 'RESCUE_EQUIPMENT', quantityRequired: 15 },
        { category: 'BLANKETS', quantityRequired: 90 },
      ],
    },
    {
      requestCode: 'REQ-1011',
      locationCode: 'LOC-05',
      emergencyType: 'SUPPLY_DISRUPTION',
      severity: 'MEDIUM',
      affectedPeople: 800,
      rawReport: 'Willowbend south farmsteads need hygiene kits and drinking water.',
      summary: 'Hygiene and water request for Willowbend farmsteads.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'PENDING',
      priorityScore: 49.2,
      priorityRank: 11,
      priorityExplanation: 'Medium severity (18) + 800 affected (12) + Wait time (11.2) + Standard urgency (8)',
      minutesAgo: 42,
      items: [
        { category: 'HYGIENE_KITS', quantityRequired: 80 },
        { category: 'DRINKING_WATER', quantityRequired: 90 },
      ],
    },
    {
      requestCode: 'REQ-1012',
      locationCode: 'LOC-02',
      emergencyType: 'FLOOD',
      severity: 'LOW',
      affectedPeople: 450,
      rawReport: 'Cedar Valley Shelter requesting extra blankets for incoming night shift evacuees.',
      summary: 'Supplemental blanket request at Cedar Valley.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'FULFILLED',
      priorityScore: 34.0,
      priorityRank: 12,
      priorityExplanation: 'Low severity (10) + 450 affected (9) + Wait time (10) + Standard (5)',
      minutesAgo: 150,
      items: [{ category: 'BLANKETS', quantityRequired: 100 }],
    },
    {
      requestCode: 'REQ-1013',
      locationCode: 'LOC-06',
      emergencyType: 'FLOOD',
      severity: 'LOW',
      affectedPeople: 600,
      rawReport: 'Pinehurst Community Center requesting drinking water reserves.',
      summary: 'Reserve water restock at Pinehurst.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'FULFILLED',
      priorityScore: 36.5,
      priorityRank: 13,
      priorityExplanation: 'Low severity (10) + 600 affected (10) + Wait time (11.5) + Standard (5)',
      minutesAgo: 180,
      items: [{ category: 'DRINKING_WATER', quantityRequired: 120 }],
    },
    {
      requestCode: 'REQ-1014',
      locationCode: 'LOC-07',
      emergencyType: 'EARTHQUAKE',
      severity: 'LOW',
      affectedPeople: 300,
      rawReport: 'Minor tremor inspection requested at Brookside annex; precautionary hygiene kits.',
      summary: 'Precautionary hygiene kit request at Brookside.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'PENDING',
      priorityScore: 31.2,
      priorityRank: 14,
      priorityExplanation: 'Low severity (10) + 300 affected (7) + Wait time (9.2) + Standard (5)',
      minutesAgo: 22,
      items: [{ category: 'HYGIENE_KITS', quantityRequired: 50 }],
    },
    {
      requestCode: 'REQ-1015',
      locationCode: 'LOC-04',
      emergencyType: 'FLOOD',
      severity: 'LOW',
      affectedPeople: 1100,
      rawReport: 'Riverside High School requesting backup food packets for volunteer staff.',
      summary: 'Volunteer food packet restock at Riverside High School.',
      accessibilityStatus: 'ACCESSIBLE',
      fulfillmentStatus: 'PENDING',
      priorityScore: 38.0,
      priorityRank: 15,
      priorityExplanation: 'Low severity (10) + 1,100 affected (14) + Wait time (9) + Standard (5)',
      minutesAgo: 18,
      items: [{ category: 'FOOD_PACKETS', quantityRequired: 100 }],
    },
  ];

  const createdRequests: Record<string, any> = {};
  for (const r of requestsData) {
    const loc = createdLocations[r.locationCode];
    const req = await client.emergencyRequest.create({
      data: {
        requestCode: r.requestCode,
        scenarioId: scenario.id,
        locationId: loc.id,
        emergencyType: r.emergencyType,
        severity: r.severity,
        affectedPeople: r.affectedPeople,
        rawReport: r.rawReport,
        summary: r.summary,
        accessibilityStatus: r.accessibilityStatus,
        fulfillmentStatus: r.fulfillmentStatus,
        priorityScore: r.priorityScore,
        priorityRank: r.priorityRank,
        priorityExplanation: r.priorityExplanation,
        createdById: coordinator.id,
        createdAt: new Date(now - r.minutesAgo * 60000),
        items: {
          create: r.items.map((it) => ({
            category: it.category,
            quantityRequired: it.quantityRequired,
            quantityAllocated: r.fulfillmentStatus === 'FULFILLED' ? it.quantityRequired : 0,
            quantityDelivered: r.fulfillmentStatus === 'FULFILLED' ? it.quantityRequired : 0,
          })),
        },
      },
    });
    createdRequests[r.requestCode] = req;
  }

  // 8. Create 5 Deliveries (2 DELIVERED, 1 IN_TRANSIT, 1 APPROVED, 1 AWAITING_APPROVAL)
  await client.delivery.create({
    data: {
      deliveryCode: 'DEL-5001',
      scenarioId: scenario.id,
      requestId: createdRequests['REQ-1012'].id,
      warehouseId: whCentral.id,
      vehicleId: createdVehicles['VEH-01'].id,
      status: 'DELIVERED',
      routeJson: JSON.stringify([
        { code: 'WH-CENTRAL', name: whCentral.name, lat: whCentral.latitude, lng: whCentral.longitude },
        { code: 'LOC-06', name: createdLocations['LOC-06'].name, lat: createdLocations['LOC-06'].latitude, lng: createdLocations['LOC-06'].longitude },
        { code: 'LOC-02', name: createdLocations['LOC-02'].name, lat: createdLocations['LOC-02'].latitude, lng: createdLocations['LOC-02'].longitude },
      ]),
      totalDistanceKm: 6.8,
      estimatedMinutes: 15,
      progressPct: 100,
      currentLat: createdLocations['LOC-02'].latitude,
      currentLng: createdLocations['LOC-02'].longitude,
      approvedById: coordinator.id,
      approvedAt: new Date(now - 135 * 60000),
      dispatchedAt: new Date(now - 130 * 60000),
      deliveredAt: new Date(now - 112 * 60000),
      notes: 'Completed initial blanket drop to Cedar Valley Shelter.',
      items: { create: [{ category: 'BLANKETS', quantity: 100 }] },
    },
  });

  await client.delivery.create({
    data: {
      deliveryCode: 'DEL-5002',
      scenarioId: scenario.id,
      requestId: createdRequests['REQ-1013'].id,
      warehouseId: whCentral.id,
      vehicleId: createdVehicles['VEH-05'].id,
      status: 'DELIVERED',
      routeJson: JSON.stringify([
        { code: 'WH-CENTRAL', name: whCentral.name, lat: whCentral.latitude, lng: whCentral.longitude },
        { code: 'LOC-06', name: createdLocations['LOC-06'].name, lat: createdLocations['LOC-06'].latitude, lng: createdLocations['LOC-06'].longitude },
      ]),
      totalDistanceKm: 2.9,
      estimatedMinutes: 6,
      progressPct: 100,
      currentLat: createdLocations['LOC-06'].latitude,
      currentLng: createdLocations['LOC-06'].longitude,
      approvedById: coordinator.id,
      approvedAt: new Date(now - 165 * 60000),
      dispatchedAt: new Date(now - 160 * 60000),
      deliveredAt: new Date(now - 150 * 60000),
      notes: 'Water reserve delivered to Pinehurst Community Center.',
      items: { create: [{ category: 'DRINKING_WATER', quantity: 120 }] },
    },
  });

  await client.delivery.create({
    data: {
      deliveryCode: 'DEL-5003',
      scenarioId: scenario.id,
      requestId: createdRequests['REQ-1004'].id,
      warehouseId: whCentral.id,
      vehicleId: createdVehicles['VEH-04'].id,
      status: 'IN_TRANSIT',
      routeJson: JSON.stringify([
        { code: 'WH-CENTRAL', name: whCentral.name, lat: whCentral.latitude, lng: whCentral.longitude },
        { code: 'LOC-06', name: createdLocations['LOC-06'].name, lat: createdLocations['LOC-06'].latitude, lng: createdLocations['LOC-06'].longitude },
        { code: 'LOC-02', name: createdLocations['LOC-02'].name, lat: createdLocations['LOC-02'].latitude, lng: createdLocations['LOC-02'].longitude },
      ]),
      totalDistanceKm: 6.8,
      estimatedMinutes: 15,
      progressPct: 55,
      currentLat: 40.435,
      currentLng: -82.430,
      approvedById: coordinator.id,
      approvedAt: new Date(now - 20 * 60000),
      dispatchedAt: new Date(now - 12 * 60000),
      notes: 'En route to Cedar Valley Shelter via Pinehurst Blvd.',
      items: {
        create: [
          { category: 'FOOD_PACKETS', quantity: 200 },
          { category: 'DRINKING_WATER', quantity: 150 },
        ],
      },
    },
  });

  await client.delivery.create({
    data: {
      deliveryCode: 'DEL-5004',
      scenarioId: scenario.id,
      requestId: createdRequests['REQ-1007'].id,
      warehouseId: whNorth.id,
      vehicleId: createdVehicles['VEH-08'].id,
      status: 'APPROVED',
      routeJson: JSON.stringify([
        { code: 'WH-NORTH', name: whNorth.name, lat: whNorth.latitude, lng: whNorth.longitude },
        { code: 'LOC-04', name: createdLocations['LOC-04'].name, lat: createdLocations['LOC-04'].latitude, lng: createdLocations['LOC-04'].longitude },
      ]),
      totalDistanceKm: 3.4,
      estimatedMinutes: 7,
      progressPct: 0,
      currentLat: whNorth.latitude,
      currentLng: whNorth.longitude,
      approvedById: coordinator.id,
      approvedAt: new Date(now - 5 * 60000),
      notes: 'Approved for Riverside High School Safe Zone restock.',
      items: {
        create: [
          { category: 'BLANKETS', quantity: 120 },
          { category: 'HYGIENE_KITS', quantity: 100 },
        ],
      },
    },
  });

  await client.delivery.create({
    data: {
      deliveryCode: 'DEL-5005',
      scenarioId: scenario.id,
      requestId: createdRequests['REQ-1001'].id,
      warehouseId: whCentral.id,
      vehicleId: createdVehicles['VEH-02'].id,
      status: 'AWAITING_APPROVAL',
      routeJson: JSON.stringify([
        { code: 'WH-CENTRAL', name: whCentral.name, lat: whCentral.latitude, lng: whCentral.longitude },
        { code: 'LOC-01', name: createdLocations['LOC-01'].name, lat: createdLocations['LOC-01'].latitude, lng: createdLocations['LOC-01'].longitude },
      ]),
      alternativeJson: JSON.stringify([
        { code: 'WH-CENTRAL', name: whCentral.name, lat: whCentral.latitude, lng: whCentral.longitude },
        { code: 'LOC-04', name: createdLocations['LOC-04'].name, lat: createdLocations['LOC-04'].latitude, lng: createdLocations['LOC-04'].longitude },
        { code: 'LOC-01', name: createdLocations['LOC-01'].name, lat: createdLocations['LOC-01'].latitude, lng: createdLocations['LOC-01'].longitude },
      ]),
      totalDistanceKm: 4.8,
      estimatedMinutes: 10,
      progressPct: 0,
      currentLat: whCentral.latitude,
      currentLng: whCentral.longitude,
      notes: 'Proposed priority medical dispatch via Riverdale East Bridge (RD-04).',
      items: {
        create: [
          { category: 'MEDICAL_KITS', quantity: 80 },
          { category: 'DRINKING_WATER', quantity: 150 },
        ],
      },
    },
  });

  // 9. Initial Agent Workflow & 6 Agent Executions
  const wf = await client.agentWorkflow.create({
    data: {
      workflowCode: 'WF-INIT-001',
      scenarioId: scenario.id,
      triggerType: 'MANUAL',
      status: 'COMPLETED',
      inputSummary: 'Initial baseline triage of Operation Flood Shield (15 emergency requests).',
      outputSummary: 'Identified 3 critical requests, verified 3 warehouse inventories, calculated safe routes, and proposed priority delivery DEL-5005.',
      startedAt: new Date(now - 6 * 60000),
      completedAt: new Date(now - 5 * 60000),
    },
  });

  const baseAgents = [
    {
      agentName: 'Emergency Intelligence Agent',
      agentRole: 'Report Analysis & Extraction',
      stepOrder: 1,
      status: 'COMPLETED',
      inputJson: JSON.stringify({ requestsCount: 15, region: 'Riverdale Flood Basin' }),
      outputJson: JSON.stringify({
        summary: 'Analyzed 15 incoming flood & supply reports. Flagged Oakridge Medical Clinic (REQ-1001) and Maple Creek Estates (REQ-1002) as immediate life-safety priorities.',
        criticalLocations: ['LOC-01', 'LOC-03', 'LOC-07'],
        uncertaintyIndicators: ['LOC-03 water contamination extent unverified by field sensor'],
      }),
      durationMs: 420,
    },
    {
      agentName: 'Emergency Prioritization Agent',
      agentRole: 'Deterministic Urgency Scoring',
      stepOrder: 2,
      status: 'COMPLETED',
      inputJson: JSON.stringify({ pendingRequests: 11 }),
      outputJson: JSON.stringify({
        topRanked: [
          { requestCode: 'REQ-1001', score: 96.4 },
          { requestCode: 'REQ-1002', score: 91.8 },
          { requestCode: 'REQ-1003', score: 86.2 },
        ],
      }),
      durationMs: 115,
    },
    {
      agentName: 'Resource Inventory Agent',
      agentRole: 'Stock Matching & Reservation',
      stepOrder: 3,
      status: 'COMPLETED',
      inputJson: JSON.stringify({ warehouses: ['WH-NORTH', 'WH-CENTRAL', 'WH-SOUTH'] }),
      outputJson: JSON.stringify({
        status: 'Sufficient stock in WH-CENTRAL for REQ-1001 medical kits & water.',
        shortages: [],
      }),
      durationMs: 180,
    },
    {
      agentName: 'Route Intelligence Agent',
      agentRole: 'Graph Shortest-Path & Safety',
      stepOrder: 4,
      status: 'COMPLETED',
      inputJson: JSON.stringify({ origin: 'WH-CENTRAL', destination: 'LOC-01' }),
      outputJson: JSON.stringify({
        recommendedRoute: ['WH-CENTRAL', 'LOC-01'],
        distanceKm: 4.8,
        estimatedMinutes: 10,
        alternativeDistanceKm: 7.8,
      }),
      durationMs: 95,
    },
    {
      agentName: 'Logistics Coordination Agent',
      agentRole: 'Vehicle & Delivery Planning',
      stepOrder: 5,
      status: 'COMPLETED',
      inputJson: JSON.stringify({ vehicle: 'VEH-02', capacity: 250 }),
      outputJson: JSON.stringify({
        proposedDelivery: 'DEL-5005',
        awaitingApproval: true,
      }),
      durationMs: 140,
    },
    {
      agentName: 'Delivery Monitoring Agent',
      agentRole: 'Transit & Anomaly Tracking',
      stepOrder: 6,
      status: 'COMPLETED',
      inputJson: JSON.stringify({ activeDeliveries: 1 }),
      outputJson: JSON.stringify({
        tracking: [{ deliveryCode: 'DEL-5003', progressPct: 55, status: 'IN_TRANSIT' }],
        alerts: [],
      }),
      durationMs: 85,
    },
  ];

  for (const ag of baseAgents) {
    await client.agentExecution.create({
      data: {
        workflowId: wf.id,
        ...ag,
      },
    });
  }

  // 10. Notifications & Activity Logs
  await client.notification.createMany({
    data: [
      {
        roleTarget: 'COORDINATOR',
        type: 'APPROVAL_NEEDED',
        title: 'Coordinator Approval Required: DEL-5005',
        message: 'Critical medical dispatch (80 Medical Kits, 150 Water) to Oakridge Medical Clinic is awaiting approval.',
        severity: 'CRITICAL',
        relatedEntityType: 'Delivery',
        relatedEntityId: 'DEL-5005',
      },
      {
        roleTarget: 'ALL',
        type: 'ALERT',
        title: 'Operation Flood Shield Initialized',
        message: 'Simulated disaster environment loaded with 3 warehouses, 8 affected zones, 10 vehicles, and 15 requests.',
        severity: 'INFO',
        relatedEntityType: 'Scenario',
        relatedEntityId: scenario.id,
      },
    ],
  });

  await client.activityLog.createMany({
    data: [
      {
        userId: admin.id,
        actorType: 'SYSTEM',
        actorName: 'Scenario Seeder',
        action: 'SCENARIO_INITIALIZED',
        entityType: 'EmergencyScenario',
        entityId: scenario.id,
        detailsJson: JSON.stringify({ name: 'Operation Flood Shield', requests: 15, vehicles: 10 }),
      },
      {
        actorType: 'AGENT',
        actorName: 'Swarm Orchestrator',
        action: 'WORKFLOW_COMPLETED',
        entityType: 'AgentWorkflow',
        entityId: wf.id,
        detailsJson: JSON.stringify({ workflowCode: 'WF-INIT-001', proposedDeliveries: ['DEL-5005'] }),
      },
    ],
  });

  return {
    scenarioId: scenario.id,
    users: [admin.email, coordinator.email, operator.email],
  };
}

if (require.main === module) {
  seedDatabase()
    .then((res) => {
      console.log('Seeded ResQ Swarm database:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
