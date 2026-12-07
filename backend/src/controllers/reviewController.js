const reviewService = require('../services/reviewService');
const { sendSuccess } = require('../utils/response');

async function listProductReviews(req, res, next) {
  try {
    const reviews = await reviewService.listProductReviews(req.params.id);
    return sendSuccess(res, reviews, 'Product reviews retrieved');
  } catch (err) {
    return next(err);
  }
}

async function createReview(req, res, next) {
  try {
    const review = await reviewService.createReview(req.params.id, req.user.id, req.body, req);
    return sendSuccess(res, review, 'Review submitted successfully', 201);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProductReviews,
  createReview,
};
