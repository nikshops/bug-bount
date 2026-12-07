const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { computeSalePrice, roundCurrency } = require('../utils/pricing');
const { recordAuditLog } = require('../middleware/auditLogger');
const cacheService = require('./cacheService');
const { formatOrder } = require('./orderService');

const VALID_ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

async function getDashboardStats() {
  const [
    totalCustomers,
    totalOrders,
    totalProducts,
    totalCategories,
    revenueOrders,
    recentOrders,
    inventoryRows,
    ordersByStatus,
  ] = await Promise.all([
    prisma.user.count({ where: { role: { name: 'CUSTOMER' } } }),
    prisma.order.count(),
    prisma.product.count(),
    prisma.category.count(),
    prisma.order.findMany({
      where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
      select: { totalAmount: true },
    }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, username: true, email: true, firstName: true, lastName: true } },
        items: true,
        payments: true,
      },
    }),
    prisma.inventory.findMany({
      include: {
        product: { select: { id: true, name: true, sku: true } },
        variant: { select: { id: true, sku: true, color: true, size: true } },
      },
    }),
    prisma.order.groupBy({
      by: ['status'],
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
  ]);

  const totalRevenue = roundCurrency(
    revenueOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0)
  );
  const lowStockAlerts = inventoryRows
    .filter((i) => i.availableStock <= i.lowStockThreshold)
    .slice(0, 12);

  return {
    kpis: {
      totalCustomers,
      totalOrders,
      totalProducts,
      totalCategories,
      totalRevenue,
      lowStockCount: inventoryRows.filter((i) => i.availableStock <= i.lowStockThreshold).length,
      outOfStockCount: inventoryRows.filter((i) => i.availableStock <= 0).length,
    },
    ordersByStatus: ordersByStatus.map((row) => ({
      status: row.status,
      count: row._count.id,
      revenue: roundCurrency(row._sum.totalAmount || 0),
    })),
    lowStockAlerts,
    recentOrders: recentOrders.map(formatOrder),
  };
}

async function getSalesReport() {
  const [orders, topItems, categories] = await Promise.all([
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, username: true, email: true } },
        items: true,
      },
    }),
    prisma.orderItem.groupBy({
      by: ['productId', 'productName'],
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { lineTotal: 'desc' } },
      take: 10,
    }),
    prisma.category.findMany({
      include: {
        products: {
          include: {
            orderItems: { select: { lineTotal: true, quantity: true } },
          },
        },
      },
    }),
  ]);

  const grossRevenue = roundCurrency(
    orders
      .filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status))
      .reduce((sum, o) => sum + o.totalAmount, 0)
  );
  const totalDiscounts = roundCurrency(orders.reduce((sum, o) => sum + o.discountAmount, 0));
  const averageOrderValue = orders.length > 0 ? roundCurrency(grossRevenue / orders.length) : 0;

  const revenueByCategory = categories.map((cat) => {
    let revenue = 0;
    let unitsSold = 0;
    for (const p of cat.products) {
      for (const oi of p.orderItems) {
        revenue += oi.lineTotal;
        unitsSold += oi.quantity;
      }
    }
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      unitsSold,
      revenue: roundCurrency(revenue),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalOrders: orders.length,
      grossRevenue,
      totalDiscounts,
      averageOrderValue,
    },
    topSellingProducts: topItems.map((t) => ({
      productId: t.productId,
      productName: t.productName,
      unitsSold: t._sum.quantity || 0,
      revenue: roundCurrency(t._sum.lineTotal || 0),
    })),
    revenueByCategory,
    recentTransactions: orders.slice(0, 15).map((o) => ({
      orderNumber: o.orderNumber,
      customerEmail: o.user?.email,
      status: o.status,
      totalAmount: o.totalAmount,
      couponCode: o.couponCode,
      createdAt: o.createdAt,
    })),
  };
}

async function listUsersAdmin(query = {}) {
  const search = query.search ? String(query.search).trim() : null;
  const where = search
    ? {
        OR: [
          { username: { contains: search } },
          { email: { contains: search } },
          { firstName: { contains: search } },
          { lastName: { contains: search } },
        ],
      }
    : {};

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      role: true,
      _count: { select: { orders: true, reviews: true, addresses: true } },
    },
  });

  return users.map((u) => ({
    id: u.id,
    username: u.username,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    phone: u.phone,
    role: u.role.name,
    isActive: u.isActive,
    emailVerified: u.emailVerified,
    loyaltyTier: u.loyaltyTier,
    failedLoginAttempts: u.failedLoginAttempts,
    lockedUntil: u.lockedUntil,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    counts: u._count,
  }));
}

