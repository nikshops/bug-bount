const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../middleware/auditLogger');
const cacheService = require('./cacheService');

async function listInventory(query = {}) {
  const lowStockOnly = query.lowStock === 'true';
  const outOfStockOnly = query.outOfStock === 'true';
  const search = query.search ? String(query.search).trim() : null;

  const where = {};
  if (outOfStockOnly) {
    where.availableStock = { lte: 0 };
  }
  if (search) {
    where.product = {
      OR: [{ name: { contains: search } }, { sku: { contains: search } }],
    };
  }

  let rows = await prisma.inventory.findMany({
    where,
    include: {
      product: {
        select: { id: true, name: true, sku: true, status: true, salePrice: true },
      },
      variant: {
        select: { id: true, sku: true, color: true, size: true },
      },
    },
    orderBy: [{ availableStock: 'asc' }, { id: 'asc' }],
  });

  if (lowStockOnly) {
    rows = rows.filter((r) => r.availableStock <= r.lowStockThreshold);
  }

  return rows.map((row) => ({
    ...row,
    isLowStock: row.availableStock > 0 && row.availableStock <= row.lowStockThreshold,
    isOutOfStock: row.availableStock <= 0,
  }));
}

async function updateInventoryStock(inventoryId, payload, req) {
  const existing = await prisma.inventory.findUnique({
    where: { id: Number(inventoryId) },
    include: { product: true },
  });
  if (!existing) throw new AppError('Inventory record not found', 404);

  const newAvailable =
    payload.availableStock !== undefined
      ? Number(payload.availableStock)
      : existing.availableStock + (Number(payload.adjustment) || 0);

  if (Number.isNaN(newAvailable) || newAvailable < 0) {
    throw new AppError('Available stock cannot be negative', 400);
  }

  const quantityChange = newAvailable - existing.availableStock;
  const lowStockThreshold =
    payload.lowStockThreshold !== undefined
      ? Number(payload.lowStockThreshold)
      : existing.lowStockThreshold;

  const [updated] = await prisma.$transaction([
    prisma.inventory.update({
      where: { id: existing.id },
      data: {
        availableStock: newAvailable,
        lowStockThreshold,
        warehouseLocation: payload.warehouseLocation || existing.warehouseLocation,
      },
      include: { product: true, variant: true },
    }),
    prisma.inventoryTransaction.create({
      data: {
        productId: existing.productId,
        variantId: existing.variantId,
        userId: req?.user?.id || null,
        type: payload.type || (quantityChange >= 0 ? 'RESTOCK' : 'ADJUSTMENT'),
        quantityChange,
        previousStock: existing.availableStock,
        newStock: newAvailable,
        note: payload.note || 'Manual inventory update by administrator',
      },
    }),
  ]);

  // Update parent product status if all inventory is depleted or restored
  const allProductInv = await prisma.inventory.findMany({
    where: { productId: existing.productId },
  });
  const totalAvail = allProductInv.reduce((sum, i) => sum + i.availableStock, 0);
  if (totalAvail <= 0 && existing.product.status === 'ACTIVE') {
    await prisma.product.update({
      where: { id: existing.productId },
      data: { status: 'OUT_OF_STOCK' },
    });
  } else if (totalAvail > 0 && existing.product.status === 'OUT_OF_STOCK') {
    await prisma.product.update({
      where: { id: existing.productId },
      data: { status: 'ACTIVE' },
    });
  }

  await cacheService.invalidateInventory(existing.productId);
  await cacheService.invalidateProductDetail(existing.productId, existing.product.slug);

  await recordAuditLog({
    action: 'INVENTORY_UPDATED',
    entityType: 'Inventory',
    entityId: updated.id,
    details: {
      productId: existing.productId,
      previousStock: existing.availableStock,
      newStock: newAvailable,
    },
    req,
  });

  return updated;
}

async function listInventoryTransactions(limit = 60, productId = null) {
  const where = productId ? { productId: Number(productId) } : {};
  return prisma.inventoryTransaction.findMany({
    where,
    take: Math.min(200, Number(limit) || 60),
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { id: true, name: true, sku: true } },
      variant: { select: { id: true, sku: true, color: true, size: true } },
      user: { select: { id: true, username: true } },
    },
  });
}

module.exports = {
  listInventory,
  updateInventoryStock,
  listInventoryTransactions,
};
