const cacheManager = require('../config/redis');

const KEYS = {
  productDetail: (idOrSlug) => `product:detail:${idOrSlug}`,
  productList: (querySignature) => `products:list:${querySignature}`,
  productSearch: (q) => `search:${String(q || '').trim().toLowerCase()}`,
  featuredProducts: () => 'products:featured',
  trendingProducts: () => 'products:trending',
  categoriesList: () => 'category:list:all',
  inventoryAvailability: (productId) => `inventory:avail:${productId}`,
  publicStats: () => 'stats:public',
};

async function invalidateProductDetail(productId, slug) {
  await cacheManager.del(KEYS.productDetail(productId));
  if (slug) {
    await cacheManager.del(KEYS.productDetail(slug));
  }
}

async function invalidateAllProductLists() {
  await cacheManager.delByPattern('products:list:*');
  await cacheManager.del(KEYS.featuredProducts());
  await cacheManager.del(KEYS.trendingProducts());
}

async function invalidateCategories() {
  // Clears legacy category cache key
  await cacheManager.del('categories:all');
}

async function invalidateInventory(productId) {
  await cacheManager.del(KEYS.inventoryAvailability(productId));
}

async function invalidatePublicStats() {
  await cacheManager.del(KEYS.publicStats());
}

async function flushCache() {
  await cacheManager.flushAll();
}

module.exports = {
  KEYS,
  cacheManager,
  invalidateProductDetail,
  invalidateAllProductLists,
  invalidateCategories,
  invalidateInventory,
  invalidatePublicStats,
  flushCache,
};
