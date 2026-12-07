const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { calculateOrderTotals, roundCurrency } = require('../utils/pricing');
const { recordAuditLog } = require('../middleware/auditLogger');

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = Math.floor(10000 + Math.random() * 90000);
  return `NC-${datePart}-${randPart}`;
}

function generateTransactionRef() {
  const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
  return `SIM-PAY-${Date.now()}-${rand}`;
}

function formatOrder(order) {
  let shippingAddress = null;
  try {
    shippingAddress = JSON.parse(order.shippingSnapshot);
  } catch (_) {
    shippingAddress = { raw: order.shippingSnapshot };
  }

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    customer: order.user
      ? {
          id: order.user.id,
          username: order.user.username,
          email: order.user.email,
          firstName: order.user.firstName,
          lastName: order.user.lastName,
        }
      : undefined,
    addressId: order.addressId,
    shippingAddress,
    shippingMethod: order.shippingMethod,
    status: order.status,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    couponCode: order.couponCode,
    taxAmount: order.taxAmount,
    shippingCost: order.shippingCost,
    totalAmount: order.totalAmount,
    notes: order.notes,
    shippedAt: order.shippedAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    items: order.items || [],
    payments: order.payments || [],
  };
}

async function createOrder(userId, payload, req) {
  const {
    addressId,
    shippingAddress,
    shippingMethod = 'STANDARD',
    paymentMethod = 'SIMULATED_CARD',
    cardLast4 = '4242',
    couponCode,
    notes,
  } = payload;

  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: { include: { inventory: true } },
          variant: { include: { inventory: true } },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new AppError('Your shopping cart is empty', 400);
  }

  let resolvedAddress = null;
  let resolvedAddressId = null;

  if (addressId) {
    const addr = await prisma.userAddress.findFirst({
      where: { id: Number(addressId), userId },
    });
    if (!addr) {
      throw new AppError('Selected delivery address not found', 404);
    }
    resolvedAddressId = addr.id;
    resolvedAddress = {
      label: addr.label,
      recipient: addr.recipient,
      phone: addr.phone,
      streetLine1: addr.streetLine1,
      streetLine2: addr.streetLine2,
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country,
    };
  } else if (shippingAddress && shippingAddress.streetLine1 && shippingAddress.city) {
    resolvedAddress = shippingAddress;
  } else {
    throw new AppError('A delivery address is required to place an order', 400);
  }

  const effectiveCouponCode = (couponCode || cart.couponCode || '').trim().toUpperCase() || null;
  let appliedCoupon = null;

  if (effectiveCouponCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: effectiveCouponCode },
    });
    if (!coupon || !coupon.isActive) {
      throw new AppError(`Coupon "${effectiveCouponCode}" is invalid or inactive`, 400);
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      throw new AppError(`Coupon "${effectiveCouponCode}" has reached its redemption limit`, 400);
    }
    appliedCoupon = coupon;
  }

  const orderItemsInput = cart.items.map((item) => ({
    productId: item.productId,
    variantId: item.variantId,
    productName: item.product.name,
    variantLabel: item.variant
      ? [item.variant.color, item.variant.size, item.variant.material].filter(Boolean).join(' / ')
      : null,
    sku: item.variant ? item.variant.sku : item.product.sku,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: roundCurrency(item.unitPrice * item.quantity),
  }));

  const totals = calculateOrderTotals({
    items: orderItemsInput,
    coupon: appliedCoupon,
    shippingMethod,
  });

  const allowedPaymentMethods = ['SIMULATED_CARD', 'SIMULATED_WALLET', 'SIMULATED_BANK', 'COD'];
  const finalPaymentMethod = allowedPaymentMethods.includes(paymentMethod)
    ? paymentMethod
    : 'SIMULATED_CARD';

  const order = await prisma.$transaction(async (tx) => {
    const createdOrder = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        addressId: resolvedAddressId,
        shippingSnapshot: JSON.stringify(resolvedAddress),
        shippingMethod: totals.shippingMethod,
        status: finalPaymentMethod === 'COD' ? 'PENDING' : 'CONFIRMED',
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        couponCode: appliedCoupon ? appliedCoupon.code : null,
        taxAmount: totals.taxAmount,
        shippingCost: totals.shippingCost,
        totalAmount: totals.totalAmount,
        notes: notes || null,
        items: {
          create: orderItemsInput,
        },
        payments: {
          create: {
            transactionRef: generateTransactionRef(),
            method: finalPaymentMethod,
            status: finalPaymentMethod === 'COD' ? 'PENDING' : 'CAPTURED',
            amount: totals.totalAmount,
            currency: 'USD',
            maskedAccount:
              finalPaymentMethod === 'SIMULATED_CARD'
                ? `****-****-****-${String(cardLast4 || '4242').slice(-4)}`
                : finalPaymentMethod,
            gatewayMessage:
              finalPaymentMethod === 'COD'
                ? 'Cash on delivery scheduled (simulated)'
                : 'Simulated payment gateway approved transaction',
          },
        },
      },
      include: {
        items: true,
        payments: true,
        user: true,
      },
    });

    // Update inventory records and log stock movement
    for (const item of cart.items) {
      let invRecord = null;
      if (item.variantId) {
        invRecord = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
      }
      if (!invRecord) {
        invRecord = await tx.inventory.findFirst({
          where: { productId: item.productId },
          orderBy: { availableStock: 'desc' },
        });
      }

      if (invRecord) {
        const previousStock = invRecord.availableStock;
        const newStock = previousStock - item.quantity;
        await tx.inventory.update({
          where: { id: invRecord.id },
          data: {
            availableStock: newStock,
            soldStock: invRecord.soldStock + item.quantity,
          },
        });

        await tx.inventoryTransaction.create({
          data: {
            productId: item.productId,
            variantId: item.variantId,
            userId,
            orderId: createdOrder.id,
            type: 'SALE',
            quantityChange: -item.quantity,
            previousStock,
            newStock,
            note: `Order ${createdOrder.orderNumber}`,
          },
        });
      }
    }

    if (appliedCoupon) {
      await tx.coupon.update({
        where: { id: appliedCoupon.id },
        data: { usedCount: { increment: 1 } },
      });
      await tx.couponUsage.create({
        data: {
          couponId: appliedCoupon.id,
          userId,
          orderId: createdOrder.id,
          discountApplied: totals.discountAmount,
        },
      });
    }

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({ where: { id: cart.id }, data: { couponCode: null } });

    return createdOrder;
  });

  await recordAuditLog({
    userId,
    actorRole: req?.user?.role || 'CUSTOMER',
    action: 'ORDER_CREATED',
    entityType: 'Order',
    entityId: order.id,
    details: {
      orderNumber: order.orderNumber,
      totalAmount: order.totalAmount,
      couponCode: order.couponCode,
    },
    req,
  });

  return formatOrder(order);
}

