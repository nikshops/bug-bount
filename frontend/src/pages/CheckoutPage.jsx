import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { CreditCard, MapPin, Truck, ShieldCheck, Tag } from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';

const SHIPPING_OPTIONS = [
  { code: 'STANDARD', label: 'Standard Delivery (5-7 business days)', price: 9.99 },
  { code: 'EXPRESS', label: 'Express Delivery (2-3 business days)', price: 19.99 },
  { code: 'OVERNIGHT', label: 'Next-Day Air (1 business day)', price: 34.99 },
];

export default function CheckoutPage() {
  const { cart, fetchCart, applyCoupon, removeCoupon } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [useNewAddress, setUseNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    recipient: '',
    phone: '',
    streetLine1: '',
    streetLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
  });

  const [shippingMethod, setShippingMethod] = useState('STANDARD');
  const [paymentMethod, setPaymentMethod] = useState('SIMULATED_CARD');
  const [cardLast4, setCardLast4] = useState('4242');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [displayedSummary, setDisplayedSummary] = useState(cart.summary);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/customer/addresses'), fetchCart('STANDARD')])
      .then(([addrRes, cartData]) => {
        const list = addrRes.data || [];
        setAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) {
          setSelectedAddressId(String(def.id));
        } else {
          setUseNewAddress(true);
        }
        if (cartData?.summary) {
          setDisplayedSummary(cartData.summary);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [fetchCart]);

  const handleShippingChange = async (methodCode) => {
    setShippingMethod(methodCode);
    const updatedCart = await fetchCart(methodCode);
    // Update displayed summary when switching up or when no coupon is active
    if (updatedCart?.summary) {
      if (!cart.couponCode || methodCode !== 'STANDARD') {
        setDisplayedSummary(updatedCart.summary);
      }
    }
  };

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    try {
      const updated = await applyCoupon(couponInput.trim());
      if (updated?.summary) setDisplayedSummary(updated.summary);
      showToast(`Coupon "${couponInput.trim().toUpperCase()}" applied`, 'success');
      setCouponInput('');
    } catch (err) {
      showToast(err.message || 'Coupon could not be applied', 'error');
    }
  };

  const handleRemoveCoupon = async () => {
    const updated = await removeCoupon();
    if (updated?.summary) setDisplayedSummary(updated.summary);
    showToast('Coupon removed', 'info');
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setPlacing(true);
    try {
      let addressIdToUse = selectedAddressId ? Number(selectedAddressId) : null;
      if (useNewAddress) {
        const saved = await api.post('/customer/addresses', newAddress);
        addressIdToUse = saved.data.id;
      }

      const orderRes = await api.post('/orders', {
        addressId: addressIdToUse,
        shippingMethod,
        paymentMethod,
        cardLast4,
        couponCode: cart.couponCode || undefined,
        notes,
      });

      await fetchCart('STANDARD');
      showToast(`Order ${orderRes.data.orderNumber} confirmed!`, 'success');
      navigate(`/order-confirmation/${orderRes.data.id}`);
    } catch (err) {
      showToast(err.message || 'Failed to place order', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing checkout..." />;

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="container" style={{ paddingTop: '2.5rem' }}>
        <div className="empty-state">
          <h3>Your cart is empty</h3>
          <p style={{ margin: '0.5rem 0 1.25rem' }}>Add items to your cart before checking out.</p>
          <Link to="/products" className="btn btn-primary">
            Return to Store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: '1.75rem' }}>
      <h1 className="section-title" style={{ marginBottom: '0.35rem' }}>
        Checkout
      </h1>
      <p className="section-subtitle" style={{ marginBottom: '1.25rem' }}>
        Complete delivery details and simulated payment authorization
      </p>

      <form onSubmit={handlePlaceOrder} className="two-col-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Delivery Address */}
          <div className="card card-body">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <MapPin size={18} color="#2563eb" /> 1. Delivery Address
            </h3>

            {addresses.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginBottom: '1rem' }}>
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    style={{
                      display: 'flex',
                      gap: '0.75rem',
                      padding: '0.85rem',
                      border: `1px solid ${!useNewAddress && selectedAddressId === String(addr.id) ? '#2563eb' : '#e2e8f0'}`,
                      borderRadius: '8px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="radio"
                      name="addressSelection"
                      checked={!useNewAddress && selectedAddressId === String(addr.id)}
                      onChange={() => {
                        setUseNewAddress(false);
                        setSelectedAddressId(String(addr.id));
                      }}
                    />
                    <div>
                      <strong>
                        {addr.label} — {addr.recipient}
                      </strong>
                      {addr.isDefault && (
                        <span className="badge badge-info" style={{ marginLeft: '0.5rem' }}>
                          Default
                        </span>
                      )}
                      <div style={{ fontSize: '0.86rem', color: '#475569' }}>
                        {addr.streetLine1}
                        {addr.streetLine2 ? `, ${addr.streetLine2}` : ''}, {addr.city}, {addr.state}{' '}
                        {addr.postalCode}, {addr.country}
                      </div>
                    </div>
                  </label>
                ))}

                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                  <input
                    type="radio"
                    name="addressSelection"
                    checked={useNewAddress}
                    onChange={() => setUseNewAddress(true)}
                  />
                  Ship to a new address
                </label>
              </div>
            )}

            {useNewAddress && (
              <div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Address Label</label>
                    <input
                      className="form-control"
                      value={newAddress.label}
                      onChange={(e) => setNewAddress((a) => ({ ...a, label: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>Recipient Full Name *</label>
                    <input
                      className="form-control"
                      required={useNewAddress}
                      value={newAddress.recipient}
                      onChange={(e) => setNewAddress((a) => ({ ...a, recipient: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Street Address *</label>
                  <input
                    className="form-control"
                    required={useNewAddress}
                    value={newAddress.streetLine1}
                    onChange={(e) => setNewAddress((a) => ({ ...a, streetLine1: e.target.value }))}
                  />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>City *</label>
                    <input
                      className="form-control"
                      required={useNewAddress}
                      value={newAddress.city}
                      onChange={(e) => setNewAddress((a) => ({ ...a, city: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>State / Province *</label>
                    <input
                      className="form-control"
                      required={useNewAddress}
                      value={newAddress.state}
                      onChange={(e) => setNewAddress((a) => ({ ...a, state: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Postal Code *</label>
                    <input
                      className="form-control"
                      required={useNewAddress}
                      value={newAddress.postalCode}
                      onChange={(e) => setNewAddress((a) => ({ ...a, postalCode: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>Country *</label>
                    <input
                      className="form-control"
                      required={useNewAddress}
                      value={newAddress.country}
                      onChange={(e) => setNewAddress((a) => ({ ...a, country: e.target.value }))}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Shipping Method */}
          <div className="card card-body">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
              <Truck size={18} color="#2563eb" /> 2. Shipping Method
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {SHIPPING_OPTIONS.map((opt) => (
                <label
                  key={opt.code}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem 0.9rem',
                    border: `1px solid ${shippingMethod === opt.code ? '#2563eb' : '#e2e8f0'}`,
                    borderRadius: '8px',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <input
                      type="radio"
                      name="shippingMethod"
                      checked={shippingMethod === opt.code}
                      onChange={() => handleShippingChange(opt.code)}
                    />
                    {opt.label}
                  </span>
                  <strong>${opt.price.toFixed(2)}</strong>
                </label>
              ))}
            </div>
          </div>

          {/* Simulated Payment Method */}
          <div className="card card-body">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <CreditCard size={18} color="#2563eb" /> 3. Simulated Payment Method
            </h3>
            <div className="alert alert-info" style={{ fontSize: '0.84rem' }}>
              <ShieldCheck size={15} style={{ display: 'inline', verticalAlign: '-3px', marginRight: '0.35rem' }} />
              Training Sandbox: All payments are simulated locally. Do not enter real credit card numbers.
            </div>

            <div className="form-group">
              <label>Payment Option</label>
              <select
                className="form-control"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="SIMULATED_CARD">Simulated Test Credit/Debit Card</option>
                <option value="SIMULATED_WALLET">Simulated Digital Wallet</option>
                <option value="SIMULATED_BANK">Simulated Bank Transfer</option>
                <option value="COD">Cash on Delivery (Simulated)</option>
              </select>
            </div>

            {paymentMethod === 'SIMULATED_CARD' && (
              <div className="form-row">
                <div className="form-group">
                  <label>Test Card Last 4 Digits</label>
                  <input
                    className="form-control"
                    maxLength={4}
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label>Test Expiry</label>
                  <input className="form-control" defaultValue="12/29" />
                </div>
              </div>
            )}

            <div className="form-group">
              <label>Order Notes (Optional)</label>
              <textarea
                className="form-control"
                rows={2}
                placeholder="Delivery gate code or packaging preferences"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <div className="card card-body">
          <h3 style={{ marginBottom: '1rem' }}>Order Review ({cart.itemCount})</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginBottom: '1rem' }}>
            {cart.items.map((item) => (
              <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                <span>
                  {item.product.name} × <strong>{item.quantity}</strong>
                </span>
                <span>${Number(item.lineTotal).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.85rem' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Coupon code"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleApplyCoupon}>
              <Tag size={14} /> Apply
            </button>
          </div>

          {cart.couponCode && (
            <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem 0.75rem' }}>
              <span style={{ fontSize: '0.84rem' }}>Applied: <strong>{cart.couponCode}</strong></span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleRemoveCoupon}>
                Remove
              </button>
            </div>
          )}

          <div className="summary-row">
            <span>Subtotal</span>
            <span>${Number(displayedSummary?.subtotal || 0).toFixed(2)}</span>
          </div>
          {Number(displayedSummary?.discountAmount || 0) > 0 && (
            <div className="summary-row" style={{ color: '#059669' }}>
              <span>Discount</span>
              <span>−${Number(displayedSummary.discountAmount).toFixed(2)}</span>
            </div>
          )}
          <div className="summary-row">
            <span>Tax (8%)</span>
            <span>${Number(displayedSummary?.taxAmount || 0).toFixed(2)}</span>
          </div>
          <div className="summary-row">
            <span>Shipping ({shippingMethod})</span>
            <span>
              {Number(displayedSummary?.shippingCost || 0) === 0
                ? 'FREE'
                : `$${Number(displayedSummary.shippingCost).toFixed(2)}`}
            </span>
          </div>
          <div className="summary-row summary-total">
            <span>Total Due</span>
            <span>${Number(displayedSummary?.totalAmount || 0).toFixed(2)}</span>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%', marginTop: '1.15rem' }}
            disabled={placing}
          >
            {placing ? 'Processing Order...' : 'Confirm & Place Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
