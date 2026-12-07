function sendSuccess(res, data = null, message = 'Success', statusCode = 200, meta = undefined) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

function sendError(res, message = 'Request failed', statusCode = 400, errors = undefined, details = undefined) {
  const payload = {
    success: false,
    message,
  };
  if (errors !== undefined) {
    payload.errors = errors;
  }
  if (details !== undefined) {
    payload.details = details;
  }
  return res.status(statusCode).json(payload);
}

module.exports = {
  sendSuccess,
  sendError,
};
