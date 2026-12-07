import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="brand-logo" style={{ color: '#fff', marginBottom: '0.75rem' }}>
              <span className="brand-mark">
                <ShoppingBag size={18} />
              </span>
              NovaCart
            </div>
            <p style={{ fontSize: '0.88rem', color: '#94a3b8', maxWidth: '320px' }}>
              Curated modern tech, apparel, footwear, and lifestyle goods. Built as an isolated
              e-commerce QA & application security training platform with simulated checkout.
            </p>
          </div>
          <div>
            <h4>Shop</h4>
            <ul>
              <li><Link to="/products">All Products</Link></li>
              <li><Link to="/products?category=electronics">Electronics</Link></li>
              <li><Link to="/products?category=apparel">Apparel & Fashion</Link></li>
              <li><Link to="/products?category=audio-headphones">Audio & Headphones</Link></li>
              <li><Link to="/products?category=smart-home">Smart Home</Link></li>
            </ul>
          </div>
          <div>
            <h4>Customer Account</h4>
            <ul>
              <li><Link to="/account">My Dashboard</Link></li>
              <li><Link to="/account?tab=orders">Order History</Link></li>
              <li><Link to="/account?tab=wishlist">Saved Wishlist</Link></li>
              <li><Link to="/account?tab=addresses">Delivery Addresses</Link></li>
              <li><Link to="/cart">Shopping Cart</Link></li>
            </ul>
          </div>
          <div>
            <h4>Support & Platform</h4>
            <ul>
              <li><Link to="/login">Customer Sign In</Link></li>
              <li><Link to="/forgot-password">Password Recovery</Link></li>
              <li><Link to="/activate-account">Activate Account</Link></li>
              <li><span>Simulated Payments Only</span></li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} NovaCart Commerce Lab · Training Environment Only</span>
          <span>No real payments or personal financial data are processed on this platform.</span>
        </div>
      </div>
    </footer>
  );
}
