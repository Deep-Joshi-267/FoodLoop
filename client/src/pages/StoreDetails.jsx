import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container } from '../components/common/Container/Container';
import { Toast } from '../components/common/Toast/Toast';
import { FloatingCart } from '../components/common/FloatingCart/FloatingCart';
import { Pagination } from '../components/common/Pagination/Pagination';
import { CountdownTimer } from '../components/listings/CountdownTimer/CountdownTimer';
import { useCart } from '../context/CartContext';
import { MOCK_STORES } from '../data/mockStores';
import { APP_CONFIG } from '../config/appConfig';
import './StoreDetails.css';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const StoreDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [toast, setToast] = useState(null);
  const [liveStore, setLiveStore] = useState(null);
  const [loading, setLoading] = useState(false);
  const { cart, addItem, updateQuantity } = useCart();

  const mockStore = MOCK_STORES.find((s) => s.id === id);

  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const STORE_LIMIT = 10;

  useEffect(() => {
    if (mockStore) return;
    let isMounted = true;
    setLoading(true);

    const fetchLiveStore = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/posted-items?restaurant_id=${encodeURIComponent(id)}&page=${page}&limit=${STORE_LIMIT}`);
        if (res.ok) {
          const data = await res.json();
          const found = (data.stores || []).find((s) => String(s.id) === String(id));
          if (isMounted && found) {
            setLiveStore({
              ...found,
              items: found.items.map((item) => ({
                ...item,
                image: item.image.startsWith('http') ? item.image : `${BACKEND_URL}${item.image}`,
              })),
            });
            setTotalItems(data.total || 0);
          }
        }
      } catch (err) {
        console.error('Failed to fetch store details:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchLiveStore();
    return () => {
      isMounted = false;
    };
  }, [id, mockStore, page]);

  const store = mockStore || liveStore;

  if (loading) {
    return (
      <main className="store-details-page">
        <Container>
          <div className="store-not-found">
            <p>Loading store details...</p>
          </div>
        </Container>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="store-details-page">
        <Container>
          <div className="store-not-found">
            <h2>Store not found</h2>
            <button className="store-back-btn" onClick={() => navigate('/explore')}>
              ← Back to Explore
            </button>
          </div>
        </Container>
      </main>
    );
  }

  const handleReserve = (item) => {
    const result = addItem(store.id, {
      postedItemId: item.id,
      name: item.name,
      price: item.discountedPrice,
      isVeg: item.isVeg,
      maxQuantity: item.availableQuantity ?? 1,
      imageUrl: item.image,
    });

    if (!result.ok) {
      setToast({ message: result.error, type: 'error' });
    }
  };

  return (
    <main className="store-details-page">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      <FloatingCart />

      <Container>
        <div className="store-details-wrapper">
          {/* Back button */}
          <button
            type="button"
            className="store-back-btn"
            onClick={() => navigate('/explore')}
          >
            ← Back to Explore
          </button>

          {/* White Card Container */}
          <div className="store-content-card">
            {/* Store Header */}
            <div className="store-header-card">
              <h1 className="store-header-name">{store.name}</h1>
              <div className="store-header-meta">
                <span>{store.distance}</span>
                <span>•</span>
                <span>{store.items.length} active surplus {store.items.length === 1 ? 'item' : 'items'}</span>
              </div>
            </div>

            {/* Surplus Menu List (Image 2 Style, sorted by soonest ending) */}
            <div className="store-items-list">
              {[...store.items]
                .sort((a, b) => new Date(a.pickupDeadline).getTime() - new Date(b.pickupDeadline).getTime())
                .slice(mockStore ? (page - 1) * STORE_LIMIT : 0, mockStore ? page * STORE_LIMIT : undefined)
                .map((item) => (
                <div key={item.id} className="menu-item-row">
                  {/* Left Side: Veg/Non-Veg, Name, Price, Description */}
                  <div className="menu-item-info">
                    <div className={`veg-indicator ${item.isVeg ? 'is-veg' : 'is-non-veg'}`} title={item.isVeg ? 'Veg' : 'Non-Veg'}>
                      <span className="veg-dot" />
                    </div>

                    <h3 className="menu-item-name">{item.name}</h3>

                    <div className="menu-item-pricing">
                      <span className="menu-item-discounted">
                        {APP_CONFIG.currency}{item.discountedPrice}
                      </span>
                      {item.originalPrice !== undefined && (
                        <span className="menu-item-original">
                          {APP_CONFIG.currency}{item.originalPrice}
                        </span>
                      )}
                    </div>

                    <p className="menu-item-desc">{item.description}</p>

                    <div className="menu-item-meta-row">
                      {item.pickupWindow && (
                        <span className="menu-item-window">{item.pickupWindow}</span>
                      )}
                      {item.pickupDeadline && (
                        <CountdownTimer deadlineIso={item.pickupDeadline} />
                      )}
                    </div>
                  </div>

                  {/* Right Side: Rounded Square Photo + Overlapping RESERVE / Stepper */}
                  <div className="menu-item-media">
                    {item.availableQuantity !== undefined && (
                      <span className="menu-item-qty">
                        {item.availableQuantity} left
                      </span>
                    )}
                    <img
                      src={item.image}
                      alt={item.name}
                      className="menu-item-img"
                      loading="lazy"
                    />
                    {(() => {
                      const cartItem =
                        cart.restaurantId === store.id
                          ? cart.items.find((i) => i.postedItemId === item.id)
                          : null;
                      const maxQty = item.availableQuantity ?? 1;

                      if (cartItem) {
                        return (
                          <div className="menu-item-stepper">
                            <button
                              type="button"
                              className="stepper-btn"
                              onClick={() => updateQuantity(item.id, cartItem.quantity - 1)}
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>
                            <span className="stepper-qty">{cartItem.quantity}</span>
                            <button
                              type="button"
                              className="stepper-btn"
                              disabled={cartItem.quantity >= maxQty}
                              onClick={() => updateQuantity(item.id, cartItem.quantity + 1)}
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        );
                      }

                      return (
                        <button
                          type="button"
                          className="menu-item-reserve-btn"
                          onClick={() => handleReserve(item)}
                        >
                          RESERVE
                        </button>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              page={page}
              total={mockStore ? store.items.length : totalItems}
              limit={STORE_LIMIT}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        </div>
      </Container>
    </main>
  );
};
