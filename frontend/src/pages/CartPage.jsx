import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Tag, ArrowRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';

export default function CartPage() {
  const { cart, loading, updateQuantity, removeItem, applyCoupon, removeCoupon, clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  if (loading && (!cart.items || cart.items.length === 0)) {
    return <LoadingSpinner label="Loading your shopping cart..." />;
  }

  const handleQtyChange = async (itemId, nextQty) => {
    try {
      await updateQuantity(itemId, nextQty);
    } catch (err) {
      showToast(err.message || 'Could not update quantity', 'error');
    }
  };

  const handleRemove = async (itemId) => {
    try {
      await removeItem(itemId);
      showToast('Item removed from cart', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove item', 'error');
    }
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      await applyCoupon(couponInput.trim());
      showToast(`Coupon "${couponInput.trim().toUpperCase()}" applied!`, 'success');
      setCouponInput('');
    } catch (err) {
      showToast(err.message || 'Invalid coupon code', 'error');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = async () => {
    try {
      await removeCoupon();
      showToast('Coupon removed', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const subtotal = Number(cart.summary?.subtotal || 0);
  const discountAmount = Number(cart.summary?.discountAmount || 0);
  const taxAmount = Number(cart.summary?.taxAmount || 0);
  // Display estimated standard shipping based on subtotal threshold
  const estimatedShipping = cart.items.length === 0 ? 0 : subtotal >= 100 ? 0 : 9.99;
  const estimatedTotal = Math.round((subtotal - discountAmount + taxAmount + estimatedShipping) * 100) / 100;

  return (
    <div className="container" style={{ paddingTop: '1.75rem' }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Shopping Cart ({cart.itemCount || 0} items)</h1>
          <p className="section-subtitle">Review your items, adjust quantities, or apply a promo code</p>
        </div>
        {cart.items.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={async () => {
              await clearCart();
              showToast('Cart cleared', 'info');
            }}
          >
            Clear Cart
          </button>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="empty-state">
          <ShoppingBag size={42} style={{ margin: '0 auto 0.75rem', color: '#94a3b8' }} />
          <h3>Your cart is empty</h3>
          <p style={{ margin: '0.5rem 0 1.25rem' }}>
            Browse our latest electronics, apparel, footwear, and home essentials.
          </p>
          <Link to="/products" className="btn btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="two-col-layout">
          <div className="card">
            {cart.items.map((item) => (
              <div key={item.id} className="cart-item-row">
                <Link to={`/products/${item.product.slug}`}>
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    style={{ width: '88px', height: '72px', objectFit: 'cover', borderRadius: '8px' }}
                  />
                </Link>
                <div>
                  <Link to={`/products/${item.product.slug}`} style={{ fontWeight: 600 }}>
                    {item.product.name}
                  </Link>
                  <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.15rem' }}>
                    {item.product.brand} · SKU: {item.variant?.sku || item.product.sku}
                  </div>
                  {item.variant && (
                    <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: '0.15rem' }}>
                      Variant: {[item.variant.color, item.variant.size].filter(Boolean).join(' / ')}
                    </div>
                  )}
                  <div style={{ fontSize: '0.84rem', fontWeight: 600, marginTop: '0.35rem' }}>
                    ${Number(item.unitPrice).toFixed(2)} each
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.55rem' }}>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    ${Number(item.lineTotal).toFixed(2)}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div className="qty-control">
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        value={item.quantity}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          if (!Number.isNaN(v)) handleQtyChange(item.id, v);
                        }}
                        aria-label="Item quantity"
                      />
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleRemove(item.id)}
                      aria-label="Remove item"
                    >
                      <Trash2 size={16} color="#e11d48" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card card-body">
            <h3 style={{ marginBottom: '1rem' }}>Order Summary</h3>

            <form onSubmit={handleApplyCoupon} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
              <input
                type="text"
                className="form-control"
                placeholder="Promo code (e.g. WELCOME10)"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary" disabled={couponLoading}>
                <Tag size={15} /> Apply
              </button>
            </form>

            {cart.coupon && (
              <div
                className="alert alert-success"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.85rem' }}
              >
                <span style={{ fontSize: '0.84rem' }}>
                  <strong>{cart.coupon.code}</strong>: {cart.coupon.description}
                </span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleRemoveCoupon}>
                  Remove
                </button>
              </div>
            )}

            <div className="summary-row">
              <span>Subtotal</span>
              <span>${subtotal.toFixed(2)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="summary-row" style={{ color: '#059669' }}>
                <span>Discount ({cart.couponCode})</span>
                <span>−${discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="summary-row">
              <span>Estimated Tax (8%)</span>
              <span>${taxAmount.toFixed(2)}</span>
            </div>
            <div className="summary-row">
              <span>Estimated Standard Shipping</span>
              <span>{estimatedShipping === 0 ? 'FREE' : `$${estimatedShipping.toFixed(2)}`}</span>
            </div>
            <div className="summary-row summary-total">
              <span>Estimated Total</span>
              <span>${estimatedTotal.toFixed(2)}</span>
            </div>

            {subtotal < 100 && (
              <p style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.5rem' }}>
                Add ${(100 - subtotal).toFixed(2)} more to unlock free standard shipping!
              </p>
            )}

            <button
              type="button"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: '1.15rem' }}
              onClick={() => {
                if (!isAuthenticated) {
                  showToast('Please sign in to proceed to checkout', 'info');
                  navigate('/login', { state: { from: '/checkout' } });
                } else {
                  navigate('/checkout');
                }
              }}
            >
              Proceed to Checkout <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
