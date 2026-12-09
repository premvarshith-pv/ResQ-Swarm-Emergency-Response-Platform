import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { getActiveScenario, logActivity, createNotification } from '../utils/logger';

const router = Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const scenario = await getActiveScenario();
    const warehouses = await prisma.warehouse.findMany({
      where: { scenarioId: scenario.id },
      include: { inventory: { orderBy: { category: 'asc' } } },
      orderBy: { code: 'asc' },
    });
    return res.json({ warehouses });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/inventory', authenticate, async (req, res, next) => {
  try {
    const warehouse = await prisma.warehouse.findUnique({
      where: { id: String(req.params.id) },
      include: { inventory: { orderBy: { category: 'asc' } } },
    });
    if (!warehouse) {
      return res.status(404).json({ error: 'Warehouse not found' });
    }
    return res.json({ warehouse, inventory: warehouse.inventory });
  } catch (err) {
    return next(err);
  }
});

const updateInventorySchema = z.object({
  category: z.string(),
  quantityAvailable: z.number().int().min(0),
});

router.patch(
  '/:id/inventory',
  authenticate,
  requireRole('ADMIN', 'COORDINATOR'),
  async (req: AuthRequest, res, next) => {
    try {
      const { category, quantityAvailable } = updateInventorySchema.parse(req.body);
      const item = await prisma.inventoryItem.findUnique({
        where: {
          warehouseId_category: { warehouseId: String(req.params.id), category },
        },
      });
      if (!item) {
        return res.status(404).json({ error: 'Inventory item not found' });
      }

      const updated = await prisma.inventoryItem.update({
        where: { id: item.id },
        data: { quantityAvailable },
      });

      await logActivity({
        userId: req.user!.id,
        actorType: 'USER',
        actorName: req.user!.name,
        action: 'INVENTORY_UPDATED',
        entityType: 'InventoryItem',
        entityId: updated.id,
        details: { warehouseId: req.params.id, category, quantityAvailable },
      });

      return res.json({ item: updated });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/:id/shortage',
  authenticate,
  requireRole('ADMIN', 'COORDINATOR'),
  async (req: AuthRequest, res, next) => {
    try {
      const category = String(req.body.category || 'DRINKING_WATER');
      const item = await prisma.inventoryItem.findUnique({
        where: { warehouseId_category: { warehouseId: String(req.params.id), category } },
        include: { warehouse: true },
      });
      if (!item) {
        return res.status(404).json({ error: 'Inventory item not found' });
      }

      const reduced = Math.max(0, Math.floor(item.quantityAvailable * 0.15));
      const updated = await prisma.inventoryItem.update({
        where: { id: item.id },
        data: { quantityAvailable: reduced },
      });

      await createNotification({
        roleTarget: 'ALL',
        type: 'SHORTAGE',
        title: `Warehouse Shortage Alert: ${item.warehouse.code}`,
        message: `${category.replace('_', ' ')} dropped to ${reduced} ${item.unit} at ${item.warehouse.name}.`,
        severity: 'WARNING',
        relatedEntityType: 'Warehouse',
        relatedEntityId: item.warehouseId,
      });

      await logActivity({
        userId: req.user!.id,
        actorType: 'SIMULATION',
        actorName: req.user!.name,
        action: 'SHORTAGE_TRIGGERED',
        entityType: 'Warehouse',
        entityId: item.warehouseId,
        details: { category, newQuantity: reduced },
      });

      return res.json({ item: updated });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
