const { prisma } = require('../config/database');
const { verifyAccessToken } = require('../utils/tokens');
const { sendError } = require('../utils/response');

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.novacart_session) {
    return req.cookies.novacart_session;
  }
  return null;
}

async function resolveUserFromToken(token, checkSessionStore = false) {
  const decoded = verifyAccessToken(token);
  if (!decoded || !decoded.sub) {
    return null;
  }

  if (checkSessionStore && decoded.jti) {
    const session = await prisma.session.findUnique({
      where: { tokenId: decoded.jti },
    });
    if (!session || session.isRevoked || session.expiresAt < new Date()) {
      return null;
    }
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(decoded.sub) },
    include: { role: true },
  });

  if (!user || !user.isActive) {
    return null;
  }

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role.name,
    roleId: user.roleId,
    tokenId: decoded.jti || null,
  };
}

async function requireAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return sendError(res, 'Authentication required', 401);
    }
    const user = await resolveUserFromToken(token, false);
    if (!user) {
      return sendError(res, 'Invalid or expired authentication token', 401);
    }
    req.user = user;
    req.authToken = token;
    return next();
  } catch (err) {
    return sendError(res, 'Invalid or expired authentication token', 401);
  }
}

async function requireActiveSession(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return sendError(res, 'Authentication required', 401);
    }
    const user = await resolveUserFromToken(token, true);
    if (!user) {
      return sendError(res, 'Session expired or logged out', 401);
    }
    req.user = user;
    req.authToken = token;
    return next();
  } catch (err) {
    return sendError(res, 'Session expired or invalid', 401);
  }
}

async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const user = await resolveUserFromToken(token, false);
      if (user) {
        req.user = user;
        req.authToken = token;
      }
    }
  } catch (_) {
    // Guest access proceeds cleanly
  }
  return next();
}

module.exports = {
  extractToken,
  requireAuth,
  requireActiveSession,
  optionalAuth,
};
