const { prisma } = require('../config/database');
const logger = require('../config/logger');

async function recordAuditLog({
  userId = null,
  actorRole = null,
  action,
  entityType,
  entityId = null,
  details = null,
  req = null,
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: userId || (req?.user?.id ?? null),
        actorRole: actorRole || (req?.user?.role ?? 'GUEST'),
        action,
        entityType,
        entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
        details: details ? (typeof details === 'string' ? details : JSON.stringify(details)) : null,
        ipAddress: req ? req.ip || req.socket?.remoteAddress || null : null,
        userAgent: req ? req.headers['user-agent'] || null : null,
      },
    });
  } catch (err) {
    logger.warn('Failed to write audit log entry', { action, error: err.message });
  }
}

module.exports = {
  recordAuditLog,
};
