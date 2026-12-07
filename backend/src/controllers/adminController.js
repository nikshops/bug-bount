const adminService = require('../services/adminService');
const categoryService = require('../services/categoryService');
const inventoryService = require('../services/inventoryService');
const couponService = require('../services/couponService');
const reviewService = require('../services/reviewService');
const cacheService = require('../services/cacheService');
const { sendSuccess } = require('../utils/response');

async function getDashboard(req, res, next) {
  try {
    const data = await adminService.getDashboardStats();
    return sendSuccess(res, data, 'Admin dashboard loaded');
  } catch (err) {
    return next(err);
  }
}

async function getSalesReport(req, res, next) {
  try {
    const report = await adminService.getSalesReport();
    return sendSuccess(res, report, 'Sales report generated');
  } catch (err) {
    return next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await adminService.listUsersAdmin(req.query);
    return sendSuccess(res, users, 'Users retrieved');
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const user = await adminService.updateUserAdmin(req.params.id, req.body, req);
    return sendSuccess(res, user, 'User updated');
  } catch (err) {
    return next(err);
  }
}

async function listProducts(req, res, next) {
  try {
    const products = await adminService.listProductsAdmin(req.query);
    return sendSuccess(res, products, 'Admin products retrieved');
  } catch (err) {
    return next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const product = await adminService.createProductAdmin(req.body, req);
    return sendSuccess(res, product, 'Product created', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const product = await adminService.updateProductAdmin(req.params.id, req.body, req);
    return sendSuccess(res, product, 'Product updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const result = await adminService.deleteProductAdmin(req.params.id, req);
    return sendSuccess(res, result, 'Product removed');
  } catch (err) {
    return next(err);
  }
}

async function listCategories(req, res, next) {
  try {
    const categories = await categoryService.listCategories(true);
    return sendSuccess(res, categories, 'All categories retrieved');
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const category = await categoryService.createCategory(req.body, req);
    return sendSuccess(res, category, 'Category created', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const category = await categoryService.updateCategory(req.params.id, req.body, req);
    return sendSuccess(res, category, 'Category updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const result = await categoryService.deleteCategory(req.params.id, req);
    return sendSuccess(res, result, 'Category deleted');
  } catch (err) {
    return next(err);
  }
}

async function listInventory(req, res, next) {
  try {
    const rows = await inventoryService.listInventory(req.query);
    return sendSuccess(res, rows, 'Inventory records retrieved');
  } catch (err) {
    return next(err);
  }
}

async function updateInventory(req, res, next) {
  try {
    const updated = await inventoryService.updateInventoryStock(req.params.id, req.body, req);
    return sendSuccess(res, updated, 'Inventory updated');
  } catch (err) {
    return next(err);
  }
}

async function listInventoryHistory(req, res, next) {
  try {
    const history = await inventoryService.listInventoryTransactions(
      req.query.limit,
      req.query.productId
    );
    return sendSuccess(res, history, 'Inventory transaction history retrieved');
  } catch (err) {
    return next(err);
  }
}

async function listOrders(req, res, next) {
  try {
    const orders = await adminService.listOrdersAdmin(req.query);
    return sendSuccess(res, orders, 'All orders retrieved');
  } catch (err) {
    return next(err);
  }
}

async function updateOrder(req, res, next) {
  try {
    const order = await adminService.updateOrderStatusAdmin(req.params.id, req.body, req);
    return sendSuccess(res, order, 'Order status updated');
  } catch (err) {
    return next(err);
  }
}

async function listCoupons(req, res, next) {
  try {
    const coupons = await couponService.listCoupons();
    return sendSuccess(res, coupons, 'Coupons retrieved');
  } catch (err) {
    return next(err);
  }
}

async function createCoupon(req, res, next) {
  try {
    const coupon = await couponService.createCoupon(req.body, req);
    return sendSuccess(res, coupon, 'Coupon created', 201);
  } catch (err) {
    return next(err);
  }
}

async function updateCoupon(req, res, next) {
  try {
    const coupon = await couponService.updateCoupon(req.params.id, req.body, req);
    return sendSuccess(res, coupon, 'Coupon updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteCoupon(req, res, next) {
  try {
    const result = await couponService.deleteCoupon(req.params.id, req);
    return sendSuccess(res, result, 'Coupon deleted');
  } catch (err) {
    return next(err);
  }
}

async function listReviews(req, res, next) {
  try {
    const reviews = await reviewService.listAllReviewsAdmin();
    return sendSuccess(res, reviews, 'Reviews retrieved');
  } catch (err) {
    return next(err);
  }
}

async function moderateReview(req, res, next) {
  try {
    const review = await reviewService.toggleReviewApproval(req.params.id, req.body.isApproved, req);
    return sendSuccess(res, review, 'Review status updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteReview(req, res, next) {
  try {
    const result = await reviewService.deleteReviewAdmin(req.params.id, req);
    return sendSuccess(res, result, 'Review deleted');
  } catch (err) {
    return next(err);
  }
}

async function listAuditLogs(req, res, next) {
  try {
    const logs = await adminService.listAuditLogs(req.query.limit);
    return sendSuccess(res, logs, 'Audit logs retrieved');
  } catch (err) {
    return next(err);
  }
}

async function clearCache(req, res, next) {
  try {
    await cacheService.flushCache();
    return sendSuccess(res, { mode: cacheService.cacheManager.getMode() }, 'Cache cleared');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  getSalesReport,
  listUsers,
  updateUser,
  listProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listInventory,
  updateInventory,
  listInventoryHistory,
  listOrders,
  updateOrder,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  listReviews,
  moderateReview,
  deleteReview,
  listAuditLogs,
  clearCache,
};
