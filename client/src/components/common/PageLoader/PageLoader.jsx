import React from 'react';
import './PageLoader.css';

export const PageLoader = () => {
  return (
    <div className="page-loader" role="status" aria-label="Loading">
      <div className="page-loader__spinner" />
    </div>
  );
};
