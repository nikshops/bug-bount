const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { formatProductSummary } = require('./productService');

async function findOrCreateWishlist(userId) {
  let wishlist = await prisma.wishlist.findUnique({ where: { userId } });
  if (!wishlist) {
    wishlist = await prisma.wishlist.create({ data: { userId } });
  }
  return wishlist;
}

async function getWishlist(userId) {
  const wishlist = await findOrCreateWishlist(userId);
  const items = await prisma.wishlistItem.findMany({
    where: { wishlistId: wishlist.id },
    orderBy: { createdAt: 'desc' },
    include: {
      product: {
        include: {
          category: true,
          inventory: true,
          variants: true,
        },
      },
    },
  });

  return {
    id: wishlist.id,
    items: items.map((item) => ({
      id: item.id,
      productId: item.productId,
      addedAt: item.createdAt,
      product: formatProductSummary(item.product),
    })),
  };
}

async function addToWishlist(userId, productId) {
  const product = await prisma.product.findUnique({ where: { id: Number(productId) } });
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const wishlist = await findOrCreateWishlist(userId);
  const existing = await prisma.wishlistItem.findFirst({
    where: { wishlistId: wishlist.id, productId: product.id },
  });

  if (!existing) {
    await prisma.wishlistItem.create({
      data: {
        wishlistId: wishlist.id,
        productId: product.id,
      },
    });
  }

  return getWishlist(userId);
}

async function removeFromWishlist(userId, itemId) {
  const wishlist = await findOrCreateWishlist(userId);
  const item = await prisma.wishlistItem.findFirst({
    where: { id: Number(itemId), wishlistId: wishlist.id },
  });

  if (!item) {
    throw new AppError('Wishlist item not found', 404);
  }

  await prisma.wishlistItem.delete({ where: { id: item.id } });
  return getWishlist(userId);
}

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};
