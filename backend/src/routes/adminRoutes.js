const express = require('express');
const { z } = require('zod');
const adminController = require('../controllers/adminController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const createProductSchema = z.object({
  sku: z.string().min(2, 'SKU is required').max(40),
  name: z.string().min(2, 'Product name is required').max(150),
  description: z.string().min(5, 'Description is required'),
  shortDesc: z.string().max(240).optional(),
  brand: z.string().max(80).optional(),
  categoryId: z.coerce.number().int().positive(),
  price: z.coerce.number().positive(),
  discountPercent: z.coerce.number().min(0).max(95).optional(),
  imageUrl: z.string().optional(),
  status: z.enum(['ACTIVE', 'DRAFT', 'OUT_OF_STOCK', 'DISCONTINUED']).optional(),
  isActive: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isTrending: z.boolean().optional(),
  initialStock: z.coerce.number().int().min(0).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  warehouseLocation: z.string().optional(),
  tags: z.string().optional(),
});

const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name is required').max(80),
  slug: z.string().max(80).optional(),
  description: z.string().max(500).optional(),
  imageUrl: z.string().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.coerce.number().int().optional(),
});

const createCouponSchema = z.object({
  code: z.string().min(2).max(40),
  description: z.string().min(2).max(240),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.coerce.number().positive(),
  minOrderAmount: z.coerce.number().min(0).optional(),
  maxDiscountCap: z.coerce.number().positive().nullable().optional(),
  maxUses: z.coerce.number().int().positive().nullable().optional(),
  maxUsesPerUser: z.coerce.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().optional(),
  expiresAt: z.string().nullable().optional(),
});

router.use(requireAuth);

// Sales analytics endpoint
router.get('/reports/sales', adminController.getSalesReport);

// Strictly protected admin management endpoints
router.use(requireRole('ADMIN'));

router.get('/dashboard', adminController.getDashboard);

router.get('/users', adminController.listUsers);
router.patch('/users/:id', adminController.updateUser);

router.get('/products', adminController.listProducts);
router.post('/products', validateBody(createProductSchema), adminController.createProduct);
router.patch('/products/:id', adminController.updateProduct);
router.delete('/products/:id', adminController.deleteProduct);

router.get('/categories', adminController.listCategories);
router.post('/categories', validateBody(createCategorySchema), adminController.createCategory);
router.patch('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.deleteCategory);

router.get('/inventory', adminController.listInventory);
router.get('/inventory/transactions', adminController.listInventoryHistory);
router.patch('/inventory/:id', adminController.updateInventory);

router.get('/orders', adminController.listOrders);
router.patch('/orders/:id', adminController.updateOrder);

router.get('/coupons', adminController.listCoupons);
router.post('/coupons', validateBody(createCouponSchema), adminController.createCoupon);
router.patch('/coupons/:id', adminController.updateCoupon);
router.delete('/coupons/:id', adminController.deleteCoupon);

router.get('/reviews', adminController.listReviews);
router.patch('/reviews/:id', adminController.moderateReview);
router.delete('/reviews/:id', adminController.deleteReview);

router.get('/audit-logs', adminController.listAuditLogs);
router.post('/cache/flush', adminController.clearCache);

module.exports = router;
