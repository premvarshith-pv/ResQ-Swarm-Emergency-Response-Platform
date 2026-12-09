-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'COORDINATOR',
    "badgeId" TEXT,
    "phone" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "EmergencyScenario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "region" TEXT NOT NULL DEFAULT 'Riverdale Flood Basin',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "isSimulated" BOOLEAN NOT NULL DEFAULT true,
    "simulationSpeed" REAL NOT NULL DEFAULT 1.0,
    "tickCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AffectedLocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scenarioId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "latitude" REAL NOT NULL,
    "longitude" REAL NOT NULL,
    "population" INTEGER NOT NULL,
    "floodLevel" TEXT NOT NULL DEFAULT 'MODERATE',
    "accessibilityStatus" TEXT NOT NULL DEFAULT 'ACCESSIBLE',
    "isSafeZone" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "AffectedLocation_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmergencyRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestCode" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "emergencyType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "affectedPeople" INTEGER NOT NULL,
    "rawReport" TEXT NOT NULL,
    "summary" TEXT,
    "uncertaintyNotes" TEXT,
    "accessibilityStatus" TEXT NOT NULL DEFAULT 'ACCESSIBLE',
    "fulfillmentStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "priorityScore" REAL NOT NULL DEFAULT 0,
    "priorityRank" INTEGER,
    "priorityExplanation" TEXT,
    "manualOverride" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmergencyRequest_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmergencyRequest_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "AffectedLocation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmergencyRequest_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmergencyRequestItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quantityRequired" INTEGER NOT NULL,
    "quantityAllocated" INTEGER NOT NULL DEFAULT 0,
    "quantityDelivered" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "EmergencyRequestItem_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "EmergencyRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Warehouse" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scenarioId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "regionName" TEXT NOT NULL,
    "latitude" REAL NOT NULL,
    "longitude" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPERATIONAL',
    "capacity" INTEGER NOT NULL DEFAULT 5000,
    "managerName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Warehouse_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "InventoryItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "warehouseId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quantityAvailable" INTEGER NOT NULL,
    "quantityReserved" INTEGER NOT NULL DEFAULT 0,
    "minThreshold" INTEGER NOT NULL DEFAULT 50,
    "unit" TEXT NOT NULL DEFAULT 'units',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "InventoryItem_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Vehicle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scenarioId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "currentLat" REAL NOT NULL,
    "currentLng" REAL NOT NULL,
    "driverName" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Vehicle_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RoadSegment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scenarioId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fromCode" TEXT NOT NULL,
    "toCode" TEXT NOT NULL,
    "fromName" TEXT NOT NULL,
    "toName" TEXT NOT NULL,
    "fromLat" REAL NOT NULL,
    "fromLng" REAL NOT NULL,
    "toLat" REAL NOT NULL,
    "toLng" REAL NOT NULL,
    "distanceKm" REAL NOT NULL,
    "baseTimeMin" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "riskLevel" TEXT NOT NULL DEFAULT 'LOW',
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RoadSegment_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deliveryCode" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "vehicleId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'AWAITING_APPROVAL',
    "routeJson" TEXT NOT NULL,
    "alternativeJson" TEXT,
    "totalDistanceKm" REAL NOT NULL,
    "estimatedMinutes" REAL NOT NULL,
    "progressPct" REAL NOT NULL DEFAULT 0,
    "currentLat" REAL NOT NULL,
    "currentLng" REAL NOT NULL,
    "approvedById" TEXT,
    "approvedAt" DATETIME,
    "dispatchedAt" DATETIME,
    "deliveredAt" DATETIME,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Delivery_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Delivery_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "EmergencyRequest" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Delivery_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Delivery_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Delivery_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DeliveryItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deliveryId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "DeliveryItem_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentWorkflow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowCode" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "inputSummary" TEXT NOT NULL,
    "outputSummary" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "errorMessage" TEXT,
    CONSTRAINT "AgentWorkflow_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "EmergencyScenario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AgentExecution" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowId" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "agentRole" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "inputJson" TEXT NOT NULL,
    "outputJson" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "errorMessage" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "executedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AgentExecution_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "AgentWorkflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "roleTarget" TEXT,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'INFO',
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "relatedEntityType" TEXT,
    "relatedEntityId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "actorType" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "detailsJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActivityLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "AffectedLocation_scenarioId_idx" ON "AffectedLocation"("scenarioId");

-- CreateIndex
CREATE UNIQUE INDEX "AffectedLocation_scenarioId_code_key" ON "AffectedLocation"("scenarioId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "EmergencyRequest_requestCode_key" ON "EmergencyRequest"("requestCode");

-- CreateIndex
CREATE INDEX "EmergencyRequest_scenarioId_severity_idx" ON "EmergencyRequest"("scenarioId", "severity");

-- CreateIndex
CREATE INDEX "EmergencyRequest_fulfillmentStatus_idx" ON "EmergencyRequest"("fulfillmentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "EmergencyRequestItem_requestId_category_key" ON "EmergencyRequestItem"("requestId", "category");

-- CreateIndex
CREATE INDEX "Warehouse_scenarioId_idx" ON "Warehouse"("scenarioId");

-- CreateIndex
CREATE UNIQUE INDEX "Warehouse_scenarioId_code_key" ON "Warehouse"("scenarioId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryItem_warehouseId_category_key" ON "InventoryItem"("warehouseId", "category");

-- CreateIndex
CREATE INDEX "Vehicle_scenarioId_status_idx" ON "Vehicle"("scenarioId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Vehicle_scenarioId_code_key" ON "Vehicle"("scenarioId", "code");

-- CreateIndex
CREATE INDEX "RoadSegment_scenarioId_status_idx" ON "RoadSegment"("scenarioId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "RoadSegment_scenarioId_code_key" ON "RoadSegment"("scenarioId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_deliveryCode_key" ON "Delivery"("deliveryCode");

-- CreateIndex
CREATE INDEX "Delivery_scenarioId_status_idx" ON "Delivery"("scenarioId", "status");

-- CreateIndex
CREATE INDEX "Delivery_requestId_idx" ON "Delivery"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryItem_deliveryId_category_key" ON "DeliveryItem"("deliveryId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "AgentWorkflow_workflowCode_key" ON "AgentWorkflow"("workflowCode");

-- CreateIndex
CREATE INDEX "AgentWorkflow_scenarioId_startedAt_idx" ON "AgentWorkflow"("scenarioId", "startedAt");

-- CreateIndex
CREATE INDEX "AgentExecution_workflowId_stepOrder_idx" ON "AgentExecution"("workflowId", "stepOrder");

-- CreateIndex
CREATE INDEX "Notification_createdAt_idx" ON "Notification"("createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt");
