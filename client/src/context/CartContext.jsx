import React, { createContext, useContext, useState, useEffect } from 'react';

const CART_STORAGE_KEY = 'foodloop_cart';
const CartContext = createContext(null);

const loadInitialCart = () => {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { restaurantId: null, items: [] };
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.items)) {
      return {
        restaurantId: parsed.restaurantId || null,
        items: parsed.items,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { restaurantId: null, items: [] };
};

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(loadInitialCart);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const addItem = (restaurantId, item) => {
    if (cart.restaurantId && cart.restaurantId !== restaurantId && cart.items.length > 0) {
      return {
        ok: false,
        error: 'Your cart has items from another restaurant — clear it first or finish that order.',
      };
    }

    setCart((prev) => {
      const existing = prev.items.find((i) => i.postedItemId === item.postedItemId);
      if (existing) {
        const nextQty = Math.min(existing.quantity + 1, item.maxQuantity);
        return {
          restaurantId,
          items: prev.items.map((i) =>
            i.postedItemId === item.postedItemId ? { ...i, quantity: nextQty } : i
          ),
        };
      }
      return {
        restaurantId,
        items: [
          ...prev.items,
          {
            postedItemId: item.postedItemId,
            name: item.name,
            price: item.price,
            isVeg: item.isVeg,
            quantity: 1,
            maxQuantity: item.maxQuantity,
            imageUrl: item.imageUrl,
          },
        ],
      };
    });

    return { ok: true };
  };

  const updateQuantity = (postedItemId, newQty) => {
    setCart((prev) => {
      if (newQty <= 0) {
        const remaining = prev.items.filter((i) => i.postedItemId !== postedItemId);
        return {
          restaurantId: remaining.length > 0 ? prev.restaurantId : null,
          items: remaining,
        };
      }
      return {
        ...prev,
        items: prev.items.map((i) =>
          i.postedItemId === postedItemId
            ? { ...i, quantity: Math.min(newQty, i.maxQuantity) }
            : i
        ),
      };
    });
  };

  const clearCart = () => {
    setCart({ restaurantId: null, items: [] });
  };

  const totalCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        totalCount,
        addItem,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
};
