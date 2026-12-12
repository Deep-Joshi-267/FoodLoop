import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '../components/common/Container/Container';
import { Button } from '../components/common/Button/Button';
import { Modal } from '../components/common/Modal/Modal';
import { Toast } from '../components/common/Toast/Toast';
import { useAuth } from '../context/AuthContext';
import { APP_CONFIG } from '../config/appConfig';
import './OrderHistory.css';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const formatOrderDate = (isoString) => {
  const date = new Date(isoString);
  const datePart = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const timePart = date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
};

export const OrderHistory = () => {
  const { session } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState(null);

  const fetchOrders = useCallback(async () => {
    if (!session?.access_token) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/mine`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } catch (err) {
      console.error('Failed to fetch order history:', err);
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Scoped polling: every 6s only while tab is visible AND at least one order is still cancellable/active
  const hasPendingOrders = orders.some((o) => o.can_cancel);

  useEffect(() => {
    if (!hasPendingOrders || !session?.access_token) return;

    let intervalId = null;

    const startPolling = () => {
      if (intervalId) return;
      intervalId = setInterval(() => {
        if (document.visibilityState === 'visible') {
          fetchOrders();
        }
      }, 6000);
    };

    const stopPolling = () => {
      if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchOrders();
        startPolling();
      } else {
        stopPolling();
      }
    };

    if (document.visibilityState === 'visible') {
      startPolling();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [hasPendingOrders, session?.access_token, fetchOrders]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to cancel order.');
      }

      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === cancelTarget.id
            ? { ...ord, status: 'cancelled', can_cancel: false }
            : ord
        )
      );
      setToast({ message: 'Order cancelled and stock restored.', type: 'success' });
      setCancelTarget(null);
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <main className="order-history-page">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Container>
        <div className="order-history-wrapper">
          <div className="order-history-top">
            <button
              type="button"
              className="oh-back-btn"
              onClick={() => navigate('/explore')}
            >
              ← Back to Explore
            </button>
            <h1 className="order-history-title">Order History</h1>
          </div>

          {loading ? (
            <div className="oh-empty-card">
              <p>Loading your orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="oh-empty-card">
              <h2>No orders yet</h2>
              <p>You haven't reserved any surplus meals yet. Explore nearby deals to get started!</p>
              <Button variant="primary" size="md" onClick={() => navigate('/explore')}>
                Explore Deals
              </Button>
            </div>
          ) : (
            <div className="order-history-list">
              {orders.map((order) => (
                <div key={order.id} className="oh-card">
                  {/* Header: Square Restaurant Image + Name + Status Dot */}
                  <div className="oh-card-header">
                    <div className="oh-restaurant-info">
                      <img
                        src={
                          order.restaurant_image
                            ? order.restaurant_image.startsWith('http')
                              ? order.restaurant_image
                              : `${BACKEND_URL}${order.restaurant_image}`
                            : 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=200&q=80'
                        }
                        alt={order.restaurant_name}
                        className="oh-restaurant-img"
                      />
                      <div>
                        <h2 className="oh-restaurant-name">{order.restaurant_name}</h2>
                        <span className="oh-order-code">Code: {order.order_code}</span>
                      </div>
                    </div>

                    {(() => {
                      let statusLabel = 'Cancelled';
                      let statusClass = 'is-cancelled';
                      if (order.status === 'fulfilled') {
                        statusLabel = 'Fulfilled';
                        statusClass = 'is-fulfilled';
                      } else if (order.status === 'active') {
                        if (order.can_cancel === false) {
                          statusLabel = 'Expired';
                          statusClass = 'is-expired';
                        } else {
                          statusLabel = 'Active';
                          statusClass = 'is-active';
                        }
                      }
                      return (
                        <div className="oh-status-badge" title={statusLabel}>
                          <span className={`oh-status-dot ${statusClass}`} />
                        </div>
                      );
                    })()}
                  </div>

                  {/* Items List */}
                  <div className="oh-items-list">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="oh-item-line">
                        <span
                          className={`oh-veg-indicator ${item.is_veg ? 'is-veg' : 'is-non-veg'}`}
                          title={item.is_veg ? 'Veg' : 'Non-Veg'}
                        >
                          <span className="oh-veg-dot" />
                        </span>
                        <span className="oh-item-text">
                          {item.quantity} x {item.name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Dashed Divider */}
                  <div className="oh-dashed-divider" />

                  {/* Footer: Date/Time + Total Price + Cancel Button */}
                  <div className="oh-card-footer">
                    <div className="oh-meta-left">
                      <p className="oh-date">Order placed on {formatOrderDate(order.created_at)}</p>
                    </div>

                    <div className="oh-meta-right">
                      <span className="oh-total-price">
                        {APP_CONFIG.currency}{Number(order.total_price).toFixed(2)}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!order.can_cancel}
                        onClick={() => setCancelTarget(order)}
                      >
                        Cancel Order
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Container>

      {/* Cancel Confirmation Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        title="Cancel Order"
      >
        <div className="oh-cancel-modal-body">
          <p className="oh-cancel-modal-msg">
            Are you sure you want to cancel this order?
          </p>
          <div className="oh-cancel-modal-actions">
            <Button
              variant="outline"
              size="md"
              onClick={() => setCancelTarget(null)}
              disabled={cancelling}
            >
              Keep Order
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleConfirmCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelling...' : 'Yes, Cancel Order'}
            </Button>
          </div>
        </div>
      </Modal>
    </main>
  );
};
