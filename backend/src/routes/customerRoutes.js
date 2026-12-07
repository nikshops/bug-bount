const express = require('express');
const { z } = require('zod');
const customerController = require('../controllers/customerController');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const createAddressSchema = z.object({
  label: z.string().min(1).max(40).optional(),
  recipient: z.string().min(2, 'Recipient name is required').max(100),
  phone: z.string().max(30).optional().nullable(),
  streetLine1: z.string().min(3, 'Street address is required').max(160),
  streetLine2: z.string().max(160).optional().nullable(),
  city: z.string().min(2, 'City is required').max(80),
  state: z.string().min(2, 'State/Province is required').max(80),
  postalCode: z.string().min(3, 'Postal code is required').max(20),
  country: z.string().min(2).max(80).optional(),
  isDefault: z.boolean().optional(),
});

router.use(requireAuth);

router.get('/profile', customerController.getProfile);
router.patch('/profile', customerController.updateProfile);
router.get('/addresses', customerController.listAddresses);
router.post('/addresses', validateBody(createAddressSchema), customerController.createAddress);
router.patch('/addresses/:id', customerController.updateAddress);
router.delete('/addresses/:id', customerController.deleteAddress);
router.get('/reviews', customerController.listMyReviews);

module.exports = router;
