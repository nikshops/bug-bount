const SHIPPING_METHODS = {
  STANDARD: { code: 'STANDARD', label: 'Standard Delivery (5-7 business days)', price: 9.99 },
  EXPRESS: { code: 'EXPRESS', label: 'Express Delivery (2-3 business days)', price: 19.99 },
  OVERNIGHT: { code: 'OVERNIGHT', label: 'Next-Day Air (1 business day)', price: 34.99 },
};

const TAX_RATE = 0.08;
const FREE_SHIPPING_THRESHOLD = 100;

function roundCurrency(amount) {
  return Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
}

function computeSalePrice(price, discountPercent = 0) {
  const base = Number(price) || 0;
  const pct = Number(discountPercent) || 0;
  if (pct <= 0) return roundCurrency(base);
  return roundCurrency(base * (1 - pct / 100));
}

function calculateCouponDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  if (coupon.discountType === 'PERCENTAGE') {
    let discount = roundCurrency(subtotal * (coupon.discountValue / 100));
    if (coupon.maxDiscountCap && discount > coupon.maxDiscountCap) {
      discount = roundCurrency(coupon.maxDiscountCap);
    }
    return discount;
  }
  if (coupon.discountType === 'FIXED') {
    return roundCurrency(coupon.discountValue);
  }
  return 0;
}

function calculateShippingCost(shippingMethod, discountedSubtotal) {
  const method = SHIPPING_METHODS[shippingMethod] || SHIPPING_METHODS.STANDARD;
  if (method.code === 'STANDARD' && discountedSubtotal >= FREE_SHIPPING_THRESHOLD) {
    return 0;
  }
  return method.price;
}

function calculateOrderTotals({ items, coupon = null, shippingMethod = 'STANDARD' }) {
  const subtotal = roundCurrency(
    items.reduce((sum, item) => sum + Number(item.unitPrice) * Number(item.quantity), 0)
  );
  const discountAmount = calculateCouponDiscount(coupon, subtotal);
  const taxableAmount = roundCurrency(subtotal - discountAmount);
  const taxAmount = roundCurrency(Math.max(0, taxableAmount) * TAX_RATE);
  const shippingCost = items.length > 0 ? calculateShippingCost(shippingMethod, taxableAmount) : 0;
  const totalAmount = roundCurrency(taxableAmount + taxAmount + shippingCost);

  return {
    subtotal,
    discountAmount,
    taxRate: TAX_RATE,
    taxAmount,
    shippingMethod: (SHIPPING_METHODS[shippingMethod] || SHIPPING_METHODS.STANDARD).code,
    shippingCost,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    totalAmount,
  };
}

module.exports = {
  SHIPPING_METHODS,
  TAX_RATE,
  FREE_SHIPPING_THRESHOLD,
  roundCurrency,
  computeSalePrice,
  calculateCouponDiscount,
  calculateShippingCost,
  calculateOrderTotals,
};
