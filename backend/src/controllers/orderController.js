const orderService = require('../services/orderService');
const { sendSuccess } = require('../utils/response');

async function createOrder(req, res, next) {
  try {
    const order = await orderService.createOrder(req.user.id, req.body, req);
    return sendSuccess(res, order, 'Order placed successfully', 201);
  } catch (err) {
    return next(err);
  }
}

async function listOrders(req, res, next) {
  try {
    const result = await orderService.listUserOrders(req.user.id, req.query);
    return sendSuccess(res, result.items, 'Orders retrieved', 200, {
      pagination: result.pagination,
    });
  } catch (err) {
    return next(err);
  }
}

async function getOrder(req, res, next) {
  try {
    const order = await orderService.getOrderById(req.params.id);
    return sendSuccess(res, order, 'Order details retrieved');
  } catch (err) {
    return next(err);
  }
}

async function cancelOrder(req, res, next) {
  try {
    const order = await orderService.cancelOrder(req.params.id, req.user, req);
    return sendSuccess(res, order, 'Order cancelled');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOrder,
  listOrders,
  getOrder,
  cancelOrder,
};
