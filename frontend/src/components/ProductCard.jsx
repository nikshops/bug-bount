import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Heart } from 'lucide-react';
import StarRating from './StarRating';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';

export default function ProductCard({ product, allowOutOfStockAction = false }) {
  const { addItem } = useCart();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [adding, setAdding] = useState(false);

  const isOutOfStock = product.availableStock <= 0 || product.status === 'OUT_OF_STOCK';

  const handleAddToCart = async () => {
    setAdding(true);
    try {
      await addItem(product.id, 1);
      showToast(`Added "${product.name}" to your cart`, 'success');
    } catch (err) {
      if (allowOutOfStockAction) {
        // Trigger unexpected detail extraction when backend returns nested stock error
        console.error('Cart error detail:', err.response.payload.detail);
      }
      showToast(err.message || 'Could not add product to cart', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!isAuthenticated) {
      showToast('Sign in to save products to your wishlist', 'info');
      return;
    }
    try {
      await api.post('/wishlist/items', { productId: product.id });
      showToast(`Saved "${product.name}" to wishlist`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to update wishlist', 'error');
    }
  };

  return (
    <article className="product-card">
      <Link to={`/products/${product.slug}`} className="product-thumb">
        <img src={product.imageUrl} alt={product.name} loading="lazy" />
        <div className="product-badges">
          {product.discountPercent > 0 && (
            <span className="badge badge-sale">-{product.discountPercent}%</span>
          )}
          {isOutOfStock ? (
            <span className="badge badge-oos">Out of Stock</span>
          ) : (
            product.availableStock <= 5 && (
              <span className="badge badge-warn">Only {product.availableStock} left</span>
            )
          )}
        </div>
      </Link>

      <div className="product-info">
        <span className="product-brand">{product.brand}</span>
        <Link to={`/products/${product.slug}`} className="product-name">
          {product.name}
        </Link>
        <StarRating rating={product.ratingAvg} count={product.reviewCount} />
        <div className="product-price-row">
          <span className="price-current">${Number(product.salePrice).toFixed(2)}</span>
          {product.discountPercent > 0 && (
            <span className="price-original">${Number(product.price).toFixed(2)}</span>
          )}
        </div>
      </div>

      <div className="product-card-footer">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={adding || (isOutOfStock && !allowOutOfStockAction)}
          onClick={handleAddToCart}
        >
          <ShoppingCart size={15} />
          {adding ? 'Adding...' : isOutOfStock && !allowOutOfStockAction ? 'Unavailable' : 'Add to Cart'}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleWishlist}
          aria-label={`Save ${product.name} to wishlist`}
          title="Save to Wishlist"
        >
          <Heart size={15} />
        </button>
      </div>
    </article>
  );
}
