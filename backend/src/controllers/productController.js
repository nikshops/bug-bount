const productService = require('../services/productService');
const cacheService = require('../services/cacheService');
const { withCache } = require('../middleware/cache');
const env = require('../config/env');
const { sendSuccess } = require('../utils/response');

async function listProducts(req, res, next) {
  try {
    const sortedKeys = Object.keys(req.query).sort();
    const signature = sortedKeys.map((k) => `${k}=${req.query[k]}`).join('&') || 'default';
    const data = await withCache(
      res,
      cacheService.KEYS.productList(signature),
      env.cacheTtl.products,
      () => productService.listProducts(req.query)
    );
    return sendSuccess(res, data.items, 'Products retrieved', 200, {
      pagination: data.pagination,
    });
  } catch (err) {
    return next(err);
  }
}

async function getFeatured(req, res, next) {
  try {
    const items = await withCache(
      res,
      cacheService.KEYS.featuredProducts(),
      env.cacheTtl.featured,
      () => productService.getFeaturedProducts()
    );
    return sendSuccess(res, items, 'Featured products retrieved');
  } catch (err) {
    return next(err);
  }
}

async function getTrending(req, res, next) {
  try {
    const items = await withCache(
      res,
      cacheService.KEYS.trendingProducts(),
      env.cacheTtl.featured,
      () => productService.getTrendingProducts()
    );
    return sendSuccess(res, items, 'Trending products retrieved');
  } catch (err) {
    return next(err);
  }
}

async function searchProducts(req, res, next) {
  try {
    const cacheKey = cacheService.KEYS.productSearch(req.query.q);
    const data = await withCache(
      res,
      cacheKey,
      env.cacheTtl.products,
      () => productService.searchProductsRaw(req.query)
    );
    return sendSuccess(res, data, 'Search completed');
  } catch (err) {
    return next(err);
  }
}

async function getProductDetail(req, res, next) {
  try {
    const idOrSlug = req.params.id;
    const product = await withCache(
      res,
      cacheService.KEYS.productDetail(idOrSlug),
      env.cacheTtl.productDetail,
      () => productService.getProductByIdOrSlug(idOrSlug),
      { publicMaxAge: env.cacheTtl.productDetail }
    );
    return sendSuccess(res, product, 'Product details retrieved');
  } catch (err) {
    return next(err);
  }
}

async function getAvailability(req, res, next) {
  try {
    const productId = req.params.id;
    const availability = await withCache(
      res,
      cacheService.KEYS.inventoryAvailability(productId),
      env.cacheTtl.inventory,
      () => productService.getProductAvailability(productId)
    );
    return sendSuccess(res, availability, 'Inventory availability retrieved');
  } catch (err) {
    return next(err);
  }
}

async function getPublicStats(req, res, next) {
  try {
    const stats = await withCache(
      res,
      cacheService.KEYS.publicStats(),
      env.cacheTtl.stats,
      () => productService.getPublicStats()
    );
    return sendSuccess(res, stats, 'Store statistics retrieved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProducts,
  getFeatured,
  getTrending,
  searchProducts,
  getProductDetail,
  getAvailability,
  getPublicStats,
};
