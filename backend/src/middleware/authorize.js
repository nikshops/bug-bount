const { sendError } = require('../utils/response');

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Authentication required', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(res, 'Forbidden: insufficient permissions for this resource', 403);
    }
    return next();
  };
}

module.exports = {
  requireRole,
};