async function updateUserAdmin(userId, payload, req) {
  const existing = await prisma.user.findUnique({ where: { id: Number(userId) } });
  if (!existing) throw new AppError('User not found', 404);

  const data = {};
  if (payload.isActive !== undefined) data.isActive = Boolean(payload.isActive);
  if (payload.emailVerified !== undefined) data.emailVerified = Boolean(payload.emailVerified);
  if (payload.loyaltyTier !== undefined) data.loyaltyTier = String(payload.loyaltyTier);
  if (payload.unlockAccount) {
    data.failedLoginAttempts = 0;
    data.lockedUntil = null;
  }
  if (payload.role) {
    const roleRecord = await prisma.role.findUnique({ where: { name: String(payload.role).toUpperCase() } });
    if (roleRecord) data.roleId = roleRecord.id;
  }

  const updated = await prisma.user.update({
    where: { id: existing.id },
    data,
    include: { role: true },
  });

  await recordAuditLog({
    action: 'ADMIN_USER_UPDATED',
    entityType: 'User',
    entityId: updated.id,
    details: payload,
    req,
  });

  return {
    id: updated.id,
    username: updated.username,
    email: updated.email,
    role: updated.role.name,
    isActive: updated.isActive,
    emailVerified: updated.emailVerified,
    loyaltyTier: updated.loyaltyTier,
  };
}

async function listProductsAdmin(query = {}) {
  const search = query.search ? String(query.search).trim() : null;
  const where = search
    ? {
        OR: [
          { name: { contains: search } },
          { sku: { contains: search } },
          { brand: { contains: search } },
        ],
      }
    : {};

  const products = await prisma.product.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      category: true,
      inventory: true,
      variants: { include: { inventory: true } },
    },
  });

  return products.map((p) => ({
    ...p,
    availableStock: p.inventory.reduce((sum, i) => sum + i.availableStock, 0),
    soldStock: p.inventory.reduce((sum, i) => sum + i.soldStock, 0),
  }));
}

async function createProductAdmin(payload, req) {
  const price = Number(payload.price);
  const discountPercent = Number(payload.discountPercent || 0);
  const salePrice = computeSalePrice(price, discountPercent);
  const slug =
    payload.slug ||
    `${payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now().toString().slice(-4)}`;

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        sku: payload.sku.trim().toUpperCase(),
        name: payload.name.trim(),
        slug,
        description: payload.description.trim(),
        shortDesc: payload.shortDesc || payload.description.slice(0, 120),
        brand: payload.brand || 'NovaCart Essentials',
        categoryId: Number(payload.categoryId),
        price,
        discountPercent,
        salePrice,
        imageUrl: payload.imageUrl || '/images/products/default-product.svg',
        status: payload.status || 'ACTIVE',
        isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : true,
        isFeatured: Boolean(payload.isFeatured),
        isTrending: Boolean(payload.isTrending),
        weightKg: Number(payload.weightKg || 0.5),
        tags: payload.tags || null,
      },
      include: { category: true },
    });

    const initialStock = Number(payload.initialStock ?? 25);
    await tx.inventory.create({
      data: {
        productId: created.id,
        availableStock: initialStock,
        lowStockThreshold: Number(payload.lowStockThreshold ?? 5),
        warehouseLocation: payload.warehouseLocation || 'WH-A1',
      },
    });

    await tx.inventoryTransaction.create({
      data: {
        productId: created.id,
        userId: req?.user?.id || null,
        type: 'RESTOCK',
        quantityChange: initialStock,
        previousStock: 0,
        newStock: initialStock,
        note: 'Initial product stock',
      },
    });

    return created;
  });

  await cacheService.invalidateAllProductLists();
  await cacheService.invalidatePublicStats();

  await recordAuditLog({
    action: 'PRODUCT_CREATED',
    entityType: 'Product',
    entityId: product.id,
    details: { name: product.name, sku: product.sku, price: product.price },
    req,
  });

  return product;
}