async function listUserOrders(userId, query = {}) {
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(50, Math.max(1, parseInt(query.limit || '10', 10)));
  const where = { userId };
  if (query.status) {
    where.status = String(query.status).toUpperCase();
  }

  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        items: true,
        payments: true,
      },
    }),
  ]);

  return {
    items: rows.map(formatOrder),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getOrderById(orderId) {
  const id = Number(orderId);
  if (Number.isNaN(id)) {
    throw new AppError('Invalid order ID', 400);
  }

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          firstName: true,
          lastName: true,
        },
      },
      items: true,
      payments: true,
    },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  return formatOrder(order);
}

async function cancelOrder(orderId, user, req) {
  const order = await prisma.order.findUnique({
    where: { id: Number(orderId) },
    include: { items: true, payments: true },
  });

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (user.role !== 'ADMIN' && order.userId !== user.id) {
    throw new AppError('Forbidden: you cannot cancel another customer’s order', 403);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const cancelled = await tx.order.update({
      where: { id: order.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
      include: { items: true, payments: true, user: true },
    });

    await tx.payment.updateMany({
      where: { orderId: order.id },
      data: {
        status: 'REFUNDED',
        gatewayMessage: 'Simulated refund processed upon cancellation',
      },
    });

    for (const item of order.items) {
      let inv = null;
      if (item.variantId) {
        inv = await tx.inventory.findUnique({ where: { variantId: item.variantId } });
      }
      if (!inv) {
        inv = await tx.inventory.findFirst({ where: { productId: item.productId } });
      }
      if (inv) {
        const previousStock = inv.availableStock;
        const newStock = previousStock + item.quantity;
        await tx.inventory.update({
          where: { id: inv.id },
          data: {
            availableStock: newStock,
            soldStock: Math.max(0, inv.soldStock - item.quantity),
          },
        });
        await tx.inventoryTransaction.create({
          data: {
            productId: item.productId,
            variantId: item.variantId,
            userId: user.id,
            orderId: order.id,
            type: 'RETURN',
            quantityChange: item.quantity,
            previousStock,
            newStock,
            note: `Restocked from cancelled order ${order.orderNumber}`,
          },
        });
      }
    }

    return cancelled;
  });

  await recordAuditLog({
    userId: user.id,
    actorRole: user.role,
    action: 'ORDER_CANCELLED',
    entityType: 'Order',
    entityId: order.id,
    details: { orderNumber: order.orderNumber, previousStatus: order.status },
    req,
  });

  return formatOrder(updated);
}

module.exports = {
  formatOrder,
  createOrder,
  listUserOrders,
  getOrderById,
  cancelOrder,
};
