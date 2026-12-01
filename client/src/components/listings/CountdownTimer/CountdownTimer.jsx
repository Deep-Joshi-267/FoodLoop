import React from 'react';
import { useCountdown } from '../../../hooks/useCountdown';
import './CountdownTimer.css';

const FlameIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  </svg>
);

const ClockIcon = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

export const CountdownTimer = ({ deadlineIso }) => {
  const { hours, minutes, seconds, isUrgent, isExpired } = useCountdown(deadlineIso);

  if (isExpired) {
    return (
      <div className="countdown-timer countdown-timer--expired">
        <span className="countdown-timer__icon"><ClockIcon /></span>
        <span>Pickup Expired</span>
      </div>
    );
  }

  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className={`countdown-timer ${isUrgent ? 'countdown-timer--urgent' : ''}`}>
      <span className="countdown-timer__icon">{isUrgent ? <FlameIcon /> : <ClockIcon />}</span>
      <span className="countdown-timer__text">
        Ends in{' '}
        <strong>
          {hours > 0 ? `${pad(hours)}:` : ''}
          {pad(minutes)}:{pad(seconds)}
        </strong>
      </span>
    </div>
  );
};
