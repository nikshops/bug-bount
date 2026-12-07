const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { calculateCouponDiscount } = require('../utils/pricing');
const { recordAuditLog } = require('../middleware/auditLogger');

async function validateCouponForSubtotal(code, subtotal, userId = null) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!normalized) {
    throw new AppError('Coupon code is required', 400);
  }

  const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
  if (!coupon || !coupon.isActive) {
    throw new AppError('Coupon code is invalid or inactive', 404);
  }

  const now = new Date();
  if (coupon.startsAt && coupon.startsAt > now) {
    throw new AppError('This coupon is not active yet', 400);
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    throw new AppError('This coupon has expired', 400);
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    throw new AppError('This coupon has reached its maximum redemption limit', 400);
  }
  if (subtotal < coupon.minOrderAmount) {
    throw new AppError(
      `Minimum order amount of $${coupon.minOrderAmount.toFixed(2)} is required for coupon ${coupon.code}`,
      400
    );
  }

  if (userId && coupon.maxUsesPerUser) {
    const userUses = await prisma.couponUsage.count({
      where: { couponId: coupon.id, userId },
    });
    if (userUses >= coupon.maxUsesPerUser) {
      throw new AppError('You have already reached the usage limit for this coupon', 400);
    }
  }

  const discountAmount = calculateCouponDiscount(coupon, subtotal);

  return {
    valid: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount,
      maxDiscountCap: coupon.maxDiscountCap,
      expiresAt: coupon.expiresAt,
    },
    discountAmount,
  };
}

async function listCoupons() {
  return prisma.coupon.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { usages: true } },
    },
  });
}

async function createCoupon(data, req) {
  const coupon = await prisma.coupon.create({
    data: {
      code: data.code.trim().toUpperCase(),
      description: data.description.trim(),
      discountType: data.discountType,
      discountValue: Number(data.discountValue),
      minOrderAmount: Number(data.minOrderAmount || 0),
      maxDiscountCap: data.maxDiscountCap ? Number(data.maxDiscountCap) : null,
      maxUses: data.maxUses ? Number(data.maxUses) : null,
      maxUsesPerUser: Number(data.maxUsesPerUser || 1),
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
      startsAt: data.startsAt ? new Date(data.startsAt) : new Date(),
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    },
  });

  await recordAuditLog({
    action: 'COUPON_CREATED',
    entityType: 'Coupon',
    entityId: coupon.id,
    details: { code: coupon.code },
    req,
  });

  return coupon;
}

async function updateCoupon(id, data, req) {
  const existing = await prisma.coupon.findUnique({ where: { id: Number(id) } });
  if (!existing) throw new AppError('Coupon not found', 404);

  const updated = await prisma.coupon.update({
    where: { id: Number(id) },
    data: {
      description: data.description !== undefined ? data.description : existing.description,
      discountType: data.discountType !== undefined ? data.discountType : existing.discountType,
      discountValue: data.discountValue !== undefined ? Number(data.discountValue) : existing.discountValue,
      minOrderAmount: data.minOrderAmount !== undefined ? Number(data.minOrderAmount) : existing.minOrderAmount,
      maxDiscountCap: data.maxDiscountCap !== undefined ? (data.maxDiscountCap ? Number(data.maxDiscountCap) : null) : existing.maxDiscountCap,
      maxUses: data.maxUses !== undefined ? (data.maxUses ? Number(data.maxUses) : null) : existing.maxUses,
      maxUsesPerUser: data.maxUsesPerUser !== undefined ? Number(data.maxUsesPerUser) : existing.maxUsesPerUser,
      isActive: data.isActive !== undefined ? Boolean(data.isActive) : existing.isActive,
      expiresAt: data.expiresAt !== undefined ? (data.expiresAt ? new Date(data.expiresAt) : null) : existing.expiresAt,
    },
  });

  await recordAuditLog({
    action: 'COUPON_UPDATED',
    entityType: 'Coupon',
    entityId: updated.id,
    details: data,
    req,
  });

  return updated;
}

async function deleteCoupon(id, req) {
  const existing = await prisma.coupon.findUnique({ where: { id: Number(id) } });
  if (!existing) throw new AppError('Coupon not found', 404);

  await prisma.coupon.delete({ where: { id: Number(id) } });

  await recordAuditLog({
    action: 'COUPON_DELETED',
    entityType: 'Coupon',
    entityId: id,
    details: { code: existing.code },
    req,
  });

  return { deletedId: Number(id) };
}

module.exports = {
  validateCouponForSubtotal,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
};
