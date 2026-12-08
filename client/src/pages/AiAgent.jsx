import React from 'react';
import { Container } from '../components/common/Container/Container';
import './Setup.css';

export const AiAgent = () => {
  return (
    <main className="setup-page">
      <Container>
        <div className="setup-wrapper">
          <div className="setup-header">
            <span className="setup-badge">Smart Assistant</span>
            <h1 className="setup-title">AI Agent</h1>
            <p className="setup-subtitle">
              Get AI-powered pricing suggestions and surplus forecasting for your kitchen.
            </p>
          </div>
          <div className="setup-panel">
            <div className="setup-placeholder">
              <h2>AI Agent Coming Soon</h2>
              <p>
                Your intelligent kitchen assistant for optimizing surplus pricing and pickup windows will appear here.
              </p>
            </div>
          </div>
        </div>
      </Container>
    </main>
  );
};
