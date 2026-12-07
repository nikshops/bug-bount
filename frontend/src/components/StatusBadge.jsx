import React from 'react';

const STATUS_MAP = {
  PENDING: 'badge-warn',
  CONFIRMED: 'badge-info',
  PROCESSING: 'badge-info',
  SHIPPED: 'badge-info',
  DELIVERED: 'badge-stock',
  CANCELLED: 'badge-danger',
  REFUNDED: 'badge-warn',
  ACTIVE: 'badge-stock',
  OUT_OF_STOCK: 'badge-oos',
  DRAFT: 'badge-warn',
  DISCONTINUED: 'badge-danger',
  CAPTURED: 'badge-stock',
  AUTHORIZED: 'badge-info',
  FAILED: 'badge-danger',
};

export default function StatusBadge({ status }) {
  const cls = STATUS_MAP[String(status || '').toUpperCase()] || 'badge-info';
  return <span className={`badge ${cls}`}>{String(status || 'UNKNOWN').replace(/_/g, ' ')}</span>;
}
