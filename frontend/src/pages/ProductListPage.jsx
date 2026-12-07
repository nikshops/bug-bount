import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';
import { api } from '../api/client';
import ProductCard from '../components/ProductCard';
import Pagination from '../components/Pagination';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ProductListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'newest';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minRating = searchParams.get('minRating') || '';
  const inStock = searchParams.get('inStock') === 'true';
  const featured = searchParams.get('featured') === 'true';
  const trending = searchParams.get('trending') === 'true';
  const page = parseInt(searchParams.get('page') || '1', 10);

  const [priceDraft, setPriceDraft] = useState({ min: minPrice, max: maxPrice });

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setPriceDraft({ min: minPrice, max: maxPrice });
  }, [minPrice, maxPrice]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    if (q) {
      const params = new URLSearchParams({ q, sort });
      if (category) params.set('category', category);
      api
        .get(`/products/search?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          setProducts(res.data?.items || []);
          setPagination({
            page: 1,
            limit: 30,
            total: res.data?.total || 0,
            totalPages: 1,
          });
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '12');
      params.set('sort', sort);
      if (category) params.set('category', category);
      if (minPrice) params.set('minPrice', minPrice);
      if (maxPrice) params.set('maxPrice', maxPrice);
      if (minRating) params.set('minRating', minRating);
      if (inStock) params.set('inStock', 'true');
      if (featured) params.set('featured', 'true');
      if (trending) params.set('trending', 'true');

      api
        .get(`/products?${params.toString()}`)
        .then((res) => {
          if (!active) return;
          setProducts(res.data || []);
          setPagination(res.meta?.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 });
        })
        .catch((err) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [q, category, sort, minPrice, maxPrice, minRating, inStock, featured, trending, page]);

  const updateFilter = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    if (!('page' in updates)) {
      next.set('page', '1');
    }
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams({});
  };

  return (
    <div className="container catalog-layout">
      <aside className="filter-panel">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <SlidersHorizontal size={16} /> Filters
          </strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>

        <div className="filter-group">
          <h4>Category</h4>
          <select
            className="form-control"
            value={category}
            onChange={(e) => updateFilter({ category: e.target.value, q: '' })}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name} ({cat.productCount})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-group">
          <h4>Price Range (USD)</h4>
          <div className="form-row" style={{ gap: '0.5rem' }}>
            <input
              type="number"
              className="form-control"
              placeholder="Min $"
              value={priceDraft.min}
              onChange={(e) => setPriceDraft((p) => ({ ...p, min: e.target.value }))}
            />
            <input
              type="number"
              className="form-control"
              placeholder="Max $"
              value={priceDraft.max}
              onChange={(e) => setPriceDraft((p) => ({ ...p, max: e.target.value }))}
            />
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', marginTop: '0.5rem' }}
            onClick={() => updateFilter({ minPrice: priceDraft.min, maxPrice: priceDraft.max, q: '' })}
          >
            Apply Price Filter
          </button>
        </div>

        <div className="filter-group">
          <h4>Minimum Rating</h4>
          <select
            className="form-control"
            value={minRating}
            onChange={(e) => updateFilter({ minRating: e.target.value, q: '' })}
          >
            <option value="">Any Rating</option>
            <option value="4.5">4.5 Stars & Up</option>
            <option value="4">4.0 Stars & Up</option>
            <option value="3">3.0 Stars & Up</option>
          </select>
        </div>

        <div className="filter-group">
          <h4>Availability & Collections</h4>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', marginBottom: '0.45rem' }}>
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => updateFilter({ inStock: e.target.checked, q: '' })}
            />
            In Stock Only
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', marginBottom: '0.45rem' }}>
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => updateFilter({ featured: e.target.checked, q: '' })}
            />
            Featured Items
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={trending}
              onChange={(e) => updateFilter({ trending: e.target.checked, q: '' })}
            />
            Trending Items
          </label>
        </div>
      </aside>

      <section>
        {q && (
          <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>
              Search results for:{' '}
              <strong dangerouslySetInnerHTML={{ __html: q }} />
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => updateFilter({ q: '' })}>
              Clear Search
            </button>
          </div>
        )}

        <div className="catalog-toolbar">
          <div>
            <strong>{pagination.total}</strong> product{pagination.total === 1 ? '' : 's'} found
            {category && <span style={{ color: '#64748b' }}> in {category}</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <label htmlFor="sort-select" style={{ fontSize: '0.88rem', color: '#64748b' }}>
              Sort by:
            </label>
            <select
              id="sort-select"
              className="form-control"
              style={{ width: 'auto' }}
              value={sort}
              onChange={(e) => updateFilter({ sort: e.target.value })}
            >
              <option value="newest">Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="popular">Most Reviewed</option>
              <option value="name_asc">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {loading ? (
          <LoadingSpinner label="Fetching products..." />
        ) : products.length === 0 ? (
          <div className="empty-state">
            <h3>No products match your filters</h3>
            <p style={{ margin: '0.5rem 0 1rem' }}>Try widening your price range or clearing filters.</p>
            <button type="button" className="btn btn-primary" onClick={resetFilters}>
              Show All Products
            </button>
          </div>
        ) : (
          <>
            <div className="product-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
              {products.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>

            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={(nextPage) => updateFilter({ page: nextPage })}
            />
          </>
        )}
      </section>
    </div>
  );
}
