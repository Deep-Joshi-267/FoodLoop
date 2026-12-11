import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Container } from '../components/common/Container/Container';
import { FloatingCart } from '../components/common/FloatingCart/FloatingCart';
import { MOCK_STORES } from '../data/mockStores';
import { StoreCard } from '../components/listings/StoreCard/StoreCard';
import { Pagination } from '../components/common/Pagination/Pagination';
import './Explore.css';

const BACKEND_URL = 'http://localhost:5000';

const CATEGORY_MAP = {
  all: 'All',
  desserts: 'Dessert',
  'ice-cream': 'Ice Cream',
  burger: 'Burger',
  fries: 'Fries',
  sandwich: 'Sandwich',
  pizza: 'Pizza',
  'cold-coffee': 'Cold Coffee',
  paratha: 'Paratha',
};

const FOOD_CATEGORIES = [
  {
    id: 'all',
    label: 'All',
    keywords: [],
    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'desserts',
    label: 'Desserts',
    keywords: ['pastry', 'croissant', 'dessert', 'truffle', 'macaron', 'bakery'],
    image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'ice-cream',
    label: 'Ice Cream',
    keywords: ['ice cream', 'gelato', 'sundae'],
    image: 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'burger',
    label: 'Burger',
    keywords: ['burger', 'patty'],
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'fries',
    label: 'Fries',
    keywords: ['fries', 'wedges'],
    image: 'https://images.unsplash.com/photo-1576107232684-1279f390859f?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'sandwich',
    label: 'Sandwich',
    keywords: ['sandwich', 'sub', 'salad'],
    image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'pizza',
    label: 'Pizza',
    keywords: ['pizza', 'slices', 'garlic bread'],
    image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'cold-coffee',
    label: 'Cold Coffee',
    keywords: ['coffee', 'juice', 'drink'],
    image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'paratha',
    label: 'Paratha',
    keywords: ['paratha', 'roti', 'indian'],
    image: 'https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=200&q=80',
  },
];

export const Explore = () => {
  const location = useLocation();
  const searchQuery = (new URLSearchParams(location.search).get('q') || '').trim().toLowerCase();

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [liveStores, setLiveStores] = useState([]);

  // Prevent authenticated customers from navigating back to Home.jsx or EnterDetails.jsx via Chrome Back button
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Fetch live posted stores from backend on mount & when tab/window regains focus
  const [page, setPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const EXPLORE_LIMIT = 15;

  useEffect(() => {
    let isMounted = true;
    const fetchLiveStores = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/posted-items?page=${page}&limit=${EXPLORE_LIMIT}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted && Array.isArray(data.stores)) {
            const formatted = data.stores.map((store) => ({
              ...store,
              showcaseImages: store.showcaseImages.map((img) =>
                img.startsWith('http') ? img : `${BACKEND_URL}${img}`
              ),
              items: store.items.map((item) => ({
                ...item,
                image: item.image.startsWith('http') ? item.image : `${BACKEND_URL}${item.image}`,
              })),
            }));
            setLiveStores(formatted);
            setTotalItems(data.total || 0);
          }
        }
      } catch (err) {
        console.error('Failed to fetch live stores:', err);
      }
    };

    fetchLiveStores();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchLiveStores();
      }
    };

    window.addEventListener('focus', fetchLiveStores);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      isMounted = false;
      window.removeEventListener('focus', fetchLiveStores);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const activeCategoryObj = FOOD_CATEGORIES.find((c) => c.id === selectedCategory);
  const allStores = [...liveStores, ...MOCK_STORES];

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedCategory]);

  const filteredStores = allStores.filter((store) => {
    const matchesCategory =
      selectedCategory === 'all' ||
      store.items.some(
        (item) =>
          item.category === selectedCategory ||
          item.category === CATEGORY_MAP[selectedCategory]
      );

    if (!matchesCategory) return false;
    if (!searchQuery) return true;

    const matchesStoreName = store.name.toLowerCase().includes(searchQuery);
    const matchesItem = store.items.some(
      (item) =>
        item.name.toLowerCase().includes(searchQuery) ||
        item.category.toLowerCase().includes(searchQuery)
    );
    return matchesStoreName || matchesItem;
  });

  return (
    <main className="explore-page">
      <FloatingCart />
      {/* Horizontal Category Strip */}
      <div className="category-strip-wrapper">
        <Container>
          <div className="category-strip" role="tablist" aria-label="Food Categories">
            {FOOD_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.id}
                className={`category-item ${selectedCategory === cat.id ? 'is-active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                <img src={cat.image} alt={cat.label} className="category-item-img" />
                <span className="category-item-label">{cat.label}</span>
              </button>
            ))}
          </div>
        </Container>
      </div>

      <Container>
        {/* Live Surplus Grid Header */}
        <div className="explore-deals-header">
          <h2 className="explore-deals-title">
            {selectedCategory === 'all'
              ? 'Available Surplus Meals for Pickup Today'
              : `${activeCategoryObj?.label} Deals`}
          </h2>
          <p className="explore-deals-subtitle">
            Reserve surplus baked goods and meals directly before collection deadlines.
          </p>
        </div>

        {/* Grid of Stores */}
        {filteredStores.length > 0 ? (
          <>
            <div className="explore-deals-grid">
              {(totalItems > 0
                ? filteredStores
                : filteredStores.slice((page - 1) * EXPLORE_LIMIT, page * EXPLORE_LIMIT)
              ).map((store) => (
                <StoreCard key={store.id} store={store} />
              ))}
            </div>
            <Pagination
              page={page}
              total={totalItems > 0 ? totalItems : filteredStores.length}
              limit={EXPLORE_LIMIT}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        ) : (
          <div className="explore-empty-state">
            <p>No kitchens with <strong>{activeCategoryObj?.label}</strong> surplus right now. Check back soon!</p>
          </div>
        )}
      </Container>
    </main>
  );
};
