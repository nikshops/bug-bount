import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [cart, setCart] = useState({
    items: [],
    itemCount: 0,
    couponCode: null,
    coupon: null,
    summary: {
      subtotal: 0,
      discountAmount: 0,
      taxRate: 0.08,
      taxAmount: 0,
      shippingMethod: 'STANDARD',
      shippingCost: 0,
      freeShippingThreshold: 100,
      totalAmount: 0,
    },
  });
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async (shippingMethod = 'STANDARD') => {
    setLoading(true);
    try {
      const res = await api.get(`/cart?shippingMethod=${encodeURIComponent(shippingMethod)}`);
      setCart(res.data);
      return res.data;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCart();
  }, [fetchCart, isAuthenticated]);

  const addItem = async (productId, quantity = 1, variantId = null) => {
    const res = await api.post('/cart/items', { productId, quantity, variantId });
    setCart(res.data);
    return res.data;
  };

  const updateQuantity = async (itemId, quantity) => {
    const res = await api.patch(`/cart/items/${itemId}`, { quantity });
    setCart(res.data);
    return res.data;
  };

  const removeItem = async (itemId) => {
    const res = await api.delete(`/cart/items/${itemId}`);
    setCart(res.data);
    return res.data;
  };

  const applyCoupon = async (code) => {
    const res = await api.post('/cart/coupon', { code });
    setCart(res.data);
    return res.data;
  };

  const removeCoupon = async () => {
    const res = await api.delete('/cart/coupon');
    setCart(res.data);
    return res.data;
  };

  const clearCart = async () => {
    const res = await api.delete('/cart');
    setCart(res.data);
    return res.data;
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        fetchCart,
        addItem,
        updateQuantity,
        removeItem,
        applyCoupon,
        removeCoupon,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
