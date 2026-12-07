import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShoppingCart, Heart, Package, CheckCircle2, AlertTriangle, ArrowLeft } from 'lucide-react';
import { api } from '../api/client';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StarRating from '../components/StarRating';
import ProductCard from '../components/ProductCard';
import LoadingSpinner from '../components/LoadingSpinner';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { addItem } = useCart();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/products/${slug}`);
      const prod = res.data;
      setProduct(prod);
      if (prod.variants && prod.variants.length > 0) {
        setSelectedVariant(prod.variants[0]);
      } else {
        setSelectedVariant(null);
      }
      const availRes = await api.get(`/products/${prod.id}/availability`);
      setAvailability(availRes.data);
    } catch (err) {
      setError(err.message || 'Product not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
    setQuantity(1);
  }, [slug]);

  if (loading) return <LoadingSpinner label="Loading product details..." />;
  if (error || !product) {
    return (
      <div className="container" style={{ paddingTop: '2.5rem' }}>
        <div className="alert alert-danger">{error || 'Product not found'}</div>
        <Link to="/products" className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Catalog
        </Link>
      </div>
    );
  }

  const effectivePrice = selectedVariant ? selectedVariant.effectivePrice : product.salePrice;
  const variantAvail = selectedVariant
    ? availability?.variants?.find((v) => v.variantId === selectedVariant.id)?.availableStock ??
      selectedVariant.availableStock
    : availability?.availableStock ?? product.availableStock;

  const isOutOfStock = variantAvail <= 0 || product.status === 'OUT_OF_STOCK';

  const handleAddToCart = async () => {
    setAdding(true);
    try {
      await addItem(product.id, quantity, selectedVariant?.id || null);
      showToast(`Added ${quantity} × "${product.name}" to cart`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not add item to cart', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!isAuthenticated) {
      showToast('Please sign in to save items to your wishlist', 'info');
      return;
    }
    try {
      await api.post('/wishlist/items', { productId: product.id });
      showToast('Saved to wishlist', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      showToast('Please sign in to submit a review', 'info');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post(`/products/${product.id}/reviews`, reviewForm);
      showToast('Review published! Thank you for your feedback.', 'success');
      setReviewForm({ rating: 5, title: '', comment: '' });
      await loadProduct();
    } catch (err) {
      showToast(err.message || 'Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="container" style={{ paddingTop: '1.5rem' }}>
      <div style={{ fontSize: '0.86rem', color: '#64748b', marginBottom: '0.75rem' }}>
        <Link to="/">Home</Link> / <Link to="/products">Products</Link>
        {product.category && (
          <>
            {' / '}
            <Link to={`/products?category=${product.category.slug}`}>{product.category.name}</Link>
          </>
        )}
        {' / '}
        <span style={{ color: '#0f172a' }}>{product.name}</span>
      </div>

      <div className="detail-grid">
        <div className="detail-image-box">
          <img src={product.imageUrl} alt={product.name} style={{ width: '100%' }} />
        </div>

        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
            <span className="product-brand">{product.brand}</span>
            <span style={{ color: '#cbd5e1' }}>•</span>
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>SKU: {selectedVariant?.sku || product.sku}</span>
          </div>

          <h1 style={{ fontSize: '1.9rem', lineHeight: 1.2, marginBottom: '0.6rem' }}>{product.name}</h1>

          <div style={{ marginBottom: '1rem' }}>
            <StarRating rating={product.ratingAvg} count={product.reviewCount} size={18} />
          </div>

          <div className="product-price-row" style={{ marginBottom: '1rem' }}>
            <span style={{ fontSize: '1.85rem', fontWeight: 800 }}>${Number(effectivePrice).toFixed(2)}</span>
            {product.discountPercent > 0 && (
              <>
                <span className="price-original" style={{ fontSize: '1.05rem' }}>
                  ${Number(product.price + (selectedVariant?.priceDelta || 0)).toFixed(2)}
                </span>
                <span className="badge badge-sale">Save {product.discountPercent}%</span>
              </>
            )}
          </div>

          <p style={{ color: '#334155', marginBottom: '1.25rem' }}>{product.description}</p>

          <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isOutOfStock ? (
              <span className="badge badge-danger">
                <AlertTriangle size={14} /> Out of Stock
              </span>
            ) : (
              <span className="badge badge-stock">
                <CheckCircle2 size={14} /> In Stock ({variantAvail} available)
              </span>
            )}
            <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
              <Package size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Weight: {product.weightKg} kg
            </span>
          </div>

          {product.variants && product.variants.length > 0 && (
            <div style={{ marginBottom: '1.25rem' }}>
              <label style={{ fontSize: '0.88rem', fontWeight: 600 }}>Select Variant:</label>
              <div className="variant-chips">
                {product.variants.map((v) => {
                  const label = [v.color, v.size, v.material].filter(Boolean).join(' · ');
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`variant-chip ${selectedVariant?.id === v.id ? 'active' : ''}`}
                      onClick={() => setSelectedVariant(v)}
                    >
                      {label} ({v.availableStock} left)
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            <div className="qty-control">
              <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                −
              </button>
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value || '1', 10)))}
                aria-label="Quantity"
              />
              <button type="button" onClick={() => setQuantity((q) => q + 1)}>
                +
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={adding || isOutOfStock}
              onClick={handleAddToCart}
            >
              <ShoppingCart size={18} />
              {adding ? 'Adding...' : isOutOfStock ? 'Currently Unavailable' : 'Add to Cart'}
            </button>

            <button type="button" className="btn btn-secondary btn-lg" onClick={handleWishlist}>
              <Heart size={18} /> Wishlist
            </button>
          </div>

          {product.tags && product.tags.length > 0 && (
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {product.tags.map((tag) => (
                <span key={tag} className="badge badge-info">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="section" style={{ marginTop: '3rem' }}>
        <div className="section-header">
          <div>
            <h2 className="section-title">Customer Reviews ({product.reviews?.length || 0})</h2>
            <p className="section-subtitle">Real feedback from verified shoppers</p>
          </div>
        </div>

        <div className="two-col-layout" style={{ marginTop: '0.5rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {!product.reviews || product.reviews.length === 0 ? (
              <div className="empty-state">No reviews yet. Be the first to review this product!</div>
            ) : (
              product.reviews.map((rev) => (
                <div key={rev.id} className="card card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                    <strong>{rev.title}</strong>
                    <StarRating rating={rev.rating} size={14} />
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.55rem' }}>
                    By {rev.user?.firstName} {rev.user?.lastName} (@{rev.user?.username}) ·{' '}
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </div>
                  <div
                    style={{ color: '#334155', fontSize: '0.94rem' }}
                    dangerouslySetInnerHTML={{ __html: rev.comment }}
                  />
                </div>
              ))
            )}
          </div>

          <div className="card card-body">
            <h3 style={{ marginBottom: '0.85rem' }}>Write a Review</h3>
            {isAuthenticated ? (
              <form onSubmit={handleReviewSubmit}>
                <div className="form-group">
                  <label htmlFor="review-rating">Rating</label>
                  <select
                    id="review-rating"
                    className="form-control"
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))}
                  >
                    <option value={5}>5 — Excellent</option>
                    <option value={4}>4 — Very Good</option>
                    <option value={3}>3 — Average</option>
                    <option value={2}>2 — Fair</option>
                    <option value={1}>1 — Poor</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="review-title">Review Title</label>
                  <input
                    id="review-title"
                    type="text"
                    className="form-control"
                    required
                    placeholder="Summarize your experience"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="review-comment">Your Review</label>
                  <textarea
                    id="review-comment"
                    className="form-control"
                    rows={4}
                    required
                    placeholder="Share pros, cons, and build quality..."
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))}
                  />
                </div>
                <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                  {submittingReview ? 'Submitting...' : 'Post Review'}
                </button>
              </form>
            ) : (
              <div className="alert alert-info">
                Please <Link to="/login" style={{ textDecoration: 'underline', fontWeight: 600 }}>sign in</Link> to
                write a review for this product.
              </div>
            )}
          </div>
        </div>
      </section>

      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <section className="section">
          <div className="section-header">
            <h2 className="section-title">Related Products</h2>
          </div>
          <div className="product-grid">
            {product.relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
