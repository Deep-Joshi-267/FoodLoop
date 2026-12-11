import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../../context/CartContext';
import './FloatingCart.css';

export const FloatingCart = () => {
  const { cart } = useCart();
  const navigate = useNavigate();
  const [bottomOffset, setBottomOffset] = useState(28);

  const distinctCount = cart.items.length;

  useEffect(() => {
    const updatePosition = () => {
      const footer = document.querySelector('footer');
      if (!footer) {
        setBottomOffset(28);
        return;
      }
      const rect = footer.getBoundingClientRect();
      if (rect.top < window.innerHeight) {
        setBottomOffset(window.innerHeight - rect.top + 20);
      } else {
        setBottomOffset(28);
      }
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, { passive: true });
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
    };
  }, [distinctCount]);

  if (distinctCount === 0) return null;

  return (
    <button
      type="button"
      className="floating-cart-btn"
      style={{ bottom: `${bottomOffset}px` }}
      onClick={() => navigate('/place-order')}
      aria-label={`View cart with ${distinctCount} items`}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="21" r="1" />
        <circle cx="20" cy="21" r="1" />
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
      </svg>
      <span className="floating-cart-badge">{distinctCount}</span>
    </button>
  );
};
