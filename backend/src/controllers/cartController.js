const { v4: uuidv4 } = require('uuid');
const cartService = require('../services/cartService');
const { sendSuccess } = require('../utils/response');

function resolveCartIdentity(req, res) {
  if (req.user) {
    return { userId: req.user.id, sessionKey: null };
  }
  let sessionKey = req.headers['x-cart-session'] || req.cookies?.novacart_cart_sid;
  if (!sessionKey) {
    sessionKey = `guest-${uuidv4()}`;
    res.cookie('novacart_cart_sid', sessionKey, {
      httpOnly: false,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }
  res.setHeader('X-Cart-Session', sessionKey);
  return { userId: null, sessionKey };
}

async function getCart(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const shippingMethod = req.query.shippingMethod || 'STANDARD';
    const cart = await cartService.getCart(identity, shippingMethod);
    return sendSuccess(res, cart, 'Cart retrieved');
  } catch (err) {
    return next(err);
  }
}

async function addItem(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const cart = await cartService.addCartItem(identity, req.body);
    return sendSuccess(res, cart, 'Item added to cart', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const cart = await cartService.updateCartItem(identity, req.params.id, req.body);
    return sendSuccess(res, cart, 'Cart item updated');
  } catch (err) {
    return next(err);
  }
}

async function removeItem(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const cart = await cartService.removeCartItem(identity, req.params.id);
    return sendSuccess(res, cart, 'Item removed from cart');
  } catch (err) {
    return next(err);
  }
}

async function applyCoupon(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const cart = await cartService.applyCoupon(identity, req.body.code);
    return sendSuccess(res, cart, 'Coupon applied to cart');
  } catch (err) {
    return next(err);
  }
}

async function removeCoupon(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const cart = await cartService.removeCoupon(identity);
    return sendSuccess(res, cart, 'Coupon removed from cart');
  } catch (err) {
    return next(err);
  }
}

async function clearCart(req, res, next) {
  try {
    const identity = resolveCartIdentity(req, res);
    const cart = await cartService.clearCart(identity);
    return sendSuccess(res, cart, 'Cart cleared');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCart,
  addItem,
  updateItem,
  removeItem,
  applyCoupon,
  removeCoupon,
  clearCart,
};
