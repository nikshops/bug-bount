const express = require('express');
const { z } = require('zod');
const wishlistController = require('../controllers/wishlistController');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');

const router = express.Router();

const addWishlistSchema = z.object({
  productId: z.coerce.number().int().positive(),
});

router.use(requireAuth);

router.get('/', wishlistController.getWishlist);
router.post('/items', validateBody(addWishlistSchema), wishlistController.addItem);
router.delete('/items/:id', wishlistController.removeItem);

module.exports = router;
