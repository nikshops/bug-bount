import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  ShoppingCart,
  User,
  ShieldCheck,
  LogOut,
  Heart,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../api/client';

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { cart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = searchTerm.trim();
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('You have been logged out', 'info');
    navigate('/');
  };

  const activeCategory = new URLSearchParams(location.search).get('category');

  return (
    <>
      <div className="promo-bar">
        Free Standard Shipping on orders over <strong>$100</strong> · Use code{' '}
        <strong>WELCOME10</strong> for 10% off · Isolated Training Storefront (Simulated Payments Only)
      </div>
      <header className="navbar">
        <div className="container navbar-inner">
          <Link to="/" className="brand-logo">
            <span className="brand-mark">
              <ShoppingBag size={19} />
            </span>
            NovaCart
          </Link>

          <form className="nav-search" onSubmit={handleSearch}>
            <input
              type="search"
              placeholder="Search products, brands, or SKUs..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search products"
            />
            <button type="submit" aria-label="Submit search">
              <Search size={16} />
            </button>
          </form>

          <nav className="nav-actions">
            <Link to="/products" className="nav-link">
              Shop All
            </Link>

            {isAuthenticated && (
              <Link to="/account?tab=wishlist" className="nav-link" title="Wishlist">
                <Heart size={18} />
                <span>Wishlist</span>
              </Link>
            )}

            <Link to="/cart" className="nav-link">
              <ShoppingCart size={18} />
              <span>Cart</span>
              <span className="nav-badge">{cart?.itemCount || 0}</span>
            </Link>

            {isAuthenticated ? (
              <>
                {isAdmin && (
                  <Link to="/admin" className="nav-link" style={{ color: '#2563eb', fontWeight: 600 }}>
                    <ShieldCheck size={18} />
                    <span>Admin</span>
                  </Link>
                )}
                <Link to="/account" className="nav-link">
                  <User size={18} />
                  <span>{user.firstName || user.username}</span>
                </Link>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  <LogOut size={16} />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Create Account
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="category-strip">
          <div className="container category-strip-inner">
            <Link
              to="/products"
              className={`category-pill ${location.pathname === '/products' && !activeCategory ? 'active' : ''}`}
            >
              All Products
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?category=${encodeURIComponent(cat.slug)}`}
                className={`category-pill ${activeCategory === cat.slug ? 'active' : ''}`}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </div>
      </header>
    </>
  );
}
