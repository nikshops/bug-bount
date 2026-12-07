const express = require('express');
const { z } = require('zod');
const productController = require('../controllers/productController');
const reviewController = require('../controllers/reviewController');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().min(2, 'Review title is required').max(120),
  comment: z.string().min(3, 'Review comment is required').max(2000),
});

router.get('/', productController.listProducts);
router.get('/featured', productController.getFeatured);
router.get('/trending', productController.getTrending);
router.get('/search', productController.searchProducts);
router.get('/stats', productController.getPublicStats);
router.get('/:id/availability', productController.getAvailability);
router.get('/:id/reviews', reviewController.listProductReviews);
router.post('/:id/reviews', requireAuth, validateBody(createReviewSchema), reviewController.createReview);
router.get('/:id', productController.getProductDetail);

module.exports = router;
