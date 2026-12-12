import React, { useState, useEffect } from 'react';
import { Container } from '../components/common/Container/Container';
import { Button } from '../components/common/Button/Button';
import { Modal } from '../components/common/Modal/Modal';
import { Toast } from '../components/common/Toast/Toast';
import { Pagination } from '../components/common/Pagination/Pagination';
import { useAuth } from '../context/AuthContext';
import { APP_CONFIG } from '../config/appConfig';
import './Setup.css';

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const CATEGORIES = [
  'Dessert',
  'Ice Cream',
  'Burger',
  'Fries',
  'Sandwich',
  'Pizza',
  'Cold Coffee',
  'Paratha',
  'Other',
];
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const formatTimePeriod = (startIso, endIso) => {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const now = new Date();

  const isToday =
    start.getDate() === now.getDate() &&
    start.getMonth() === now.getMonth() &&
    start.getFullYear() === now.getFullYear();

  const dateLabel = isToday
    ? 'Today'
    : start.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  const timeOpts = { hour: 'numeric', minute: '2-digit', hour12: true };
  const startTime = start.toLocaleTimeString('en-IN', timeOpts);
  const endTime = end.toLocaleTimeString('en-IN', timeOpts);

  return `${dateLabel}, ${startTime} – ${endTime}`;
};

const getStatusClass = (status) => {
  switch (status) {
    case 'ACTIVE':
      return 'status-badge--active';
    case 'SOLD OUT':
      return 'status-badge--sold-out';
    case 'DEACTIVATED':
    case 'CANCELLED':
      return 'status-badge--deactivated';
    case 'EXPIRED':
      return 'status-badge--expired';
    case 'FULFILLED':
      return 'status-badge--fulfilled';
    default:
      return '';
  }
};

const formatOrderDateTime = (isoString) => {
  const d = new Date(isoString);
  const datePart = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const timePart = d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
};

const getSearchableDateString = (isoString) => {
  const d = new Date(isoString);
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  const formatted = formatOrderDateTime(isoString);
  return isToday ? `today ${formatted}` : formatted;
};

const SETUP_DRAFT_KEY = 'foodloop_setup_draft';
const SETUP_VIEW_KEY = 'foodloop_setup_view';
const SETUP_LIMIT = 10;

