const express = require('express');
const { z } = require('zod');
const cartController = require('../controllers/cartController');
const { optionalAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const addItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.coerce.number().int().positive().nullable().optional(),
  quantity: z.coerce.number().int().min(1).default(1),
});

const applyCouponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required'),
});

router.use(optionalAuth);

router.get('/', cartController.getCart);
router.post('/items', validateBody(addItemSchema), cartController.addItem);
router.patch('/items/:id', cartController.updateItem);
router.delete('/items/:id', cartController.removeItem);
router.post('/coupon', validateBody(applyCouponSchema), cartController.applyCoupon);
router.delete('/coupon', cartController.removeCoupon);
router.delete('/', cartController.clearCart);

module.exports = router;
