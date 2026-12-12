import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '../components/common/Container/Container';
import { Button } from '../components/common/Button/Button';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { APP_CONFIG } from '../config/appConfig';
import './PlaceOrder.css';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const PlaceOrder = () => {
  const { cart, updateQuantity, clearCart } = useCart();
  const { session } = useAuth();
  const navigate = useNavigate();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [orderResult, setOrderResult] = useState(null);
  const [missedOutMsg, setMissedOutMsg] = useState('');

  // Redirect to /explore if cart becomes empty (and order hasn't just been placed or missed out)
  useEffect(() => {
    if (!orderResult && !missedOutMsg && cart.items.length === 0) {
      navigate('/explore', { replace: true });
    }
  }, [cart.items.length, orderResult, missedOutMsg, navigate]);

  const grandTotal = cart.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handlePlaceOrder = async () => {
    setErrorMsg('');
    setSubmitting(true);

    try {
      const res = await fetch(`${BACKEND_URL}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: JSON.stringify({
          restaurantId: cart.restaurantId,
          items: cart.items.map((item) => ({
            postedItemId: item.postedItemId,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (res.status === 409) {
        clearCart();
        setMissedOutMsg(data.error || 'This item is no longer available.');
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place order.');
      }

      clearCart();
      setOrderResult({
        orderCode: data.order_code,
        totalPrice: data.total_price,
      });
    } catch (err) {
      console.error('Order placement error:', err);
      setErrorMsg(err.message || 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Full-screen "You just missed out!" Confirmation
  if (missedOutMsg) {
    return (
      <main className="order-success-screen">
        <div className="order-success-card">
          <div className="order-missed-icon">
            <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>

          <h1 className="order-success-title">You just missed out!</h1>
          <p className="order-success-subtitle">
            <strong>{missedOutMsg}</strong>. Someone else reserved the last portion just before you.
          </p>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => navigate('/explore', { replace: true })}
          >
            Back to Explore
          </Button>
        </div>
      </main>
    );
  }

  // Full-screen Order Placed Confirmation
  if (orderResult) {
    return (
      <main className="order-success-screen">
        <div className="order-success-card">
          <div className="order-checkmark-wrapper">
            <svg className="order-checkmark-svg" viewBox="0 0 52 52">
              <circle className="order-checkmark-circle" cx="26" cy="26" r="24" fill="none" />
              <path className="order-checkmark-check" fill="none" d="M14 27l7 7 16-16" />
            </svg>
          </div>

          <h1 className="order-success-title">Order Placed!</h1>
          <p className="order-success-subtitle">
            Show this 6-digit pickup code at the restaurant counter during your pickup window.
          </p>

          <div className="order-code-box">
            <span className="order-code-label">PICKUP CODE</span>
            <span className="order-code-value">{orderResult.orderCode}</span>
          </div>

          <p className="order-success-total">
            Total Paid: <strong>{APP_CONFIG.currency}{Number(orderResult.totalPrice).toFixed(2)}</strong>
          </p>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => navigate('/explore', { replace: true })}
          >
            Back to Explore
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="place-order-page">
      <Container>
        <div className="place-order-wrapper">
          <button
            type="button"
            className="place-order-back-btn"
            onClick={() => navigate(-1)}
          >
            ← Back
          </button>

          <div className="place-order-card">
            <div className="place-order-header">
              <h1>Review Your Order</h1>
              <p>Verify your items and quantities before placing your reservation.</p>
            </div>

            {errorMsg && <div className="place-order-error">{errorMsg}</div>}

            <div className="place-order-items">
              {cart.items.map((item) => {
                const lineTotal = item.price * item.quantity;
                return (
                  <div key={item.postedItemId} className="place-order-row">
                    <div className="place-order-item-left">
                      <span
                        className={`po-veg-indicator ${item.isVeg ? 'is-veg' : 'is-non-veg'}`}
                        title={item.isVeg ? 'Veg' : 'Non-Veg'}
                      >
                        <span className="po-veg-dot" />
                      </span>
                      <div>
                        <h3 className="po-item-name">{item.name}</h3>
                        <p className="po-item-unit-price">
                          {APP_CONFIG.currency}{item.price} each
                        </p>
                      </div>
                    </div>

                    <div className="place-order-item-right">
                      <div className="po-stepper">
                        <button
                          type="button"
                          className="po-stepper-btn"
                          onClick={() => updateQuantity(item.postedItemId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="po-stepper-qty">{item.quantity}</span>
                        <button
                          type="button"
                          className="po-stepper-btn"
                          disabled={item.quantity >= item.maxQuantity}
                          onClick={() => updateQuantity(item.postedItemId, item.quantity + 1)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>

                      <div className="po-line-total">
                        {APP_CONFIG.currency}{lineTotal.toFixed(0)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="place-order-summary">
              <div className="place-order-grand-row">
                <span>Grand Total</span>
                <span className="place-order-grand-value">
                  {APP_CONFIG.currency}{grandTotal.toFixed(2)}
                </span>
              </div>

              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handlePlaceOrder}
                disabled={submitting || cart.items.length === 0}
              >
                {submitting ? 'Placing Order...' : 'Place Order'}
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </main>
  );
};
