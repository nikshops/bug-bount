import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, Package, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/LoadingSpinner';

export default function OrderConfirmationPage() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch((err) => setError(err.message || 'Unable to load order confirmation'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading order confirmation..." />;
  if (error || !order) {
    return (
      <div className="container" style={{ paddingTop: '2.5rem' }}>
        <div className="alert alert-danger">{error || 'Order not found'}</div>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: '820px', paddingTop: '2.25rem' }}>
      <div className="card card-body" style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <CheckCircle2 size={48} color="#059669" style={{ margin: '0 auto 0.75rem' }} />
        <h1 style={{ fontSize: '1.75rem', marginBottom: '0.35rem' }}>Thank You for Your Order!</h1>
        <p style={{ color: '#64748b', marginBottom: '0.85rem' }}>
          Order <strong>{order.orderNumber}</strong> has been recorded in our system.
        </p>
        <div style={{ display: 'inline-flex', gap: '0.65rem', alignItems: 'center' }}>
          <StatusBadge status={order.status} />
          {order.payments?.[0] && (
            <span className="badge badge-info">Ref: {order.payments[0].transactionRef}</span>
          )}
        </div>
      </div>

      <div className="card card-body" style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <Package size={18} /> Order Summary
        </h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>SKU</th>
                <th>Qty</th>
                <th>Unit Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.productName}</strong>
                    {item.variantLabel && (
                      <div style={{ fontSize: '0.78rem', color: '#64748b' }}>{item.variantLabel}</div>
                    )}
                  </td>
                  <td>{item.sku}</td>
                  <td>{item.quantity}</td>
                  <td>${Number(item.unitPrice).toFixed(2)}</td>
                  <td>${Number(item.lineTotal).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={{ maxWidth: '320px', marginLeft: 'auto', marginTop: '1rem' }}>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>${Number(order.subtotal).toFixed(2)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="summary-row" style={{ color: '#059669' }}>
              <span>Discount ({order.couponCode})</span>
              <span>−${Number(order.discountAmount).toFixed(2)}</span>
            </div>
          )}
          <div className="summary-row">
            <span>Tax</span>
            <span>${Number(order.taxAmount).toFixed(2)}</span>
          </div>
          <div className="summary-row">
            <span>Shipping ({order.shippingMethod})</span>
            <span>${Number(order.shippingCost).toFixed(2)}</span>
          </div>
          <div className="summary-row summary-total">
            <span>Total Charged (Simulated)</span>
            <span>${Number(order.totalAmount).toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
        <Link to="/account?tab=orders" className="btn btn-primary">
          View Order History <ArrowRight size={16} />
        </Link>
        <Link to="/products" className="btn btn-secondary">
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}
