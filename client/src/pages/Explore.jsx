import React, { useState, useEffect } from 'react';
import { Container } from '../components/common/Container/Container';
import { MOCK_DEALS } from '../data/mockDeals';
import { DealCard } from '../components/listings/DealCard/DealCard';
import './Explore.css';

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
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Prevent authenticated customers from navigating back to Home.jsx or EnterDetails.jsx via Chrome Back button
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const activeCategoryObj = FOOD_CATEGORIES.find((c) => c.id === selectedCategory);

  const filteredDeals =
    selectedCategory === 'all'
      ? MOCK_DEALS
      : MOCK_DEALS.filter((deal) => {
          const text = `${deal.itemName} ${deal.businessCategory} ${deal.description}`.toLowerCase();
          return activeCategoryObj?.keywords.some((kw) => text.includes(kw));
        });

  return (
    <main className="explore-page">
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

        {/* Grid of Deals */}
        {filteredDeals.length > 0 ? (
          <div className="explore-deals-grid">
            {filteredDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} />
            ))}
          </div>
        ) : (
          <div className="explore-empty-state">
            <p>No surplus deals available in <strong>{activeCategoryObj?.label}</strong> right now. Check back soon!</p>
          </div>
        )}
      </Container>
    </main>
  );
};
