const bcrypt = require('bcryptjs');
const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../middleware/auditLogger');
const {
  signAccessToken,
  generateTokenId,
  generateResetCode,
  generateActivationCode,
  computeExpiryDate,
} = require('../utils/tokens');

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

function sanitizeUserResponse(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role?.name || 'CUSTOMER',
    roleId: user.roleId,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    loyaltyTier: user.loyaltyTier,
    failedLoginAttempts: user.failedLoginAttempts,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  };
}

async function registerUser(payload, req) {
  const { username, email, password, firstName, lastName, phone, role } = payload;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ email: email.toLowerCase() }, { username: username.trim() }],
    },
  });

  if (existing) {
    throw new AppError(
      existing.email === email.toLowerCase()
        ? 'An account with this email already exists'
        : 'This username is already taken',
      409
    );
  }

  const targetRoleName = role ? String(role).toUpperCase() : 'CUSTOMER';
  let roleRecord = await prisma.role.findUnique({ where: { name: targetRoleName } });
  if (!roleRecord) {
    roleRecord = await prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const activationToken = generateActivationCode();

  const user = await prisma.user.create({
    data: {
      username: username.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone ? phone.trim() : null,
      roleId: roleRecord.id,
      isActive: true,
      emailVerified: false,
      activationToken,
    },
    include: { role: true },
  });

  // Create default empty cart and wishlist
  await Promise.all([
    prisma.cart.create({ data: { userId: user.id } }),
    prisma.wishlist.create({ data: { userId: user.id } }),
  ]);

  await recordAuditLog({
    userId: user.id,
    actorRole: user.role.name,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user.id,
    details: { username: user.username, email: user.email, role: user.role.name },
    req,
  });

  return {
    user: sanitizeUserResponse(user),
    activationSimulation: {
      message: 'Account created. Use the simulated activation link to verify your email.',
      activationToken,
      activationPath: `/activate-account?token=${activationToken}`,
    },
  };
}

async function activateAccount(token, req) {
  if (!token) {
    throw new AppError('Activation token is required', 400);
  }
  const user = await prisma.user.findFirst({
    where: { activationToken: token },
    include: { role: true },
  });
  if (!user) {
    throw new AppError('Invalid or already used activation token', 400);
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { emailVerified: true, activationToken: null },
    include: { role: true },
  });

  await recordAuditLog({
    userId: updated.id,
    actorRole: updated.role.name,
    action: 'ACCOUNT_ACTIVATED',
    entityType: 'User',
    entityId: updated.id,
    req,
  });

  return sanitizeUserResponse(updated);
}

async function loginUser({ identifier, email, password, rememberMe = false, cartSessionKey }, req) {
  const loginKey = (identifier || email || '').trim();
  if (!loginKey || !password) {
    throw new AppError('Email/username and password are required', 400);
  }

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: loginKey.toLowerCase() }, { username: loginKey }],
    },
    include: { role: true },
  });

  if (!user) {
    throw new AppError('No account found with this email or username', 401);
  }

  if (!user.isActive) {
    throw new AppError('This account has been deactivated. Contact support.', 403);
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const minsLeft = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    throw new AppError(
      `Account temporarily locked due to multiple failed login attempts. Try again in ${minsLeft} minute(s).`,
      423
    );
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    const attempts = user.failedLoginAttempts + 1;
    const lockedUntil =
      attempts >= MAX_FAILED_ATTEMPTS
        ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
        : null;

    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil,
      },
    });

    await recordAuditLog({
      userId: user.id,
      actorRole: user.role.name,
      action: 'LOGIN_FAILED',
      entityType: 'User',
      entityId: user.id,
      details: { failedAttempts: attempts, locked: Boolean(lockedUntil) },
      req,
    });

    throw new AppError(
      lockedUntil
        ? `Incorrect password. Account locked for ${LOCKOUT_MINUTES} minutes.`
        : `Incorrect password. ${MAX_FAILED_ATTEMPTS - attempts} attempt(s) remaining.`,
      401
    );
  }

  const tokenId = generateTokenId();
  const expiresAt = computeExpiryDate(rememberMe);
  const token = signAccessToken(user, tokenId, rememberMe);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    }),
    prisma.session.create({
      data: {
        tokenId,
        userId: user.id,
        ipAddress: req.ip || req.socket?.remoteAddress || null,
        userAgent: req.headers['user-agent'] || null,
        rememberMe: Boolean(rememberMe),
        expiresAt,
      },
    }),
  ]);

  // Merge guest cart into authenticated user's cart if present
  if (cartSessionKey) {
    await mergeGuestCart(cartSessionKey, user.id);
  }

  await recordAuditLog({
    userId: user.id,
    actorRole: user.role.name,
    action: 'LOGIN_SUCCESS',
    entityType: 'Session',
    entityId: tokenId,
    details: { rememberMe: Boolean(rememberMe) },
    req,
  });

  return {
    token,
    expiresAt,
    rememberMe: Boolean(rememberMe),
    user: sanitizeUserResponse({ ...user, failedLoginAttempts: 0, lastLoginAt: new Date() }),
  };
}

