const express = require('express');
const { z } = require('zod');
const couponController = require('../controllers/couponController');
const { optionalAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const validateCouponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required'),
  subtotal: z.coerce.number().min(0).default(0),
});

router.post('/validate', optionalAuth, validateBody(validateCouponSchema), couponController.validateCoupon);

module.exports = router;
