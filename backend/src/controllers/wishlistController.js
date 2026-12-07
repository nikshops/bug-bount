const wishlistService = require('../services/wishlistService');
const { sendSuccess } = require('../utils/response');

async function getWishlist(req, res, next) {
  try {
    const wishlist = await wishlistService.getWishlist(req.user.id);
    return sendSuccess(res, wishlist, 'Wishlist retrieved');
  } catch (err) {
    return next(err);
  }
}

async function addItem(req, res, next) {
  try {
    const wishlist = await wishlistService.addToWishlist(req.user.id, req.body.productId);
    return sendSuccess(res, wishlist, 'Product saved to wishlist', 201);
  } catch (err) {
    return next(err);
  }
}

async function removeItem(req, res, next) {
  try {
    const wishlist = await wishlistService.removeFromWishlist(req.user.id, req.params.id);
    return sendSuccess(res, wishlist, 'Product removed from wishlist');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getWishlist,
  addItem,
  removeItem,
};
