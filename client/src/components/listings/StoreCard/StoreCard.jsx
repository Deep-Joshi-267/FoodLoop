import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './StoreCard.css';

export const StoreCard = ({ store }) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const navigate = useNavigate();
  const images = store.showcaseImages || [];

  // Auto-advance carousel; resets timer whenever activeIndex changes (including manual dot click)
  useEffect(() => {
    if (images.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % images.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [activeIndex, images.length]);

  const handleDotClick = (e, idx) => {
    e.stopPropagation(); // Prevent triggering card navigation
    setActiveIndex(idx);
  };

  const handleCardClick = () => {
    navigate(`/store/${store.id}`);
  };

  return (
    <div
      className="store-card"
      onClick={handleCardClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') handleCardClick();
      }}
    >
      {/* Image Carousel */}
      <div className="store-card__media">
        <div
          className="store-card__track"
          style={{ transform: `translateX(-${activeIndex * 100}%)` }}
        >
          {images.map((src, idx) => (
            <img
              key={idx}
              src={src}
              alt={`${store.name} item ${idx + 1}`}
              className="store-card__image"
              loading="lazy"
            />
          ))}
        </div>

        {/* Clickable Indicator Dots */}
        {images.length > 1 && (
          <div className="store-card__dots">
            {images.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`store-card__dot ${idx === activeIndex ? 'is-active' : ''}`}
                onClick={(e) => handleDotClick(e, idx)}
                aria-label={`View image ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Card Details */}
      <div className="store-card__content">
        <div className="store-card__header">
          <h3 className="store-card__name">{store.name}</h3>
          <span className="store-card__distance">{store.distance}</span>
        </div>
        <p className="store-card__deals-count">
          {store.items.length} {store.items.length === 1 ? 'active surplus deal' : 'active surplus deals'}
        </p>
      </div>
    </div>
  );
};
