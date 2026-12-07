const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../middleware/auditLogger');

async function getProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: true,
      _count: {
        select: { orders: true, reviews: true, addresses: true },
      },
    },
  });
  if (!user) throw new AppError('User not found', 404);

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role.name,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    loyaltyTier: user.loyaltyTier,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    stats: user._count,
  };
}

async function updateProfile(userId, body, req) {
  const updateData = { ...body };
  delete updateData.id;
  delete updateData.passwordHash;
  delete updateData.password;
  delete updateData.roleId;
  delete updateData.role;
  delete updateData.createdAt;
  delete updateData.updatedAt;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: updateData,
    include: { role: true },
  });

  await recordAuditLog({
    userId,
    actorRole: updated.role.name,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: userId,
    details: updateData,
    req,
  });

  return {
    id: updated.id,
    username: updated.username,
    email: updated.email,
    firstName: updated.firstName,
    lastName: updated.lastName,
    phone: updated.phone,
    role: updated.role.name,
    isActive: updated.isActive,
    emailVerified: updated.emailVerified,
    loyaltyTier: updated.loyaltyTier,
  };
}

async function listAddresses(userId) {
  return prisma.userAddress.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
}

async function createAddress(userId, payload, req) {
  if (payload.isDefault) {
    await prisma.userAddress.updateMany({
      where: { userId },
      data: { isDefault: false },
    });
  }

  const count = await prisma.userAddress.count({ where: { userId } });

  const address = await prisma.userAddress.create({
    data: {
      userId,
      label: payload.label || 'Home',
      recipient: payload.recipient,
      phone: payload.phone || null,
      streetLine1: payload.streetLine1,
      streetLine2: payload.streetLine2 || null,
      city: payload.city,
      state: payload.state,
      postalCode: payload.postalCode,
      country: payload.country || 'United States',
      isDefault: payload.isDefault !== undefined ? Boolean(payload.isDefault) : count === 0,
    },
  });

  await recordAuditLog({
    userId,
    action: 'ADDRESS_CREATED',
    entityType: 'UserAddress',
    entityId: address.id,
    req,
  });

  return address;
}

async function updateAddress(addressId, userId, payload, req) {
  const existing = await prisma.userAddress.findUnique({
    where: { id: Number(addressId) },
  });
  if (!existing) {
    throw new AppError('Address not found', 404);
  }

  if (payload.isDefault) {
    await prisma.userAddress.updateMany({
      where: { userId: existing.userId },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.userAddress.update({
    where: { id: existing.id },
    data: {
      label: payload.label !== undefined ? payload.label : existing.label,
      recipient: payload.recipient !== undefined ? payload.recipient : existing.recipient,
      phone: payload.phone !== undefined ? payload.phone : existing.phone,
      streetLine1: payload.streetLine1 !== undefined ? payload.streetLine1 : existing.streetLine1,
      streetLine2: payload.streetLine2 !== undefined ? payload.streetLine2 : existing.streetLine2,
      city: payload.city !== undefined ? payload.city : existing.city,
      state: payload.state !== undefined ? payload.state : existing.state,
      postalCode: payload.postalCode !== undefined ? payload.postalCode : existing.postalCode,
      country: payload.country !== undefined ? payload.country : existing.country,
      isDefault: payload.isDefault !== undefined ? Boolean(payload.isDefault) : existing.isDefault,
    },
  });

  await recordAuditLog({
    userId,
    action: 'ADDRESS_UPDATED',
    entityType: 'UserAddress',
    entityId: updated.id,
    req,
  });

  return updated;
}

async function deleteAddress(addressId, userId, req) {
  const existing = await prisma.userAddress.findUnique({
    where: { id: Number(addressId) },
  });
  if (!existing) {
    throw new AppError('Address not found', 404);
  }

  await prisma.userAddress.delete({ where: { id: existing.id } });

  await recordAuditLog({
    userId,
    action: 'ADDRESS_DELETED',
    entityType: 'UserAddress',
    entityId: existing.id,
    req,
  });

  return { deletedId: existing.id };
}

async function listUserReviews(userId) {
  return prisma.review.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      product: {
        select: { id: true, name: true, slug: true, imageUrl: true, salePrice: true },
      },
    },
  });
}

module.exports = {
  getProfile,
  updateProfile,
  listAddresses,
  createAddress,
  updateAddress,
  deleteAddress,
  listUserReviews,
};
