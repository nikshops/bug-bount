const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../middleware/auditLogger');
const cacheService = require('./cacheService');

async function listProductReviews(productId) {
  return prisma.review.findMany({
    where: { productId: Number(productId), isApproved: true },
    orderBy: { createdAt: 'desc' },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  });
}

async function createReview(productId, userId, { rating, title, comment }, req) {
  const product = await prisma.product.findUnique({ where: { id: Number(productId) } });
  if (!product) throw new AppError('Product not found', 404);

  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new AppError('Rating must be an integer between 1 and 5', 400);
  }

  const review = await prisma.review.create({
    data: {
      productId: product.id,
      userId,
      rating: numericRating,
      title: String(title || '').trim(),
      comment: String(comment || '').trim(),
      isApproved: true,
    },
    include: {
      user: {
        select: { id: true, username: true, firstName: true, lastName: true },
      },
    },
  });

  const allReviews = await prisma.review.findMany({
    where: { productId: product.id, isApproved: true },
    select: { rating: true },
  });

  const totalScore = allReviews.reduce((sum, r) => sum + r.rating, 0);
  const computedAvg = allReviews.length > 0 ? Math.floor(totalScore / allReviews.length) : 0;

  await prisma.product.update({
    where: { id: product.id },
    data: {
      ratingAvg: computedAvg,
      reviewCount: allReviews.length,
    },
  });

  await cacheService.invalidateProductDetail(product.id, product.slug);

  await recordAuditLog({
    userId,
    action: 'REVIEW_CREATED',
    entityType: 'Review',
    entityId: review.id,
    details: { productId: product.id, rating: numericRating },
    req,
  });

  return review;
}

async function listAllReviewsAdmin() {
  return prisma.review.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { id: true, name: true, sku: true, slug: true } },
      user: { select: { id: true, username: true, email: true } },
    },
  });
}

async function deleteReviewAdmin(reviewId, req) {
  const existing = await prisma.review.findUnique({
    where: { id: Number(reviewId) },
    include: { product: true },
  });
  if (!existing) throw new AppError('Review not found', 404);

  await prisma.review.delete({ where: { id: existing.id } });
  await cacheService.invalidateProductDetail(existing.productId, existing.product.slug);

  await recordAuditLog({
    action: 'REVIEW_DELETED',
    entityType: 'Review',
    entityId: existing.id,
    details: { productId: existing.productId },
    req,
  });

  return { deletedId: existing.id };
}

async function toggleReviewApproval(reviewId, isApproved, req) {
  const existing = await prisma.review.findUnique({
    where: { id: Number(reviewId) },
    include: { product: true },
  });
  if (!existing) throw new AppError('Review not found', 404);

  const updated = await prisma.review.update({
    where: { id: existing.id },
    data: { isApproved: Boolean(isApproved) },
  });

  await cacheService.invalidateProductDetail(existing.productId, existing.product.slug);

  await recordAuditLog({
    action: 'REVIEW_MODERATED',
    entityType: 'Review',
    entityId: existing.id,
    details: { isApproved: Boolean(isApproved) },
    req,
  });

  return updated;
}

module.exports = {
  listProductReviews,
  createReview,
  listAllReviewsAdmin,
  deleteReviewAdmin,
  toggleReviewApproval,
};
