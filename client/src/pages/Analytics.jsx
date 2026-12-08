import React from 'react';
import { Container } from '../components/common/Container/Container';
import './Setup.css';

export const Analytics = () => {
  return (
    <main className="setup-page">
      <Container>
        <div className="setup-wrapper">
          <div className="setup-header">
            <span className="setup-badge">Merchant Analytics</span>
            <h1 className="setup-title">Analytics</h1>
            <p className="setup-subtitle">
              Track your surplus food sales, revenue recovered, and waste prevented.
            </p>
          </div>
          <div className="setup-panel">
            <div className="setup-placeholder">
              <h2>Analytics Dashboard Coming Soon</h2>
              <p>
                Detailed charts and insights on your daily surplus listings and fulfilled orders will appear here.
              </p>
            </div>
          </div>
        </div>
      </Container>
    </main>
  );
};
