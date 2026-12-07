const express = require('express');
const cacheManager = require('../config/redis');
const { prisma } = require('../config/database');
const { sendSuccess } = require('../utils/response');

const authRoutes = require('./authRoutes');
const productRoutes = require('./productRoutes');
const categoryRoutes = require('./categoryRoutes');
const cartRoutes = require('./cartRoutes');
const wishlistRoutes = require('./wishlistRoutes');
const orderRoutes = require('./orderRoutes');
const customerRoutes = require('./customerRoutes');
const couponRoutes = require('./couponRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/health', async (req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return sendSuccess(res, {
      status: 'healthy',
      service: 'NovaCart API',
      version: '1.4.2',
      database: 'sqlite (connected)',
      cacheStore: cacheManager.getMode(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return next(err);
  }
});

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/cart', cartRoutes);
router.use('/wishlist', wishlistRoutes);
router.use('/orders', orderRoutes);
router.use('/customer', customerRoutes);
router.use('/coupons', couponRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
