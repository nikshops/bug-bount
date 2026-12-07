const couponService = require('../services/couponService');
const { sendSuccess } = require('../utils/response');

async function validateCoupon(req, res, next) {
  try {
    const { code, subtotal = 0 } = req.body;
    const result = await couponService.validateCouponForSubtotal(
      code,
      Number(subtotal),
      req.user?.id || null
    );
    return sendSuccess(res, result, 'Coupon is valid');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  validateCoupon,
};
