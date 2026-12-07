const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { calculateOrderTotals, roundCurrency } = require('../utils/pricing');
const couponService = require('./couponService');

async function findOrCreateCart({ userId, sessionKey }) {
  if (userId) {
    let cart = await prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      cart = await prisma.cart.create({ data: { userId } });
    }
    return cart;
  }
  if (!sessionKey) {
    throw new AppError('Cart session identifier is required for guest shopping', 400);
  }
  let cart = await prisma.cart.findUnique({ where: { sessionKey } });
  if (!cart) {
    cart = await prisma.cart.create({ data: { sessionKey } });
  }
  return cart;
}

async function buildCartResponse(cartId, shippingMethod = 'STANDARD') {
  const cart = await prisma.cart.findUnique({
    where: { id: cartId },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: {
          product: {
            include: {
              category: true,
              inventory: true,
            },
          },
          variant: {
            include: { inventory: true },
          },
        },
      },
    },
  });

  if (!cart) {
    return {
      id: null,
      couponCode: null,
      coupon: null,
      items: [],
      itemCount: 0,
      summary: calculateOrderTotals({ items: [], shippingMethod }),
    };
  }

  let appliedCoupon = null;
  if (cart.couponCode) {
    appliedCoupon = await prisma.coupon.findUnique({
      where: { code: cart.couponCode },
    });
  }

  const formattedItems = cart.items.map((item) => {
    const variantStock = item.variant?.inventory?.availableStock;
    const productStock = item.product.inventory.reduce((sum, inv) => sum + inv.availableStock, 0);
    const availableStock = item.variantId && variantStock !== undefined ? variantStock : productStock;

    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      originalPrice: item.product.price,
      discountPercent: item.product.discountPercent,
      lineTotal: roundCurrency(item.unitPrice * item.quantity),
      availableStock,
      product: {
        id: item.product.id,
        name: item.product.name,
        slug: item.product.slug,
        sku: item.product.sku,
        imageUrl: item.product.imageUrl,
        brand: item.product.brand,
        status: item.product.status,
      },
      variant: item.variant
        ? {
            id: item.variant.id,
            sku: item.variant.sku,
            color: item.variant.color,
            size: item.variant.size,
            material: item.variant.material,
            priceDelta: item.variant.priceDelta,
          }
        : null,
    };
  });

  const summary = calculateOrderTotals({
    items: formattedItems,
    coupon: appliedCoupon,
    shippingMethod,
  });

  return {
    id: cart.id,
    couponCode: cart.couponCode,
    coupon: appliedCoupon
      ? {
          code: appliedCoupon.code,
          description: appliedCoupon.description,
          discountType: appliedCoupon.discountType,
          discountValue: appliedCoupon.discountValue,
          minOrderAmount: appliedCoupon.minOrderAmount,
        }
      : null,
    items: formattedItems,
    itemCount: formattedItems.reduce((sum, i) => sum + Math.max(0, i.quantity), 0),
    summary,
  };
}

async function getCart(identity, shippingMethod = 'STANDARD') {
  const cart = await findOrCreateCart(identity);
  return buildCartResponse(cart.id, shippingMethod);
}

async function addCartItem(identity, { productId, variantId = null, quantity = 1 }) {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Quantity must be a positive integer', 400);
  }

  const product = await prisma.product.findUnique({
    where: { id: Number(productId) },
    include: {
      inventory: true,
      variants: { include: { inventory: true } },
    },
  });

  if (!product || !product.isActive) {
    throw new AppError('Product not found or unavailable', 404);
  }

  let selectedVariant = null;
  if (variantId) {
    selectedVariant = product.variants.find((v) => v.id === Number(variantId));
    if (!selectedVariant) {
      throw new AppError('Selected product variant does not exist', 404);
    }
  } else if (product.variants.length > 0) {
    selectedVariant = product.variants[0];
  }

  const totalProductStock = product.inventory.reduce((sum, inv) => sum + inv.availableStock, 0);
  if (totalProductStock <= 0) {
    throw new AppError('This product is currently out of stock', 409, {
      code: 'OUT_OF_STOCK',
      availableStock: 0,
    });
  }

  const cart = await findOrCreateCart(identity);
  const resolvedVariantId = selectedVariant ? selectedVariant.id : null;
  const unitPrice = roundCurrency(product.salePrice + (selectedVariant ? selectedVariant.priceDelta : 0));

  const existingItem = await prisma.cartItem.findFirst({
    where: {
      cartId: cart.id,
      productId: product.id,
      variantId: resolvedVariantId,
    },
  });

  const newQty = (existingItem ? existingItem.quantity : 0) + qty;
  if (newQty > totalProductStock) {
    throw new AppError(`Only ${totalProductStock} unit(s) available in stock`, 409, {
      code: 'INSUFFICIENT_STOCK',
      availableStock: totalProductStock,
    });
  }

  if (existingItem) {
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQty, unitPrice },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        variantId: resolvedVariantId,
        quantity: newQty,
        unitPrice,
      },
    });
  }

  return buildCartResponse(cart.id);
}

async function updateCartItem(identity, itemId, { quantity }) {
  const cart = await findOrCreateCart(identity);
  const item = await prisma.cartItem.findFirst({
    where: { id: Number(itemId), cartId: cart.id },
    include: { product: { include: { inventory: true } } },
  });

  if (!item) {
    throw new AppError('Cart item not found', 404);
  }

  const parsedQty = Number(quantity);
  if (Number.isNaN(parsedQty)) {
    throw new AppError('Quantity must be a valid number', 400);
  }

  if (parsedQty === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    return buildCartResponse(cart.id);
  }

  const totalProductStock = item.product.inventory.reduce((sum, inv) => sum + inv.availableStock, 0);
  if (parsedQty > totalProductStock) {
    throw new AppError(`Requested quantity exceeds available stock (${totalProductStock})`, 409);
  }

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity: Math.trunc(parsedQty) },
  });

  return buildCartResponse(cart.id);
}

async function removeCartItem(identity, itemId) {
  const cart = await findOrCreateCart(identity);
  const item = await prisma.cartItem.findFirst({
    where: { id: Number(itemId), cartId: cart.id },
  });
  if (!item) {
    throw new AppError('Cart item not found', 404);
  }

  await prisma.cartItem.delete({ where: { id: item.id } });
  return buildCartResponse(cart.id);
}

async function applyCoupon(identity, code) {
  const cart = await findOrCreateCart(identity);
  const current = await buildCartResponse(cart.id);

  if (current.items.length === 0) {
    throw new AppError('Cannot apply a coupon to an empty cart', 400);
  }

  const validation = await couponService.validateCouponForSubtotal(
    code,
    current.summary.subtotal,
    identity.userId || null
  );

  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponCode: validation.coupon.code },
  });

  return buildCartResponse(cart.id);
}

async function removeCoupon(identity) {
  const cart = await findOrCreateCart(identity);
  await prisma.cart.update({
    where: { id: cart.id },
    data: { couponCode: null },
  });
  return buildCartResponse(cart.id);
}

async function clearCart(identity) {
  const cart = await findOrCreateCart(identity);
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { cartId: cart.id } }),
    prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } }),
  ]);
  return buildCartResponse(cart.id);
}

module.exports = {
  getCart,
  addCartItem,
  updateCartItem,
  removeCartItem,
  applyCoupon,
  removeCoupon,
  clearCart,
};
