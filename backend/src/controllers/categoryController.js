const categoryService = require('../services/categoryService');
const cacheService = require('../services/cacheService');
const { withCache } = require('../middleware/cache');
const env = require('../config/env');
const { sendSuccess } = require('../utils/response');

async function listCategories(req, res, next) {
  try {
    const categories = await withCache(
      res,
      cacheService.KEYS.categoriesList(),
      env.cacheTtl.categories,
      () => categoryService.listCategories(false)
    );
    return sendSuccess(res, categories, 'Categories retrieved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
};
