import React, { useEffect } from 'react';
import './Toast.css';

export const Toast = ({ message, type = 'success', onClose, duration = 6000 }) => {
  useEffect(() => {
    if (!message || !onClose) return;
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [message, onClose, duration]);

  if (!message) return null;

  return (
    <div className={`toast-notification toast--${type}`} role="alert">
      <span className="toast-icon">
        {type === 'success' ? (
          <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 10.5l4 4 8-8" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="10" cy="10" r="8" />
            <line x1="10" y1="6" x2="10" y2="10" />
            <line x1="10" y1="14" x2="10.01" y2="14" />
          </svg>
        )}
      </span>
      <span className="toast-message">{message}</span>
      {onClose && (
        <button className="toast-close" onClick={onClose} aria-label="Close notification">
          &times;
        </button>
      )}
    </div>
  );
};
