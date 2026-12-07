const logger = require('../config/logger');
const env = require('../config/env');

class AppError extends Error {
  constructor(message, statusCode = 400, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON payload';
  } else if (err.code === 'P2002') {
    statusCode = 409;
    message = `Duplicate value violates unique constraint (${err.meta?.target || 'field'})`;
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested record not found';
  }

  logger.error('Request error', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    message: err.message,
  });

  const payload = {
    success: false,
    message,
  };

  if (err.details) {
    payload.details = err.details;
  }

  if (env.nodeEnv !== 'strict') {
    payload.debug = {
      errorName: err.name,
      code: err.code || null,
      meta: err.meta || null,
      stack: err.stack,
    };
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