const loadSetupDraft = () => {
  try {
    const raw = sessionStorage.getItem(SETUP_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const Setup = () => {
  const [activeTab, setActiveTab] = useState(() => {
    return sessionStorage.getItem('foodloop_setup_tab') || 'post';
  }); // 'post' | 'reserved'
  const [postView, setPostView] = useState(() => {
    return sessionStorage.getItem(SETUP_VIEW_KEY) || 'list';
  }); // 'list' | 'form'
  const { profile, session } = useAuth();

  useEffect(() => {
    sessionStorage.setItem('foodloop_setup_tab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    sessionStorage.setItem(SETUP_VIEW_KEY, postView);
  }, [postView]);

  // Page 1 state (Post Items)
  const [items, setItems] = useState([]);
  const [itemsPage, setItemsPage] = useState(1);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [loadingItems, setLoadingItems] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);
  const [showBackConfirm, setShowBackConfirm] = useState(false);

  // Reserved Items tab state
  const [receivedOrders, setReceivedOrders] = useState([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [reservedSearchInput, setReservedSearchInput] = useState('');
  const [debouncedReservedSearch, setDebouncedReservedSearch] = useState('');
  const [fulfillingId, setFulfillingId] = useState(null);

  // Page 2 form state (restored from sessionStorage draft if present)
  const initialDraft = loadSetupDraft();
  const [name, setName] = useState(() => initialDraft?.name || '');
  const [category, setCategory] = useState(() => initialDraft?.category || 'Dessert');
  const [description, setDescription] = useState(() => initialDraft?.description || '');
  const [price, setPrice] = useState(() => initialDraft?.price || '');
  const [availableQty, setAvailableQty] = useState(() => initialDraft?.availableQty || '');
  const [isVeg, setIsVeg] = useState(() => (initialDraft?.isVeg !== undefined ? initialDraft.isVeg : true));
  const [pickupStart, setPickupStart] = useState(() => initialDraft?.pickupStart || '');
  const [pickupEnd, setPickupEnd] = useState(() => initialDraft?.pickupEnd || '');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [generatingDesc, setGeneratingDesc] = useState(false);
  const [descAiError, setDescAiError] = useState('');

  const [toast, setToast] = useState(null);

  // Prevent authenticated restaurant owners from navigating back to Home.jsx or Information.jsx via Chrome Back button
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // 300ms debounce for client-side search (Post Items & Reserved Items)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedReservedSearch(reservedSearchInput.trim().toLowerCase());
    }, 300);
    return () => clearTimeout(timer);
  }, [reservedSearchInput]);

  useEffect(() => {
    if (postView !== 'form') return;
    try {
      sessionStorage.setItem(
        SETUP_DRAFT_KEY,
        JSON.stringify({
          name,
          category,
          description,
          price,
          availableQty,
          isVeg,
          pickupStart,
          pickupEnd,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [postView, name, category, description, price, availableQty, isVeg, pickupStart, pickupEnd]);

  const clearDraftAndForm = () => {
    sessionStorage.removeItem(SETUP_DRAFT_KEY);
    setName('');
    setCategory('Dessert');
    setDescription('');
    setPrice('');
    setAvailableQty('');
    setIsVeg(true);
    setPickupStart('');
    setPickupEnd('');
    setImageFile(null);
    setImagePreview('');
    setFormError('');
    setDescAiError('');
  };

  const fetchReceivedOrders = async (targetPage = ordersPage) => {
    if (!session?.access_token) return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/received?page=${targetPage}&limit=${SETUP_LIMIT}`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (res.ok) {
        const ordersData = await res.json();
        setReceivedOrders(ordersData.orders || []);
        setOrdersTotal(ordersData.total || 0);
      }
    } catch (err) {
      console.error('Failed to fetch received orders:', err);
    }
  };

  // Fetch owner's posted items & received orders
  useEffect(() => {
    let isMounted = true;
    const fetchOwnerData = async () => {
      if (!session?.access_token) {
        setLoadingItems(false);
        setLoadingOrders(false);
        return;
      }
      try {
        const [itemsRes, ordersRes] = await Promise.all([
          fetch(`${BACKEND_URL}/api/posted-items/mine?page=${itemsPage}&limit=${SETUP_LIMIT}`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }),
          fetch(`${BACKEND_URL}/api/orders/received?page=${ordersPage}&limit=${SETUP_LIMIT}`, {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }),
        ]);
        if (itemsRes.ok) {
          const data = await itemsRes.json();
          if (isMounted) {
            setItems(data.items || []);
            setItemsTotal(data.total || 0);
          }
        }
        if (ordersRes.ok) {
          const ordersData = await ordersRes.json();
          if (isMounted) {
            setReceivedOrders(ordersData.orders || []);
            setOrdersTotal(ordersData.total || 0);
          }
        }
      } catch (err) {
        console.error('Failed to fetch owner data:', err);
      } finally {
        if (isMounted) {
          setLoadingItems(false);
          setLoadingOrders(false);
        }
      }
    };
    fetchOwnerData();
    return () => {
      isMounted = false;
    };
  }, [session, itemsPage, ordersPage]);

  // Cleanup image preview URL
  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const filteredItems = debouncedSearch
    ? items.filter(
        (item) =>
          item.name.toLowerCase().includes(debouncedSearch) ||
          item.status.toLowerCase().includes(debouncedSearch)
      )
    : items;

  const filteredOrders = debouncedReservedSearch
    ? receivedOrders.filter((ord) => {
        const dateStr = getSearchableDateString(ord.created_at).toLowerCase();
        return (
          ord.customer_name.toLowerCase().includes(debouncedReservedSearch) ||
          ord.status.toLowerCase().includes(debouncedReservedSearch) ||
          ord.order_code.toLowerCase().includes(debouncedReservedSearch) ||
          dateStr.includes(debouncedReservedSearch)
        );
      })
    : receivedOrders;

  const handleFulfillOrder = async (orderId) => {
    setFulfillingId(orderId);
    try {
      const res = await fetch(`${BACKEND_URL}/api/orders/${orderId}/fulfill`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fulfill order.');
      }
      setReceivedOrders((prev) =>
        prev.map((ord) =>
          ord.id === orderId
            ? { ...ord, status: 'FULFILLED', can_fulfill: false }
            : ord
        )
      );
      setToast({ message: 'Order marked as fulfilled!', type: 'success' });
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    } finally {
      setFulfillingId(null);
    }
  };

  const handleDeactivateConfirm = async () => {
    if (!confirmTarget) return;
    setDeactivating(true);
    try {
      const res = await fetch(`${BACKEND_URL}/api/posted-items/${confirmTarget.id}/deactivate`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to deactivate item.');
      }
      setItems((prev) =>
        prev.map((it) => (it.id === confirmTarget.id ? data.item : it))
      );
      setToast({ message: 'Item deactivated successfully.', type: 'success' });
      setConfirmTarget(null);
    } catch (err) {
      setToast({ message: err.message, type: 'error' });
    } finally {
      setDeactivating(false);
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFormError('Unsupported image format. Please use JPEG, JPG, PNG, or WebP.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setFormError('Image size must be 5MB or less.');
      return;
    }

    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setFormError('');
  };

  const resetForm = () => {
    setName('');
    setCategory('Dessert');
    setDescription('');
    setPrice('');
    setAvailableQty('');
    setIsVeg(true);
    setPickupStart('');
    setPickupEnd('');
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview('');
    setFormError('');
  };

  const isFormComplete =
    name.trim().length > 0 &&
    category.length > 0 &&
    description.trim().length > 0 &&
    Number(price) > 0 &&
    parseInt(availableQty, 10) > 0 &&
    pickupStart.length > 0 &&
    pickupEnd.length > 0 &&
    Boolean(imageFile);

  const handlePostSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!isFormComplete) {
      setFormError('Please fill in all required fields and upload an item image.');
      return;
    }
    if (new Date(pickupEnd).getTime() <= new Date(pickupStart).getTime()) {
      setFormError('Pickup end time must be after pickup start time.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('category', category);
      formData.append('description', description.trim());
      formData.append('price', price);
      formData.append('total_quantity', availableQty);
      formData.append('is_veg', String(isVeg));
      formData.append('pickup_start', new Date(pickupStart).toISOString());
      formData.append('pickup_end', new Date(pickupEnd).toISOString());
      formData.append('image', imageFile);

      const res = await fetch(`${BACKEND_URL}/api/posted-items`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${session?.access_token}` },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to post item.');
      }

      setItems((prev) => [data.item, ...prev]);
      resetForm();
      clearDraftAndForm();
      setPostView('list');
      setToast({ message: 'Item posted successfully!', type: 'success' });
    } catch (err) {
      setFormError(err.message || 'An error occurred while posting item.');
    } finally {
      setSubmitting(false);
    }
  };

  const reservedCount = confirmTarget
    ? confirmTarget.total_quantity - confirmTarget.available_quantity
    : 0;

  return (
    <main className="setup-page">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <Container>
        <div className="setup-wrapper">
          <div className="setup-header">
            <span className="setup-badge">Merchant Dashboard</span>
            <h1 className="setup-title">
              {profile?.business_name || 'Your Kitchen'}
            </h1>
            <p className="setup-subtitle">
              Manage your daily surplus food listings and track customer pickup reservations.
            </p>
          </div>

          {/* Two-Tab Navigation */}
          <div className="setup-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'post'}
              className={`setup-tab ${activeTab === 'post' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('post')}
            >
              Post Items
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'reserved'}
              className={`setup-tab ${activeTab === 'reserved' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('reserved');
                fetchReceivedOrders();
              }}
            >
              Reserved Items
            </button>
          </div>

          {/* Tab Content */}
          <div className="setup-panel" role="tabpanel">
            {activeTab === 'post' ? (
              postView === 'list' ? (
                /* PAGE 1: List View */
                <div className="post-list-view">
                  <div className="post-list-header">
                    <div className="post-search-box">
                      <svg className="post-search-icon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#696969" strokeWidth="2">
                        <circle cx="9" cy="9" r="6" />
                        <path d="M13.5 13.5L18 18" strokeLinecap="round" />
                      </svg>
                      <input
                        type="text"
                        className="post-search-input"
                        placeholder="item name, status"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                      />
                    </div>

                    <Button variant="primary" size="md" onClick={() => setPostView('form')}>
                      + Post Item
                    </Button>
                  </div>

                  {loadingItems ? (
                    <div className="setup-placeholder">
                      <p>Loading your posted items...</p>
                    </div>
                  ) : items.length === 0 ? (
                    <div className="setup-placeholder">
                      <h2>You haven't posted any items yet</h2>
                      <p>Click "+ Post Item" above to list your first surplus food item.</p>
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <div className="setup-placeholder">
                      <p>No items match "{debouncedSearch}".</p>
                    </div>
                  ) : (
                    <div className="post-table-scroll">
                      <table className="post-items-table">
                        <thead>
                          <tr>
                            <th>Item Name</th>
                            <th>Total Qty</th>
                            <th>Now Avl</th>
                            <th>Price</th>
                            <th>Time Period</th>
                            <th>Status</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredItems.map((item) => (
                            <tr key={item.id}>
                              <td className="col-item-name">{item.name}</td>
                              <td>{item.total_quantity}</td>
                              <td>{item.available_quantity}</td>
                              <td>{APP_CONFIG.currency}{Number(item.price).toFixed(0)}</td>
                              <td className="col-time-period">
                                {formatTimePeriod(item.pickup_start, item.pickup_end)}
                              </td>
                              <td>
                                <span className={`status-badge ${getStatusClass(item.status)}`}>
                                  {item.status}
                                </span>
                              </td>
                              <td>
                                {item.status !== 'DEACTIVATED' ? (
                                  <button
                                    type="button"
                                    className="trash-action-btn"
                                    title="Deactivate item"
                                    aria-label={`Deactivate ${item.name}`}
                                    onClick={() => setConfirmTarget(item)}
                                  >
                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="3 6 5 6 21 6" />
                                      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                      <path d="M10 11v6M14 11v6" />
                                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                                    </svg>
                                  </button>
                                ) : (
                                  <span className="action-muted">—</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <Pagination
                        page={itemsPage}
                        total={itemsTotal}
                        limit={SETUP_LIMIT}
                        onPageChange={setItemsPage}
                      />
                    </div>
                  )}
                </div>
              ) : (
                /* PAGE 2: Post Item Form */
                <div className="post-form-view">
                  <div className="post-form-top">
                    <button
                      type="button"
                      className="post-back-btn"
                      onClick={() => {
                        const hasUnsaved =
                          name.trim() ||
                          description.trim() ||
                          price ||
                          availableQty ||
                          pickupStart ||
                          pickupEnd ||
                          imageFile;
                        if (hasUnsaved) {
                          setShowBackConfirm(true);
                          return;
                        }
                        resetForm();
                        clearDraftAndForm();
                        setPostView('list');
                      }}
                    >
                      ← Back to Items
                    </button>
                    <h2 className="post-form-title">Post a Surplus Item</h2>
                  </div>

                  {formError && <div className="post-form-error">{formError}</div>}

                  <form onSubmit={handlePostSubmit} className="post-item-form">
                    <div className="form-row-2">
                      <div className="form-field">
                        <label>Item Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Artisan Croissant Box"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label>Category *</label>
                        <select value={category} onChange={(e) => setCategory(e.target.value)}>
                          {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="form-field">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                        <label style={{ margin: 0 }}>Description *</label>
                        <button
                          type="button"
                          title="Generate description with AI"
                          disabled={generatingDesc}
                          onClick={async () => {
                            setDescAiError('');
                            if (!name.trim()) {
                              setDescAiError('Please enter an item name first.');
                              return;
                            }
                            setGeneratingDesc(true);
                            try {
                              const res = await fetch(`${API_URL}/api/ai-agent/generate-description`, {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${session?.access_token}`,
                                },
                                body: JSON.stringify({ item_name: name.trim() }),
                              });
                              const data = await res.json();
                              if (!res.ok) {
                                setDescAiError(data.error || 'Could not generate description.');
                                return;
                              }
                              setDescription(data.description || '');
                            } catch (err) {
                              console.error('AI generate description error:', err);
                              setDescAiError('Failed to generate description. Please try again.');
                            } finally {
                              setGeneratingDesc(false);
                            }
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.25rem 0.6rem',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: '#e23744',
                            background: '#fdebec',
                            border: '1px solid #f7cfd2',
                            borderRadius: '6px',
                            cursor: generatingDesc ? 'not-allowed' : 'pointer',
                            opacity: generatingDesc ? 0.65 : 1,
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z" />
                          </svg>
                          {generatingDesc ? 'Generating...' : 'AI Generate'}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        required
                        placeholder="Describe what's included in this surplus item..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                      {descAiError && (
                        <p style={{ color: '#e23744', fontSize: '0.8rem', margin: '0.35rem 0 0' }}>
                          {descAiError}
                        </p>
                      )}
                    </div>

                    <div className="form-row-3">
                      <div className="form-field">
                        <label>Price ({APP_CONFIG.currency}) *</label>
                        <input
                          type="number"
                          min="1"
                          step="0.01"
                          required
                          placeholder="e.g. 99"
                          value={price}
                          onChange={(e) => setPrice(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label>Available Qty *</label>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          placeholder="e.g. 10"
                          value={availableQty}
                          onChange={(e) => setAvailableQty(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label>Dietary Type *</label>
                        <div className="veg-radio-group">
                          <label className={`veg-radio-option ${isVeg ? 'is-selected' : ''}`}>
                            <input
                              type="radio"
                              name="is_veg"
                              checked={isVeg === true}
                              onChange={() => setIsVeg(true)}
                            />
                            <span>Veg</span>
                          </label>
                          <label className={`veg-radio-option ${!isVeg ? 'is-selected' : ''}`}>
                            <input
                              type="radio"
                              name="is_veg"
                              checked={isVeg === false}
                              onChange={() => setIsVeg(false)}
                            />
                            <span>Non-Veg</span>
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="form-row-2">
                      <div className="form-field">
                        <label>Pickup Start *</label>
                        <input
                          type="datetime-local"
                          required
                          value={pickupStart}
                          onChange={(e) => setPickupStart(e.target.value)}
                        />
                      </div>

                      <div className="form-field">
                        <label>Pickup End *</label>
                        <input
                          type="datetime-local"
                          required
                          value={pickupEnd}
                          onChange={(e) => setPickupEnd(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="form-field">
                      <label>Item Image (JPEG, JPG, PNG, WebP — max 5MB) *</label>
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={handleImageChange}
                      />
                      {imagePreview && (
                        <div className="post-image-preview">
                          <img src={imagePreview} alt="Item preview" />
                        </div>
                      )}
                    </div>

                    <div className="post-form-submit">
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        type="submit"
                        disabled={submitting || !isFormComplete}
                      >
                        {submitting ? 'Posting Item...' : 'Post Item'}
                      </Button>
                    </div>
                  </form>
                </div>
              )
            ) : (
              /* Reserved Items Tab */
              <div className="post-list-view">
                <div className="post-list-header">
                  <div className="post-search-box">
                    <svg className="post-search-icon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#696969" strokeWidth="2">
                      <circle cx="9" cy="9" r="6" />
                      <path d="M13.5 13.5L18 18" strokeLinecap="round" />
                    </svg>
                    <input
                      type="text"
                      className="post-search-input"
                      placeholder="customer name, status, date, code"
                      value={reservedSearchInput}
                      onChange={(e) => setReservedSearchInput(e.target.value)}
                    />
                  </div>
                </div>

                {loadingOrders ? (
                  <div className="setup-placeholder">
                    <p>Loading reservations...</p>
                  </div>
                ) : receivedOrders.length === 0 ? (
                  <div className="setup-placeholder">
                    <h2>No reservations yet.</h2>
                    <p>Customer reservations for your posted items will appear here.</p>
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="setup-placeholder">
                    <p>No reservations match "{debouncedReservedSearch}".</p>
                  </div>
                ) : (
                  <div className="post-table-scroll">
                    <table className="post-items-table">
                      <thead>
                        <tr>
                          <th>Customer Name</th>
                          <th>Phone</th>
                          <th>Items</th>
                          <th>Total</th>
                          <th>Code</th>
                          <th>Date / Time</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredOrders.map((ord) => (
                          <tr key={ord.id}>
                            <td className="col-item-name">{ord.customer_name}</td>
                            <td>{ord.customer_phone}</td>
                            <td>
                              <div className="reserved-items-cell">
                                {ord.items.map((it, idx) => (
                                  <div key={idx} className="reserved-item-line">
                                    {it.quantity} × {it.name} ({APP_CONFIG.currency}{it.price_per_unit})
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="col-item-name">
                              {APP_CONFIG.currency}{Number(ord.total_price).toFixed(2)}
                            </td>
                            <td>
                              <span className="reserved-code-pill">{ord.order_code}</span>
                            </td>
                            <td className="col-time-period">
                              {formatOrderDateTime(ord.created_at)}
                            </td>
                            <td>
                              <span className={`status-badge ${getStatusClass(ord.status)}`}>
                                {ord.status}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="fulfill-tick-btn"
                                disabled={!ord.can_fulfill || fulfillingId === ord.id}
                                onClick={() => handleFulfillOrder(ord.id)}
                                title={ord.can_fulfill ? 'Mark as Fulfilled' : 'Cannot fulfill'}
                                aria-label={`Fulfill order ${ord.order_code}`}
                              >
                                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M4 10.5l4 4 8-8" />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Pagination
                      page={ordersPage}
                      total={ordersTotal}
                      limit={SETUP_LIMIT}
                      onPageChange={setOrdersPage}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Container>

      {/* Deactivate Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmTarget)}
        onClose={() => !deactivating && setConfirmTarget(null)}
        title="Remove Item from Explore"
      >
        <div className="deactivate-modal-body">
          <p className="deactivate-modal-msg">
            {reservedCount > 0
              ? `This item has ${reservedCount} active reserved units. Removing it will prevent new reservations, but existing customer reservations will remain valid.`
              : 'Remove this item from Explore?'}
          </p>
          <div className="deactivate-modal-actions">
            <Button
              variant="outline"
              size="md"
              onClick={() => setConfirmTarget(null)}
              disabled={deactivating}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handleDeactivateConfirm}
              disabled={deactivating}
            >
              {deactivating ? 'Removing...' : 'Confirm Remove'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showBackConfirm}
        onClose={() => setShowBackConfirm(false)}
        title="Unsaved Changes"
      >
        <div className="deactivate-modal-body">
          <p className="deactivate-modal-msg">
            You have unsaved changes — are you sure you want to go back?
          </p>
          <div className="deactivate-modal-actions">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setShowBackConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setShowBackConfirm(false);
                resetForm();
                clearDraftAndForm();
                setPostView('list');
              }}
            >
              Go Back
            </Button>
          </div>
        </div>
      </Modal>
    </main>
  );
};
