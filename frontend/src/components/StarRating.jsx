import React from 'react';
import { Star } from 'lucide-react';

export default function StarRating({ rating = 0, count = null, size = 15 }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
      <span style={{ display: 'inline-flex', color: '#f59e0b' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            size={size}
            fill={n <= rounded ? '#f59e0b' : 'none'}
            stroke={n <= rounded ? '#f59e0b' : '#cbd5e1'}
          />
        ))}
      </span>
      <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 500 }}>
        {Number(rating || 0).toFixed(1)}
        {count !== null && ` (${count})`}
      </span>
    </div>
  );
}