async function updateProductAdmin(productId, payload, req) {
  const existing = await prisma.product.findUnique({ where: { id: Number(productId) } });
  if (!existing) throw new AppError('Product not found', 404);

  const price = payload.price !== undefined ? Number(payload.price) : existing.price;
  const discountPercent =
    payload.discountPercent !== undefined ? Number(payload.discountPercent) : existing.discountPercent;
  const salePrice = computeSalePrice(price, discountPercent);

  const updated = await prisma.product.update({
    where: { id: existing.id },
    data: {
      name: payload.name !== undefined ? payload.name.trim() : existing.name,
      description: payload.description !== undefined ? payload.description : existing.description,
      shortDesc: payload.shortDesc !== undefined ? payload.shortDesc : existing.shortDesc,
      brand: payload.brand !== undefined ? payload.brand : existing.brand,
      categoryId: payload.categoryId !== undefined ? Number(payload.categoryId) : existing.categoryId,
      price,
      discountPercent,
      salePrice,
      imageUrl: payload.imageUrl !== undefined ? payload.imageUrl : existing.imageUrl,
      status: payload.status !== undefined ? payload.status : existing.status,
      isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existing.isActive,
      isFeatured: payload.isFeatured !== undefined ? Boolean(payload.isFeatured) : existing.isFeatured,
      isTrending: payload.isTrending !== undefined ? Boolean(payload.isTrending) : existing.isTrending,
      tags: payload.tags !== undefined ? payload.tags : existing.tags,
    },
    include: { category: true },
  });

  await cacheService.invalidateProductDetail(updated.id, updated.slug);

  await recordAuditLog({
    action: 'PRODUCT_UPDATED',
    entityType: 'Product',
    entityId: updated.id,
    details: { name: updated.name, price: updated.price, salePrice: updated.salePrice, status: updated.status },
    req,
  });

  return updated;
}

async function deleteProductAdmin(productId, req) {
  const existing = await prisma.product.findUnique({
    where: { id: Number(productId) },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!existing) throw new AppError('Product not found', 404);

  if (existing._count.orderItems > 0) {
    // Soft-archive products linked to historical orders to preserve referential integrity
    const archived = await prisma.product.update({
      where: { id: existing.id },
      data: { isActive: false, status: 'DISCONTINUED' },
    });
    await cacheService.invalidateProductDetail(existing.id, existing.slug);
    await cacheService.invalidateAllProductLists();
    await recordAuditLog({
      action: 'PRODUCT_ARCHIVED',
      entityType: 'Product',
      entityId: existing.id,
      details: { reason: 'Linked to existing orders' },
      req,
    });
    return { archived: true, product: archived };
  }

  await prisma.product.delete({ where: { id: existing.id } });
  await cacheService.invalidateProductDetail(existing.id, existing.slug);
  await cacheService.invalidateAllProductLists();
  await cacheService.invalidatePublicStats();

  await recordAuditLog({
    action: 'PRODUCT_DELETED',
    entityType: 'Product',
    entityId: existing.id,
    details: { name: existing.name, sku: existing.sku },
    req,
  });

  return { deletedId: existing.id };
}

async function listOrdersAdmin(query = {}) {
  const where = {};
  if (query.status) {
    where.status = String(query.status).toUpperCase();
  }
  if (query.search) {
    where.OR = [
      { orderNumber: { contains: String(query.search).trim() } },
      { user: { email: { contains: String(query.search).trim() } } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, username: true, email: true, firstName: true, lastName: true } },
      items: true,
      payments: true,
    },
  });

  return orders.map(formatOrder);
}

async function updateOrderStatusAdmin(orderId, { status, notes }, req) {
  const nextStatus = String(status || '').toUpperCase();
  if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
    throw new AppError(`Invalid order status. Allowed: ${VALID_ORDER_STATUSES.join(', ')}`, 400);
  }

  const existing = await prisma.order.findUnique({ where: { id: Number(orderId) } });
  if (!existing) throw new AppError('Order not found', 404);

  const data = { status: nextStatus };
  if (notes !== undefined) data.notes = notes;
  if (nextStatus === 'SHIPPED' && !existing.shippedAt) data.shippedAt = new Date();
  if (nextStatus === 'DELIVERED' && !existing.deliveredAt) data.deliveredAt = new Date();
  if (nextStatus === 'CANCELLED' && !existing.cancelledAt) data.cancelledAt = new Date();

  const updated = await prisma.order.update({
    where: { id: existing.id },
    data,
    include: {
      user: { select: { id: true, username: true, email: true, firstName: true, lastName: true } },
      items: true,
      payments: true,
    },
  });

  if (nextStatus === 'REFUNDED') {
    await prisma.payment.updateMany({
      where: { orderId: existing.id },
      data: { status: 'REFUNDED', gatewayMessage: 'Refunded by administrator (simulated)' },
    });
  }

  await recordAuditLog({
    action: 'ORDER_STATUS_UPDATED',
    entityType: 'Order',
    entityId: updated.id,
    details: { orderNumber: updated.orderNumber, from: existing.status, to: nextStatus },
    req,
  });

  return formatOrder(updated);
}

async function listAuditLogs(limit = 100) {
  return prisma.auditLog.findMany({
    take: Math.min(300, Number(limit) || 100),
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { id: true, username: true, email: true } },
    },
  });
}

module.exports = {
  getDashboardStats,
  getSalesReport,
  listUsersAdmin,
  updateUserAdmin,
  listProductsAdmin,
  createProductAdmin,
  updateProductAdmin,
  deleteProductAdmin,
  listOrdersAdmin,
  updateOrderStatusAdmin,
  listAuditLogs,
};
