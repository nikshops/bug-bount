import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  User,
  MapPin,
  Package,
  Heart,
  Star,
  Lock,
  LayoutDashboard,
  Trash2,
  ShoppingCart,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import StarRating from '../components/StarRating';
import LoadingSpinner from '../components/LoadingSpinner';

export default function CustomerDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const { refreshMe } = useAuth();
  const { addItem } = useCart();
  const { showToast } = useToast();

  const [profile, setProfile] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [wishlist, setWishlist] = useState({ items: [] });
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const [profileForm, setProfileForm] = useState({ firstName: '', lastName: '', phone: '' });
  const [addressForm, setAddressForm] = useState({
    label: 'Home',
    recipient: '',
    phone: '',
    streetLine1: '',
    streetLine2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
    isDefault: false,
  });
  const [addressError, setAddressError] = useState('');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [profRes, addrRes, ordRes, wishRes, revRes] = await Promise.all([
        api.get('/customer/profile'),
        api.get('/customer/addresses'),
        api.get('/orders?limit=25'),
        api.get('/wishlist'),
        api.get('/customer/reviews'),
      ]);
      setProfile(profRes.data);
      setProfileForm({
        firstName: profRes.data.firstName || '',
        lastName: profRes.data.lastName || '',
        phone: profRes.data.phone || '',
      });
      setAddresses(addrRes.data || []);
      setOrders(ordRes.data || []);
      setWishlist(wishRes.data || { items: [] });
      setReviews(revRes.data || []);
    } catch (err) {
      showToast(err.message || 'Failed to load account data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const setTab = (tab) => {
    setSelectedOrder(null);
    setSearchParams({ tab });
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch('/customer/profile', profileForm);
      setProfile((prev) => ({ ...prev, ...res.data }));
      await refreshMe();
      showToast('Profile updated successfully', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setAddressError('');
    if (!/^\d{5}$/.test(addressForm.postalCode.trim())) {
      setAddressError('Please enter a valid 5-digit postal code (e.g. 78701).');
      return;
    }
    try {
      await api.post('/customer/addresses', addressForm);
      const updated = await api.get('/customer/addresses');
      setAddresses(updated.data || []);
      setAddressForm({
        label: 'Home',
        recipient: '',
        phone: '',
        streetLine1: '',
        streetLine2: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'United States',
        isDefault: false,
      });
      showToast('Delivery address saved', 'success');
    } catch (err) {
      setAddressError(err.message || 'Could not save address');
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await api.delete(`/customer/addresses/${id}`);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast('Address deleted', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSetDefaultAddress = async (id) => {
    try {
      await api.patch(`/customer/addresses/${id}`, { isDefault: true });
      const updated = await api.get('/customer/addresses');
      setAddresses(updated.data || []);
      showToast('Default address updated', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleViewOrder = async (orderId) => {
    try {
      const res = await api.get(`/orders/${orderId}`);
      setSelectedOrder(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      const res = await api.post(`/orders/${orderId}/cancel`);
      setSelectedOrder(res.data);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.data : o)));
      showToast(`Order ${res.data.orderNumber} cancelled`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRemoveWishlistItem = async (wishlistItemId) => {
    try {
      const res = await api.delete(`/wishlist/items/${wishlistItemId}`);
      setWishlist(res.data);
      showToast('Removed from wishlist', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleMoveWishlistToCart = async (item) => {
    try {
      await addItem(item.productId, 1);
      // Optimistically remove item from wishlist state and sync backend
      setWishlist((prev) => ({
        ...prev,
        items: prev.items.filter((w) => w.id !== item.id),
      }));
      api.delete(`/wishlist/items/${item.productId}`).catch(() => {});
      showToast(`Moved "${item.product.name}" to your cart`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to move item to cart', 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast('New passwords do not match', 'error');
      return;
    }
    try {
      await api.post('/auth/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password changed successfully', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading customer dashboard..." />;

  const tabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'profile', label: 'Personal Profile', icon: User },
    { id: 'addresses', label: 'Delivery Addresses', icon: MapPin },
    { id: 'orders', label: 'Order History', icon: Package },
    { id: 'wishlist', label: 'Wishlist', icon: Heart },
    { id: 'reviews', label: 'My Reviews', icon: Star },
    { id: 'security', label: 'Password & Security', icon: Lock },
  ];

  return (
    <div className="container dashboard-layout">
      <aside className="sidebar-nav">
        <div style={{ padding: '0.6rem 0.85rem 0.9rem', borderBottom: '1px solid #e2e8f0', marginBottom: '0.35rem' }}>
          <div style={{ fontWeight: 700 }}>{profile?.firstName} {profile?.lastName}</div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>@{profile?.username}</div>
          <span className="badge badge-info" style={{ marginTop: '0.4rem' }}>
            {profile?.loyaltyTier || 'STANDARD'} Member
          </span>
        </div>

        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`sidebar-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={17} /> {label}
          </button>
        ))}
      </aside>

      <section>
        {activeTab === 'overview' && (
          <div>
            <h1 className="section-title" style={{ marginBottom: '1rem' }}>
              Welcome back, {profile?.firstName}
            </h1>
            <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="kpi-card">
                <div className="kpi-label">Total Orders</div>
                <div className="kpi-value">{orders.length}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Saved Wishlist Items</div>
                <div className="kpi-value">{wishlist.items?.length || 0}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">Saved Addresses</div>
                <div className="kpi-value">{addresses.length}</div>
              </div>
            </div>

            <div className="card card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
                <h3>Recent Orders</h3>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('orders')}>
                  View All
                </button>
              </div>
              {orders.length === 0 ? (
                <p style={{ color: '#64748b' }}>You have not placed any orders yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Total</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map((ord) => (
                        <tr key={ord.id}>
                          <td><strong>{ord.orderNumber}</strong></td>
                          <td>{new Date(ord.createdAt).toLocaleDateString()}</td>
                          <td><StatusBadge status={ord.status} /></td>
                          <td>${Number(ord.totalAmount).toFixed(2)}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setTab('orders');
                                handleViewOrder(ord.id);
                              }}
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="card card-body">
            <h2 className="section-title" style={{ marginBottom: '1rem' }}>Personal Information</h2>
            <form onSubmit={handleProfileSave} style={{ maxWidth: '520px' }}>
              <div className="form-row">
                <div className="form-group">
                  <label>First Name</label>
                  <input
                    className="form-control"
                    required
                    value={profileForm.firstName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, firstName: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>Last Name</label>
                  <input
                    className="form-control"
                    required
                    value={profileForm.lastName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, lastName: e.target.value }))}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input className="form-control" value={profile?.email || ''} disabled />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  className="form-control"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Save Profile Changes
              </button>
            </form>
          </div>
        )}

        {activeTab === 'addresses' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="card card-body">
              <h2 className="section-title" style={{ marginBottom: '1rem' }}>Saved Delivery Addresses</h2>
              {addresses.length === 0 ? (
                <p style={{ color: '#64748b' }}>No delivery addresses saved yet.</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '1rem' }}>
                  {addresses.map((addr) => (
                    <div key={addr.id} className="card card-body" style={{ boxShadow: 'none' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                        <strong>{addr.label}</strong>
                        {addr.isDefault && <span className="badge badge-info">Default</span>}
                      </div>
                      <div style={{ fontSize: '0.9rem' }}>{addr.recipient}</div>
                      <div style={{ fontSize: '0.85rem', color: '#475569' }}>
                        {addr.streetLine1}
                        {addr.streetLine2 ? `, ${addr.streetLine2}` : ''}
                        <br />
                        {addr.city}, {addr.state} {addr.postalCode}
                        <br />
                        {addr.country}
                      </div>
                      {addr.phone && <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '0.25rem' }}>{addr.phone}</div>}
                      <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.75rem' }}>
                        {!addr.isDefault && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleSetDefaultAddress(addr.id)}
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDeleteAddress(addr.id)}
                        >
                          <Trash2 size={14} color="#e11d48" /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card card-body">
              <h3 style={{ marginBottom: '1rem' }}>Add New Delivery Address</h3>
              {addressError && <div className="alert alert-danger">{addressError}</div>}
              <form onSubmit={handleAddAddress}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Label *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.label}
                      onChange={(e) => setAddressForm((a) => ({ ...a, label: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>Recipient Name *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.recipient}
                      onChange={(e) => setAddressForm((a) => ({ ...a, recipient: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Phone *</label>
                    <input
                      className="form-control"
                      placeholder="+1-555-0199"
                      value={addressForm.phone}
                      onChange={(e) => setAddressForm((a) => ({ ...a, phone: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>Street Address Line 1 *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.streetLine1}
                      onChange={(e) => setAddressForm((a) => ({ ...a, streetLine1: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>City *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.city}
                      onChange={(e) => setAddressForm((a) => ({ ...a, city: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>State / Province *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.state}
                      onChange={(e) => setAddressForm((a) => ({ ...a, state: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Postal Code *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.postalCode}
                      onChange={(e) => setAddressForm((a) => ({ ...a, postalCode: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label>Country *</label>
                    <input
                      className="form-control"
                      required
                      value={addressForm.country}
                      onChange={(e) => setAddressForm((a) => ({ ...a, country: e.target.value }))}
                    />
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '1rem', fontSize: '0.9rem' }}>
                  <input
                    type="checkbox"
                    checked={addressForm.isDefault}
                    onChange={(e) => setAddressForm((a) => ({ ...a, isDefault: e.target.checked }))}
                  />
                  Make this my default delivery address
                </label>
                <button type="submit" className="btn btn-primary">
                  Save Address
                </button>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div className="card card-body">
              <h2 className="section-title" style={{ marginBottom: '1rem' }}>Order History</h2>
              {orders.length === 0 ? (
                <div className="empty-state">
                  <p>No orders placed yet.</p>
                  <Link to="/products" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }}>
                    Shop Now
                  </Link>
                </div>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Date</th>
                        <th>Items</th>
                        <th>Status</th>
                        <th>Total</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td><strong>{ord.orderNumber}</strong></td>
                          <td>{new Date(ord.createdAt).toLocaleDateString()}</td>
                          <td>{ord.items?.length || 0} item(s)</td>
                          <td><StatusBadge status={ord.status} /></td>
                          <td>${Number(ord.totalAmount).toFixed(2)}</td>
                          <td style={{ display: 'flex', gap: '0.4rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleViewOrder(ord.id)}
                            >
                              View
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleCancelOrder(ord.id)}
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {selectedOrder && (
              <div className="card card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3>Order Details: {selectedOrder.orderNumber}</h3>
                    <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
                      Placed {new Date(selectedOrder.createdAt).toLocaleString()} · Shipped:{' '}
                      {new Date(selectedOrder.shippedAt || 'pending').toLocaleDateString()}
                    </div>
                  </div>
                  <StatusBadge status={selectedOrder.status} />
                </div>

                <div className="table-wrap" style={{ marginBottom: '1rem' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>Qty</th>
                        <th>Unit Price</th>
                        <th>Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((i) => (
                        <tr key={i.id}>
                          <td>{i.productName}</td>
                          <td>{i.sku}</td>
                          <td>{i.quantity}</td>
                          <td>${Number(i.unitPrice).toFixed(2)}</td>
                          <td>${Number(i.lineTotal).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ fontSize: '0.88rem', color: '#475569' }}>
                    <strong>Delivery Address:</strong>
                    <div>
                      {selectedOrder.shippingAddress?.recipient} — {selectedOrder.shippingAddress?.streetLine1},{' '}
                      {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state}{' '}
                      {selectedOrder.shippingAddress?.postalCode}
                    </div>
                  </div>
                  <div style={{ minWidth: '240px' }}>
                    <div className="summary-row"><span>Subtotal</span><span>${Number(selectedOrder.subtotal).toFixed(2)}</span></div>
                    <div className="summary-row"><span>Discount</span><span>−${Number(selectedOrder.discountAmount).toFixed(2)}</span></div>
                    <div className="summary-row"><span>Tax</span><span>${Number(selectedOrder.taxAmount).toFixed(2)}</span></div>
                    <div className="summary-row"><span>Shipping</span><span>${Number(selectedOrder.shippingCost).toFixed(2)}</span></div>
                    <div className="summary-row summary-total"><span>Total</span><span>${Number(selectedOrder.totalAmount).toFixed(2)}</span></div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'wishlist' && (
          <div className="card card-body">
            <h2 className="section-title" style={{ marginBottom: '1rem' }}>My Wishlist ({wishlist.items?.length || 0})</h2>
            {!wishlist.items || wishlist.items.length === 0 ? (
              <div className="empty-state">
                <p>No products saved to your wishlist yet.</p>
                <Link to="/products" className="btn btn-primary btn-sm" style={{ marginTop: '0.75rem' }}>
                  Explore Products
                </Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {wishlist.items.map((item) => (
                  <div key={item.id} className="cart-item-row" style={{ border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                    <img
                      src={item.product.imageUrl}
                      alt={item.product.name}
                      style={{ width: '84px', height: '68px', objectFit: 'cover', borderRadius: '8px' }}
                    />
                    <div>
                      <Link to={`/products/${item.product.slug}`} style={{ fontWeight: 600 }}>
                        {item.product.name}
                      </Link>
                      <div style={{ fontSize: '0.85rem', color: '#64748b' }}>{item.product.brand}</div>
                      <div style={{ fontWeight: 700, marginTop: '0.2rem' }}>
                        ${Number(item.product.salePrice).toFixed(2)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleMoveWishlistToCart(item)}
                      >
                        <ShoppingCart size={15} /> Move to Cart
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleRemoveWishlistItem(item.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="card card-body">
            <h2 className="section-title" style={{ marginBottom: '1rem' }}>My Submitted Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p style={{ color: '#64748b' }}>You have not submitted any product reviews yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {reviews.map((rev) => (
                  <div key={rev.id} className="card card-body" style={{ boxShadow: 'none' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                      <Link to={`/products/${rev.product.slug}`} style={{ fontWeight: 700, color: '#2563eb' }}>
                        {rev.product.name}
                      </Link>
                      <StarRating rating={rev.rating} size={14} />
                    </div>
                    <div style={{ fontWeight: 600 }}>{rev.title}</div>
                    <p style={{ fontSize: '0.9rem', color: '#475569', marginTop: '0.25rem' }}>{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'security' && (
          <div className="card card-body">
            <h2 className="section-title" style={{ marginBottom: '1rem' }}>Change Password</h2>
            <form onSubmit={handleChangePassword} style={{ maxWidth: '460px' }}>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Confirm New Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Update Password
              </button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