async function mergeGuestCart(sessionKey, userId) {
  const guestCart = await prisma.cart.findUnique({
    where: { sessionKey },
    include: { items: true },
  });
  if (!guestCart || guestCart.items.length === 0) return;

  let userCart = await prisma.cart.findUnique({ where: { userId } });
  if (!userCart) {
    userCart = await prisma.cart.create({ data: { userId } });
  }

  for (const item of guestCart.items) {
    const existing = await prisma.cartItem.findFirst({
      where: {
        cartId: userCart.id,
        productId: item.productId,
        variantId: item.variantId,
      },
    });
    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + item.quantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: userCart.id,
          productId: item.productId,
          variantId: item.variantId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        },
      });
    }
  }

  await prisma.cart.delete({ where: { id: guestCart.id } });
}

async function logoutUser(user, req) {
  if (user?.tokenId) {
    await prisma.session.updateMany({
      where: { tokenId: user.tokenId },
      data: { isRevoked: true },
    });
  }

  await recordAuditLog({
    userId: user?.id,
    actorRole: user?.role,
    action: 'LOGOUT',
    entityType: 'Session',
    entityId: user?.tokenId || null,
    req,
  });
}

async function requestPasswordReset(email, req) {
  const user = await prisma.user.findUnique({
    where: { email: String(email || '').toLowerCase().trim() },
    include: { role: true },
  });

  if (!user) {
    return {
      message: 'If an account with that email exists, password reset instructions have been sent.',
    };
  }

  const token = generateResetCode();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.passwordReset.create({
    data: {
      userId: user.id,
      token,
      expiresAt,
      ipAddress: req.ip || req.socket?.remoteAddress || null,
    },
  });

  await recordAuditLog({
    userId: user.id,
    actorRole: user.role.name,
    action: 'PASSWORD_RESET_REQUESTED',
    entityType: 'PasswordReset',
    entityId: user.id,
    req,
  });

  return {
    message: 'If an account with that email exists, password reset instructions have been sent.',
    simulationMeta: {
      deliveryChannel: 'SIMULATED_EMAIL_LOG',
      resetToken: token,
      expiresAt,
    },
  };
}

async function resetPassword({ email, token, newPassword }, req) {
  const resetRecord = await prisma.passwordReset.findUnique({
    where: { token: String(token) },
    include: { user: { include: { role: true } } },
  });

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
    throw new AppError('Invalid or expired password reset token', 400);
  }

  if (email && resetRecord.user.email !== email.toLowerCase().trim()) {
    throw new AppError('Reset token does not match the provided email address', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetRecord.userId },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    }),
    prisma.passwordReset.update({
      where: { id: resetRecord.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await recordAuditLog({
    userId: resetRecord.userId,
    actorRole: resetRecord.user.role.name,
    action: 'PASSWORD_RESET_COMPLETED',
    entityType: 'User',
    entityId: resetRecord.userId,
    req,
  });

  return { message: 'Password has been reset successfully. You can now log in.' };
}

async function changePassword(userId, { currentPassword, newPassword }, req) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });
  if (!user) throw new AppError('User not found', 404);

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError('Current password is incorrect', 400);
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await recordAuditLog({
    userId,
    actorRole: user.role.name,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: userId,
    req,
  });

  return { message: 'Password updated successfully' };
}

async function getCurrentUserProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: true,
      sessions: {
        where: { isRevoked: false, expiresAt: { gt: new Date() } },
        select: { id: true, tokenId: true, ipAddress: true, userAgent: true, rememberMe: true, createdAt: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
  if (!user) throw new AppError('User not found', 404);
  return {
    ...sanitizeUserResponse(user),
    activeSessions: user.sessions,
  };
}

module.exports = {
  registerUser,
  activateAccount,
  loginUser,
  logoutUser,
  requestPasswordReset,
  resetPassword,
  changePassword,
  getCurrentUserProfile,
};
