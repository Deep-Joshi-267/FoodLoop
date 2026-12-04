import React, { useState, useEffect } from 'react';
import { Container } from '../components/common/Container/Container';
import { useAuth } from '../context/AuthContext';
import './Setup.css';

export const Setup = () => {
  const [activeTab, setActiveTab] = useState('post'); // 'post' | 'reserved'
  const { profile } = useAuth();

  // Prevent authenticated restaurant owners from navigating back to Home.jsx or Information.jsx via Chrome Back button
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);
    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return (
    <main className="setup-page">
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
              onClick={() => setActiveTab('reserved')}
            >
              Reserved Items
            </button>
          </div>

          {/* Tab Content */}
          <div className="setup-panel" role="tabpanel">
            {activeTab === 'post' ? (
              <div className="setup-placeholder">
                <h2>Post Surplus Items</h2>
                <p>
                  Item listing form coming soon. You will be able to add surplus food items,
                  discounted prices, quantities, and pickup windows here.
                </p>
              </div>
            ) : (
              <div className="setup-placeholder">
                <h2>Reserved Items</h2>
                <p>
                  Customer reservations coming soon. You will be able to view incoming
                  reservations and verify pickup codes here.
                </p>
              </div>
            )}
          </div>
        </div>
      </Container>
    </main>
  );
};
