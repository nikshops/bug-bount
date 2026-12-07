import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingCart,
  Users,
  Tag,
  MessageSquare,
  FileText,
  BarChart3,
  RefreshCw,
  Trash2,
  Plus,
} from 'lucide-react';
import { api } from '../api/client';
import { useToast } from '../context/ToastContext';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState(null);
  const [salesReport, setSalesReport] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [inventoryTx, setInventoryTx] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Forms & quick inline states
  const [newProduct, setNewProduct] = useState({
    sku: '',
    name: '',
    brand: 'NovaCart Essentials',
    categoryId: '',
    price: '',
    discountPercent: '0',
    initialStock: '25',
    description: '',
    isFeatured: false,
    isTrending: false,
  });
  const [editingPrice, setEditingPrice] = useState({});
  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [stockDrafts, setStockDrafts] = useState({});
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE',
    discountValue: '10',
    minOrderAmount: '0',
    maxUsesPerUser: '1',
  });

  const loadTab = useCallback(async (tab) => {
    setLoading(true);
    try {
      if (tab === 'overview') {
        const res = await api.get('/admin/dashboard');
        setDashboard(res.data);
      } else if (tab === 'reports') {
        const res = await api.get('/admin/reports/sales');
        setSalesReport(res.data);
      } else if (tab === 'products') {
        const [pRes, cRes] = await Promise.all([api.get('/admin/products'), api.get('/admin/categories')]);
        setProducts(pRes.data || []);
        setCategories(cRes.data || []);
        if (cRes.data?.length && !newProduct.categoryId) {
          setNewProduct((prev) => ({ ...prev, categoryId: String(cRes.data[0].id) }));
        }
      } else if (tab === 'categories') {
        const res = await api.get('/admin/categories');
        setCategories(res.data || []);
      } else if (tab === 'inventory') {
        const [invRes, txRes] = await Promise.all([
          api.get('/admin/inventory'),
          api.get('/admin/inventory/transactions?limit=40'),
        ]);
        setInventory(invRes.data || []);
        setInventoryTx(txRes.data || []);
      } else if (tab === 'orders') {
        const res = await api.get('/admin/orders');
        setOrders(res.data || []);
      } else if (tab === 'customers') {
        const res = await api.get('/admin/users');
        setUsers(res.data || []);
      } else if (tab === 'coupons') {
        const res = await api.get('/admin/coupons');
        setCoupons(res.data || []);
      } else if (tab === 'reviews') {
        const res = await api.get('/admin/reviews');
        setReviews(res.data || []);
      } else if (tab === 'audit') {
        const res = await api.get('/admin/audit-logs?limit=100');
        setAuditLogs(res.data || []);
      }
    } catch (err) {
      showToast(err.message || 'Failed to load admin section', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, newProduct.categoryId]);

  useEffect(() => {
    loadTab(activeTab);
  }, [activeTab, loadTab]);

  const handleFlushCache = async () => {
    try {
      const res = await api.post('/admin/cache/flush');
      showToast(`Cache cleared (${res.data.mode})`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/products', {
        ...newProduct,
        categoryId: Number(newProduct.categoryId),
        price: Number(newProduct.price),
        discountPercent: Number(newProduct.discountPercent || 0),
        initialStock: Number(newProduct.initialStock || 20),
      });
      showToast('Product created successfully', 'success');
      setNewProduct((p) => ({ ...p, sku: '', name: '', price: '', description: '' }));
      loadTab('products');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleQuickUpdateProduct = async (product) => {
    const draftPrice = editingPrice[product.id];
    if (draftPrice === undefined || draftPrice === '') return;
    try {
      await api.patch(`/admin/products/${product.id}`, { price: Number(draftPrice) });
      showToast(`Updated price for "${product.name}"`, 'success');
      loadTab('products');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteProduct = async (productId) => {
    try {
      await api.delete(`/admin/products/${productId}`);
      showToast('Product deleted/archived', 'info');
      loadTab('products');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', newCategory);
      setNewCategory({ name: '', description: '' });
      showToast('Category created', 'success');
      loadTab('categories');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCategory = async (catId) => {
    try {
      await api.delete(`/admin/categories/${catId}`);
      showToast('Category deleted', 'info');
      loadTab('categories');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateStock = async (invRow) => {
    const targetVal = stockDrafts[invRow.id];
    if (targetVal === undefined || targetVal === '') return;
    try {
      await api.patch(`/admin/inventory/${invRow.id}`, {
        availableStock: Number(targetVal),
        note: 'Adjusted via Admin Inventory panel',
      });
      showToast('Inventory updated', 'success');
      loadTab('inventory');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await api.patch(`/admin/orders/${orderId}`, { status: nextStatus });
      showToast(`Order #${orderId} updated to ${nextStatus}`, 'success');
      loadTab('orders');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleUser = async (u, field) => {
    try {
      const payload = field === 'unlock' ? { unlockAccount: true } : { [field]: !u[field] };
      await api.patch(`/admin/users/${u.id}`, payload);
      showToast(`Updated account @${u.username}`, 'success');
      loadTab('customers');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', {
        ...newCoupon,
        discountValue: Number(newCoupon.discountValue),
        minOrderAmount: Number(newCoupon.minOrderAmount || 0),
        maxUsesPerUser: Number(newCoupon.maxUsesPerUser || 1),
      });
      setNewCoupon({
        code: '',
        description: '',
        discountType: 'PERCENTAGE',
        discountValue: '10',
        minOrderAmount: '0',
        maxUsesPerUser: '1',
      });
      showToast('Coupon created', 'success');
      loadTab('coupons');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleCoupon = async (c) => {
    try {
      await api.patch(`/admin/coupons/${c.id}`, { isActive: !c.isActive });
      loadTab('coupons');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCoupon = async (id) => {
    try {
      await api.delete(`/admin/coupons/${id}`);
      showToast('Coupon deleted', 'info');
      loadTab('coupons');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteReview = async (id) => {
    try {
      await api.delete(`/admin/reviews/${id}`);
      showToast('Review removed', 'info');
      loadTab('reviews');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleReview = async (rev) => {
    try {
      await api.patch(`/admin/reviews/${rev.id}`, { isApproved: !rev.isApproved });
      loadTab('reviews');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const navItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'reports', label: 'Sales Reports', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'audit', label: 'Audit Logs', icon: FileText },
  ];

  return (
    <div className="container dashboard-layout">
      <aside className="sidebar-nav">
        <div style={{ padding: '0.6rem 0.85rem 0.9rem', borderBottom: '1px solid #e2e8f0', marginBottom: '0.35rem' }}>
          <div style={{ fontWeight: 800, color: '#2563eb' }}>Admin Control Center</div>
          <div style={{ fontSize: '0.78rem', color: '#64748b' }}>NovaCart Management</div>
        </div>
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`sidebar-btn ${activeTab === id ? 'active' : ''}`}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={17} /> {label}
          </button>
        ))}
        <div style={{ borderTop: '1px solid #e2e8f0', marginTop: '0.6rem', paddingTop: '0.6rem' }}>
          <button type="button" className="btn btn-secondary btn-sm" style={{ width: '100%' }} onClick={handleFlushCache}>
            <RefreshCw size={14} /> Flush Cache
          </button>
        </div>
      </aside>

      <section>
        {loading ? (
          <LoadingSpinner label={`Loading ${activeTab}...`} />
        ) : (
          <>
            {activeTab === 'overview' && dashboard && (
              <div>
                <h1 className="section-title" style={{ marginBottom: '1rem' }}>Store Overview</h1>
                <div className="kpi-grid">
                  <div className="kpi-card">
                    <div className="kpi-label">Simulated Revenue</div>
                    <div className="kpi-value" style={{ color: '#059669' }}>
                      ${Number(dashboard.kpis.totalRevenue).toFixed(2)}
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Total Orders</div>
                    <div className="kpi-value">{dashboard.kpis.totalOrders}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Total Customers</div>
                    <div className="kpi-value">{dashboard.kpis.totalCustomers}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Catalog Products</div>
                    <div className="kpi-value">{dashboard.kpis.totalProducts}</div>
                    <div style={{ fontSize: '0.78rem', color: '#d97706' }}>
                      {dashboard.kpis.lowStockCount} low stock · {dashboard.kpis.outOfStockCount} OOS
                    </div>
                  </div>
                </div>

                <div className="card card-body" style={{ marginBottom: '1.25rem' }}>
                  <h3 style={{ marginBottom: '0.85rem' }}>Recent Orders</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Order #</th>
                          <th>Customer</th>
                          <th>Status</th>
                          <th>Total</th>
                          <th>Created</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.recentOrders.map((o) => (
                          <tr key={o.id}>
                            <td><strong>{o.orderNumber}</strong></td>
                            <td>{o.customer?.email || `User #${o.userId}`}</td>
                            <td><StatusBadge status={o.status} /></td>
                            <td>${Number(o.totalAmount).toFixed(2)}</td>
                            <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Low-Stock Alerts</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Variant</th>
                          <th>Available</th>
                          <th>Threshold</th>
                          <th>Warehouse</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.lowStockAlerts.map((inv) => (
                          <tr key={inv.id}>
                            <td>{inv.product?.name}</td>
                            <td>{inv.variant ? `${inv.variant.color || ''} ${inv.variant.size || ''}` : 'Standard'}</td>
                            <td>
                              <span className={`badge ${inv.availableStock <= 0 ? 'badge-danger' : 'badge-warn'}`}>
                                {inv.availableStock}
                              </span>
                            </td>
                            <td>{inv.lowStockThreshold}</td>
                            <td>{inv.warehouseLocation}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'reports' && salesReport && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <h1 className="section-title">Sales & Revenue Reports</h1>
                <div className="kpi-grid">
                  <div className="kpi-card">
                    <div className="kpi-label">Gross Revenue</div>
                    <div className="kpi-value">${Number(salesReport.summary.grossRevenue).toFixed(2)}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Total Orders</div>
                    <div className="kpi-value">{salesReport.summary.totalOrders}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Average Order Value</div>
                    <div className="kpi-value">${Number(salesReport.summary.averageOrderValue).toFixed(2)}</div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-label">Total Discounts Given</div>
                    <div className="kpi-value">${Number(salesReport.summary.totalDiscounts).toFixed(2)}</div>
                  </div>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Top Selling Products</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Units Sold</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {salesReport.topSellingProducts.map((item) => (
                          <tr key={item.productId}>
                            <td><strong>{item.productName}</strong></td>
                            <td>{item.unitsSold}</td>
                            <td>${Number(item.revenue).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Revenue by Category</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Units Sold</th>
                          <th>Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {salesReport.revenueByCategory.map((c) => (
                          <tr key={c.categoryId}>
                            <td>{c.categoryName}</td>
                            <td>{c.unitsSold}</td>
                            <td>${Number(c.revenue).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'products' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="card card-body">
                  <h2 className="section-title" style={{ marginBottom: '1rem' }}>Add New Product</h2>
                  <form onSubmit={handleCreateProduct}>
                    <div className="form-row">
                      <div className="form-group">
                        <label>SKU *</label>
                        <input
                          className="form-control"
                          required
                          placeholder="NC-NEW-001"
                          value={newProduct.sku}
                          onChange={(e) => setNewProduct((p) => ({ ...p, sku: e.target.value }))}
                        />
                      </div>
                      <div className="form-group">
                        <label>Product Name *</label>
                        <input
                          className="form-control"
                          required
                          value={newProduct.name}
                          onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Category *</label>
                        <select
                          className="form-control"
                          required
                          value={newProduct.categoryId}
                          onChange={(e) => setNewProduct((p) => ({ ...p, categoryId: e.target.value }))}
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Brand</label>
                        <input
                          className="form-control"
                          value={newProduct.brand}
                          onChange={(e) => setNewProduct((p) => ({ ...p, brand: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Base Price ($) *</label>
                        <input
                          type="number"
                          step="0.01"
                          className="form-control"
                          required
                          value={newProduct.price}
                          onChange={(e) => setNewProduct((p) => ({ ...p, price: e.target.value }))}
                        />
                      </div>
                      <div className="form-group">
                        <label>Discount (%) / Initial Stock</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <input
                            type="number"
                            className="form-control"
                            placeholder="Discount %"
                            value={newProduct.discountPercent}
                            onChange={(e) => setNewProduct((p) => ({ ...p, discountPercent: e.target.value }))}
                          />
                          <input
                            type="number"
                            className="form-control"
                            placeholder="Stock"
                            value={newProduct.initialStock}
                            onChange={(e) => setNewProduct((p) => ({ ...p, initialStock: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="form-group">
                      <label>Description *</label>
                      <textarea
                        className="form-control"
                        rows={2}
                        required
                        value={newProduct.description}
                        onChange={(e) => setNewProduct((p) => ({ ...p, description: e.target.value }))}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary">
                      <Plus size={16} /> Create Product
                    </button>
                  </form>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Product Catalog ({products.length})</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Product</th>
                          <th>Category</th>
                          <th>Price / Sale</th>
                          <th>Stock</th>
                          <th>Status</th>
                          <th>Quick Price Edit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((p) => (
                          <tr key={p.id}>
                            <td><code>{p.sku}</code></td>
                            <td><strong>{p.name}</strong></td>
                            <td>{p.category?.name}</td>
                            <td>
                              ${Number(p.price).toFixed(2)}
                              {p.discountPercent > 0 && (
                                <div style={{ fontSize: '0.78rem', color: '#059669' }}>
                                  Sale: ${Number(p.salePrice).toFixed(2)} (-{p.discountPercent}%)
                                </div>
                              )}
                            </td>
                            <td>{p.availableStock}</td>
                            <td><StatusBadge status={p.status} /></td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                                <input
                                  type="number"
                                  step="0.01"
                                  className="form-control"
                                  style={{ width: '88px', padding: '0.3rem 0.45rem' }}
                                  defaultValue={p.price}
                                  onChange={(e) =>
                                    setEditingPrice((prev) => ({ ...prev, [p.id]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleQuickUpdateProduct(p)}
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => handleDeleteProduct(p.id)}
                                >
                                  <Trash2 size={14} color="#e11d48" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'categories' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="card card-body">
                  <h2 className="section-title" style={{ marginBottom: '1rem' }}>Create Category</h2>
                  <form onSubmit={handleCreateCategory} className="form-row">
                    <input
                      className="form-control"
                      required
                      placeholder="Category Name"
                      value={newCategory.name}
                      onChange={(e) => setNewCategory((c) => ({ ...c, name: e.target.value }))}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        className="form-control"
                        placeholder="Short description"
                        value={newCategory.description}
                        onChange={(e) => setNewCategory((c) => ({ ...c, description: e.target.value }))}
                      />
                      <button type="submit" className="btn btn-primary">Add</button>
                    </div>
                  </form>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Categories ({categories.length})</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Slug</th>
                          <th>Products</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categories.map((cat) => (
                          <tr key={cat.id}>
                            <td><strong>{cat.name}</strong></td>
                            <td><code>{cat.slug}</code></td>
                            <td>{cat.productCount}</td>
                            <td><StatusBadge status={cat.isActive ? 'ACTIVE' : 'DRAFT'} /></td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDeleteCategory(cat.id)}
                              >
                                <Trash2 size={14} color="#e11d48" /> Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'inventory' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="card card-body">
                  <h2 className="section-title" style={{ marginBottom: '0.85rem' }}>Inventory Management</h2>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Variant</th>
                          <th>Available</th>
                          <th>Reserved</th>
                          <th>Sold</th>
                          <th>Alert</th>
                          <th>Set Stock</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inventory.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <strong>{row.product?.name}</strong>
                              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{row.product?.sku}</div>
                            </td>
                            <td>{row.variant ? `${row.variant.color || ''} ${row.variant.size || ''}` : 'Base'}</td>
                            <td><strong>{row.availableStock}</strong></td>
                            <td>{row.reservedStock}</td>
                            <td>{row.soldStock}</td>
                            <td>
                              {row.isOutOfStock ? (
                                <span className="badge badge-danger">Out of Stock</span>
                              ) : row.isLowStock ? (
                                <span className="badge badge-warn">Low Stock</span>
                              ) : (
                                <span className="badge badge-stock">Healthy</span>
                              )}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.35rem' }}>
                                <input
                                  type="number"
                                  className="form-control"
                                  style={{ width: '76px', padding: '0.3rem 0.45rem' }}
                                  defaultValue={row.availableStock}
                                  onChange={(e) =>
                                    setStockDrafts((prev) => ({ ...prev, [row.id]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleUpdateStock(row)}
                                >
                                  Update
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Recent Stock Movements</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Product</th>
                          <th>Type</th>
                          <th>Delta</th>
                          <th>Stock</th>
                          <th>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {inventoryTx.map((tx) => (
                          <tr key={tx.id}>
                            <td>{new Date(tx.createdAt).toLocaleString()}</td>
                            <td>{tx.product?.name}</td>
                            <td><span className="badge badge-info">{tx.type}</span></td>
                            <td style={{ color: tx.quantityChange >= 0 ? '#059669' : '#e11d48', fontWeight: 600 }}>
                              {tx.quantityChange >= 0 ? `+${tx.quantityChange}` : tx.quantityChange}
                            </td>
                            <td>{tx.previousStock} → {tx.newStock}</td>
                            <td>{tx.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="card card-body">
                <h2 className="section-title" style={{ marginBottom: '1rem' }}>Order Management ({orders.length})</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Update Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((ord) => (
                        <tr key={ord.id}>
                          <td>
                            <strong>{ord.orderNumber}</strong>
                            <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                              {new Date(ord.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td>{ord.customer?.email || `User #${ord.userId}`}</td>
                          <td>{ord.items?.length || 0}</td>
                          <td>${Number(ord.totalAmount).toFixed(2)}</td>
                          <td><StatusBadge status={ord.status} /></td>
                          <td>
                            <select
                              className="form-control"
                              style={{ width: 'auto', padding: '0.35rem 0.55rem' }}
                              value={ord.status}
                              onChange={(e) => handleOrderStatusChange(ord.id, e.target.value)}
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'customers' && (
              <div className="card card-body">
                <h2 className="section-title" style={{ marginBottom: '1rem' }}>Customer Accounts ({users.length})</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Orders</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <strong>{u.firstName} {u.lastName}</strong>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>@{u.username}</div>
                          </td>
                          <td>{u.email}</td>
                          <td><span className="badge badge-info">{u.role}</span></td>
                          <td>{u.counts?.orders || 0}</td>
                          <td>
                            <StatusBadge status={u.isActive ? 'ACTIVE' : 'DISCONTINUED'} />
                            {u.lockedUntil && new Date(u.lockedUntil) > new Date() && (
                              <span className="badge badge-danger" style={{ marginLeft: '0.3rem' }}>LOCKED</span>
                            )}
                          </td>
                          <td style={{ display: 'flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleToggleUser(u, 'isActive')}
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                            {u.failedLoginAttempts > 0 && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleToggleUser(u, 'unlock')}
                              >
                                Unlock
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'coupons' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="card card-body">
                  <h2 className="section-title" style={{ marginBottom: '1rem' }}>Create Discount Coupon</h2>
                  <form onSubmit={handleCreateCoupon}>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Coupon Code *</label>
                        <input
                          className="form-control"
                          required
                          placeholder="SUMMER20"
                          value={newCoupon.code}
                          onChange={(e) => setNewCoupon((c) => ({ ...c, code: e.target.value }))}
                        />
                      </div>
                      <div className="form-group">
                        <label>Description *</label>
                        <input
                          className="form-control"
                          required
                          value={newCoupon.description}
                          onChange={(e) => setNewCoupon((c) => ({ ...c, description: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Discount Type & Value</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <select
                            className="form-control"
                            value={newCoupon.discountType}
                            onChange={(e) => setNewCoupon((c) => ({ ...c, discountType: e.target.value }))}
                          >
                            <option value="PERCENTAGE">Percentage (%)</option>
                            <option value="FIXED">Fixed ($)</option>
                          </select>
                          <input
                            type="number"
                            className="form-control"
                            required
                            value={newCoupon.discountValue}
                            onChange={(e) => setNewCoupon((c) => ({ ...c, discountValue: e.target.value }))}
                          />
                        </div>
                      </div>
                      <div className="form-group">
                        <label>Min Order ($) / Max Uses Per User</label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <input
                            type="number"
                            className="form-control"
                            value={newCoupon.minOrderAmount}
                            onChange={(e) => setNewCoupon((c) => ({ ...c, minOrderAmount: e.target.value }))}
                          />
                          <input
                            type="number"
                            className="form-control"
                            value={newCoupon.maxUsesPerUser}
                            onChange={(e) => setNewCoupon((c) => ({ ...c, maxUsesPerUser: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                    <button type="submit" className="btn btn-primary">
                      <Plus size={15} /> Save Coupon
                    </button>
                  </form>
                </div>

                <div className="card card-body">
                  <h3 style={{ marginBottom: '0.85rem' }}>Active & Historical Coupons ({coupons.length})</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Code</th>
                          <th>Discount</th>
                          <th>Min Order</th>
                          <th>Used</th>
                          <th>Expires</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {coupons.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.code}</strong>
                              <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{c.description}</div>
                            </td>
                            <td>{c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : `$${c.discountValue}`}</td>
                            <td>${Number(c.minOrderAmount).toFixed(2)}</td>
                            <td>{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ''}</td>
                            <td>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : 'Never'}</td>
                            <td><StatusBadge status={c.isActive ? 'ACTIVE' : 'DISCONTINUED'} /></td>
                            <td style={{ display: 'flex', gap: '0.35rem' }}>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleToggleCoupon(c)}
                              >
                                {c.isActive ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleDeleteCoupon(c.id)}
                              >
                                <Trash2 size={14} color="#e11d48" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="card card-body">
                <h2 className="section-title" style={{ marginBottom: '1rem' }}>Product Reviews ({reviews.length})</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Author</th>
                        <th>Rating</th>
                        <th>Review</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reviews.map((rev) => (
                        <tr key={rev.id}>
                          <td><strong>{rev.product?.name}</strong></td>
                          <td>@{rev.user?.username}</td>
                          <td>{rev.rating} / 5</td>
                          <td>
                            <strong>{rev.title}</strong>
                            <div style={{ fontSize: '0.82rem', color: '#475569' }}>{rev.comment}</div>
                          </td>
                          <td><StatusBadge status={rev.isApproved ? 'ACTIVE' : 'DRAFT'} /></td>
                          <td style={{ display: 'flex', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleToggleReview(rev)}
                            >
                              {rev.isApproved ? 'Hide' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleDeleteReview(rev.id)}
                            >
                              <Trash2 size={14} color="#e11d48" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'audit' && (
              <div className="card card-body">
                <h2 className="section-title" style={{ marginBottom: '1rem' }}>Audit Logs ({auditLogs.length})</h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Timestamp</th>
                        <th>Actor</th>
                        <th>Action</th>
                        <th>Entity</th>
                        <th>Details</th>
                        <th>IP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td>{new Date(log.createdAt).toLocaleString()}</td>
                          <td>
                            {log.user?.username || 'System'} <span className="badge badge-info">{log.actorRole}</span>
                          </td>
                          <td><code>{log.action}</code></td>
                          <td>{log.entityType}{log.entityId ? ` #${log.entityId}` : ''}</td>
                          <td style={{ maxWidth: '280px', wordBreak: 'break-word', fontSize: '0.8rem' }}>
                            {log.details || '—'}
                          </td>
                          <td>{log.ipAddress || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
