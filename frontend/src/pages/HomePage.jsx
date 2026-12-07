import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Truck, ShieldCheck, RefreshCw, Tag } from 'lucide-react';
import { api } from '../api/client';
import ProductCard from '../components/ProductCard';
import LoadingSpinner from '../components/LoadingSpinner';

export default function HomePage() {
  const [featured, setFeatured] = useState([]);
  const [trending, setTrending] = useState([]);
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/products/featured'),
      api.get('/products/trending'),
      api.get('/categories'),
      api.get('/products/stats'),
    ])
      .then(([featRes, trendRes, catRes, statsRes]) => {
        if (!active) return;
        setFeatured(featRes.data || []);
        setTrending(trendRes.data || []);
        setCategories(catRes.data || []);
        setStats(statsRes.data || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="hero-eyebrow">New Season Collection · 2026</span>
            <h1>Thoughtfully Engineered Gear for Everyday Living</h1>
            <p>
              Explore flagship electronics, technical outerwear, precision kitchenware, and studio-grade
              audio — complete with real-time inventory, multi-variant options, and instant order tracking.
            </p>
            <div className="hero-actions">
              <Link to="/products" className="btn btn-primary btn-lg">
                Browse Catalog <ArrowRight size={18} />
              </Link>
              <Link
                to="/products?featured=true"
                className="btn btn-secondary btn-lg"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
              >
                Explore Featured
              </Link>
            </div>
          </div>

          <div className="hero-stats-card">
            <div className="hero-stat-box">
              <div className="hero-stat-val">{stats?.totalProducts ?? '40+'}</div>
              <div className="hero-stat-label">Curated Products</div>
            </div>
            <div className="hero-stat-box">
              <div className="hero-stat-val">{stats?.totalCategories ?? '9'}</div>
              <div className="hero-stat-label">Departments</div>
            </div>
            <div className="hero-stat-box">
              <div className="hero-stat-val">{stats?.totalReviews ?? '16+'}</div>
              <div className="hero-stat-label">Verified Reviews</div>
            </div>
            <div className="hero-stat-box">
              <div className="hero-stat-val">$100+</div>
              <div className="hero-stat-label">Free Standard Shipping</div>
            </div>
          </div>
        </div>
      </section>

      <div className="container">
        <section className="section">
          <div className="kpi-grid">
            <div className="kpi-card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <Truck size={24} color="#2563eb" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Fast Tiered Delivery</div>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Standard, Express & Overnight</div>
              </div>
            </div>
            <div className="kpi-card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <Tag size={24} color="#2563eb" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Promo & Loyalty Deals</div>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Use WELCOME10 or SAVE25</div>
              </div>
            </div>
            <div className="kpi-card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <RefreshCw size={24} color="#2563eb" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Easy Order Management</div>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Track status in your dashboard</div>
              </div>
            </div>
            <div className="kpi-card" style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <ShieldCheck size={24} color="#2563eb" />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>Simulated Checkout</div>
                <div style={{ fontSize: '0.82rem', color: '#64748b' }}>Safe isolated training store</div>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <LoadingSpinner label="Loading storefront catalog..." />
        ) : (
          <>
            <section className="section">
              <div className="section-header">
                <div>
                  <h2 className="section-title">Featured Products</h2>
                  <p className="section-subtitle">Handpicked top-rated releases across our store</p>
                </div>
                <Link to="/products?featured=true" className="btn btn-secondary btn-sm">
                  View All <ArrowRight size={15} />
                </Link>
              </div>
              <div className="product-grid">
                {featured.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>
            </section>

            <section className="section">
              <div className="section-header">
                <div>
                  <h2 className="section-title">Shop by Category</h2>
                  <p className="section-subtitle">Explore every department in the NovaCart catalog</p>
                </div>
              </div>
              <div className="category-grid">
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className="category-card"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '1.02rem' }}>{cat.name}</strong>
                      <span className="badge badge-info">{cat.productCount} items</span>
                    </div>
                    <p style={{ fontSize: '0.86rem', color: '#64748b' }}>{cat.description}</p>
                  </Link>
                ))}
              </div>
            </section>

            <section className="section">
              <div className="section-header">
                <div>
                  <h2 className="section-title">Trending Right Now</h2>
                  <p className="section-subtitle">Most-reviewed customer favorites this week</p>
                </div>
                <Link to="/products?trending=true" className="btn btn-secondary btn-sm">
                  See Trending <ArrowRight size={15} />
                </Link>
              </div>
              <div className="product-grid">
                {trending.map((prod) => (
                  <ProductCard key={prod.id} product={prod} allowOutOfStockAction />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
