import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Style, Avatar } from '@dicebear/core';
import definition from '@dicebear/styles/glyphs.json';
import { Container } from '../../common/Container/Container';
import { Button } from '../../common/Button/Button';
import { useAuth } from '../../../context/AuthContext';
import { useRequireAuth } from '../../../hooks/useRequireAuth';
import './Navbar.css';

// Initialize DiceBear glyphs style
const glyphsStyle = new Style(definition);

export const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState('Indiranagar, Bengaluru');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState({ items: [], restaurants: [] });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionsFetched, setSuggestionsFetched] = useState(false);
  const { user, profile, session, signOut } = useAuth();
  const { requireAuth } = useRequireAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);
  const searchWrapperRef = useRef(null);

  // Close profile dropdown & search suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsProfileDropdownOpen(false);
      }
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Determine user role & onboarding status
  const isCustomer = user && (profile?.role === 'customer' || user?.user_metadata?.role === 'customer' || !profile?.role);
  const isRestaurantOwner = user && (profile?.role === 'restaurant_owner' || user?.user_metadata?.role === 'restaurant_owner');
  const hasCompletedDetails = Boolean(profile?.phone && profile?.address);
  const hasCompletedPartnerDetails = Boolean(profile?.business_name && profile?.phone && profile?.address);

  // Smart logo destination
  const logoDestination = !user
    ? '/'
    : isRestaurantOwner
    ? (hasCompletedPartnerDetails ? '/setup' : '/information')
    : hasCompletedDetails
    ? '/explore'
    : '/enter-details';

  // Generate deterministic Glyphs DiceBear avatar using user.id as seed
  const avatarDataUri = useMemo(() => {
    if (!user) return null;
    try {
      const avatar = new Avatar(glyphsStyle, {
        seed: user.id || user.email || 'FoodLoopCustomer',
        size: 40,
      });
      const svg = avatar.toString();
      return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
    } catch (e) {
      console.error('Failed to generate avatar:', e);
      return null;
    }
  }, [user]);

  const handleLocationClick = () => {
    requireAuth(() => {
      const newLoc = prompt('Change delivery / pickup location:', selectedLocation);
      if (newLoc) setSelectedLocation(newLoc);
    }, 'Sign in to save and manage your addresses.');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    requireAuth(() => {
      navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
    }, 'Sign in to search surplus inventory across partner kitchens.');
  };

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (!value.trim()) {
      setSuggestions({ items: [], restaurants: [] });
      setShowSuggestions(false);
      setSuggestionsFetched(false);
    }
    if (location.pathname === '/explore') {
      const trimmed = value.trim();
      navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore', { replace: true });
    }
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed || !session?.access_token) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        const res = await fetch(`${apiUrl}/api/search/suggestions?q=${encodeURIComponent(trimmed)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setSuggestions({
            items: Array.isArray(data.items) ? data.items : [],
            restaurants: Array.isArray(data.restaurants) ? data.restaurants : [],
          });
          setSuggestionsFetched(true);
          setShowSuggestions(true);
        }
      } catch (err) {
        console.error('Failed to fetch search suggestions:', err);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, session?.access_token]);

  const handleBrowseClick = () => {
    const dealsSection = document.getElementById('featured-deals');
    if (dealsSection) {
      dealsSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // "Partner with us" always triggers authentication with role = 'restaurant_owner'
  const handlePartnerWithUsClick = () => {
    if (user) {
      window.location.pathname = '/information';
    } else {
      requireAuth(null, 'Register or sign in to your merchant dashboard to list surplus.', 'restaurant_owner');
    }
  };

  // "Sign In" always triggers authentication with role = 'customer'
  const handleSignInClick = () => {
    requireAuth(null, 'Sign in or register as a customer to reserve surplus food.', 'customer');
  };

  const userDashboardLink = isRestaurantOwner ? '/information' : '/enter-details';

  return (
    <>
    <header className="navbar-header">
      <Container className="navbar-container">
        {/* Left: Professional Tech Logo & Location (Location hidden for logged-in customers) */}
        <div className="navbar-left">
          <Link to={logoDestination} className="navbar-brand">
            <svg className="navbar-logo-symbol" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="32" height="32" rx="8" fill="#E23744" />
              <path
                d="M16 8C11.5817 8 8 11.5817 8 16C8 18.23 8.91 20.25 10.38 21.71L12.5 19.59C11.57 18.66 11 17.4 11 16C11 13.24 13.24 11 16 11H19.59L17.79 9.21L19.21 7.79L23.41 12L19.21 16.21L17.79 14.79L19.59 13H16V13ZM16 24C20.4183 24 24 20.4183 24 16C24 13.77 23.09 11.75 21.62 10.29L19.5 12.41C20.43 13.34 21 14.6 21 16C21 18.76 18.76 21 16 21H12.41L14.21 22.79L12.79 24.21L8.59 20L12.79 15.79L14.21 17.21L12.41 19H16V24Z"
                fill="#FFFFFF"
              />
            </svg>
            <span className="navbar-brand-name">
              food<span className="navbar-brand-loop">loop</span>
            </span>
          </Link>

          {/* Location Selector: Hidden when logged in */}
          {!user && (
            <button className="navbar-location-blinkit" onClick={handleLocationClick} type="button">
              <div className="location-text-group">
                <span className="location-title">Pickup at</span>
                <div className="location-sub-group">
                  <span className="location-value">{selectedLocation}</span>
                  <svg className="location-chevron" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 6l4 4 4-4" />
                  </svg>
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Center: Clean Search Bar (hidden for restaurant owners) OR Merchant Nav (post-onboarding) */}
        {!isRestaurantOwner ? (
          <div className="navbar-search-wrapper" ref={searchWrapperRef}>
            <form className="navbar-search-clean" onSubmit={handleSearchSubmit}>
              <svg className="search-icon" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="#696969" strokeWidth="2">
                <circle cx="9" cy="9" r="6" />
                <path d="M13.5 13.5L18 18" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                className="search-input"
                placeholder="Search for surplus bakery, meals, or nearby restaurants"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim() && suggestionsFetched) {
                    setShowSuggestions(true);
                  }
                }}
              />
            </form>

            {showSuggestions && searchQuery.trim() && (
              <div className="navbar-search-dropdown">
                {suggestions.items.length === 0 && suggestions.restaurants.length === 0 ? (
                  <div className="search-dropdown-empty">
                    No results found for &lsquo;{searchQuery.trim()}&rsquo;
                  </div>
                ) : (
                  <>
                    {suggestions.items.length > 0 && (
                      <div className="search-dropdown-section">
                        <div className="search-dropdown-label">Items</div>
                        {suggestions.items.map((itemName) => (
                          <button
                            key={itemName}
                            type="button"
                            className="search-dropdown-item"
                            onClick={() => {
                              setSearchQuery(itemName);
                              setShowSuggestions(false);
                              navigate(`/explore?q=${encodeURIComponent(itemName)}`);
                            }}
                          >
                            {itemName}
                          </button>
                        ))}
                      </div>
                    )}
                    {suggestions.restaurants.length > 0 && (
                      <div className="search-dropdown-section">
                        <div className="search-dropdown-label">Restaurants</div>
                        {suggestions.restaurants.map((rest) => (
                          <button
                            key={rest.id}
                            type="button"
                            className="search-dropdown-item"
                            onClick={() => {
                              setSearchQuery(rest.name);
                              setShowSuggestions(false);
                              navigate(`/store/${rest.id}`);
                            }}
                          >
                            {rest.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        ) : location.pathname !== '/information' ? (
          <nav className="navbar-merchant-nav" aria-label="Merchant Navigation">
            <Link
              to="/analytics"
              className={`merchant-nav-link ${location.pathname === '/analytics' ? 'is-active' : ''}`}
            >
              Analytics
            </Link>
            <Link
              to="/setup"
              className={`merchant-nav-link ${location.pathname === '/setup' ? 'is-active' : ''}`}
            >
              Items
            </Link>
            <Link
              to="/ai-agent"
              className={`merchant-nav-link ${location.pathname === '/ai-agent' ? 'is-active' : ''}`}
            >
              AI Agent
            </Link>
          </nav>
        ) : null}

        {/* Right Section */}
        <div className="navbar-right">
          {/* "Partner with us" is hidden when logged in */}
          {!user && (
            <button className="navbar-partner-btn" onClick={handlePartnerWithUsClick} type="button">
              Partner with us
            </button>
          )}

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {/* Order History Icon (Customer only) */}
              {isCustomer && (
                <button
                  type="button"
                  className="navbar-history-btn"
                  onClick={() => navigate('/order-history')}
                  title="Order History"
                  aria-label="Order History"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                    <path d="M12 7v5l4 2" />
                  </svg>
                </button>
              )}

              {/* Profile Avatar with Dropdown (DiceBear Glyphs) */}
              <div className="navbar-profile-wrapper" ref={dropdownRef}>
                <button
                  type="button"
                  className="navbar-avatar-btn"
                  onClick={() => setIsProfileDropdownOpen((prev) => !prev)}
                  title="View Profile"
                  aria-expanded={isProfileDropdownOpen}
                >
                  <img
                    src={avatarDataUri}
                    alt="Avatar"
                    className="navbar-avatar-img"
                  />
                </button>

                {isProfileDropdownOpen && (
                  <div className="navbar-profile-dropdown">
                    <div className="profile-dropdown-header">
                      <p className="profile-dropdown-name">
                        {profile?.full_name || user?.user_metadata?.full_name || 'Customer'}
                      </p>
                      <p className="profile-dropdown-email">{user.email}</p>
                    </div>

                    <div className="profile-dropdown-details">
                      {isRestaurantOwner && (
                        <div className="profile-detail-row">
                          <span className="profile-detail-label">Business:</span>
                          <span className="profile-detail-value">
                            {profile?.business_name || 'Not added'}
                          </span>
                        </div>
                      )}
                      <div className="profile-detail-row">
                        <span className="profile-detail-label">Phone:</span>
                        <span className="profile-detail-value">
                          {profile?.phone ? `+91 ${profile.phone}` : 'Not added'}
                        </span>
                      </div>
                      <div className="profile-detail-row">
                        <span className="profile-detail-label">Address:</span>
                        <span className="profile-detail-value">
                          {profile?.address || 'Not added'}
                        </span>
                      </div>
                    </div>

                    <div className="profile-dropdown-actions">
                      <Button
                        variant="primary"
                        size="sm"
                        fullWidth
                        onClick={() => {
                          setIsProfileDropdownOpen(false);
                          navigate(userDashboardLink);
                        }}
                      >
                        Edit Details
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <Button variant="outline" size="sm" onClick={signOut}>
                Sign Out
              </Button>
            </div>
          ) : (
            <Button variant="primary" size="md" onClick={handleSignInClick}>
              Sign In
            </Button>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          className={`navbar-hamburger ${isMobileMenuOpen ? 'is-active' : ''}`}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="Toggle menu"
        >
          <span className="bar" />
          <span className="bar" />
          <span className="bar" />
        </button>
      </Container>

      {/* Mobile Drawer */}
      <div className={`navbar-mobile-drawer ${isMobileMenuOpen ? 'is-open' : ''}`}>
        {!user && (
          <button className="navbar-location-blinkit navbar-location-mobile" onClick={handleLocationClick}>
            <div className="location-text-group">
              <span className="location-title">Pickup location</span>
              <span className="location-value">{selectedLocation}</span>
            </div>
          </button>
        )}

        <div className="mobile-links">
          {!isRestaurantOwner && (
            <button className="mobile-link" onClick={() => { setIsMobileMenuOpen(false); handleBrowseClick(); }}>
              Browse Deals
            </button>
          )}
          {isRestaurantOwner && location.pathname !== '/information' && (
            <>
              <Link to="/analytics" className="mobile-link" onClick={() => setIsMobileMenuOpen(false)}>
                Analytics
              </Link>
              <Link to="/setup" className="mobile-link" onClick={() => setIsMobileMenuOpen(false)}>
                Items
              </Link>
              <Link to="/ai-agent" className="mobile-link" onClick={() => setIsMobileMenuOpen(false)}>
                AI Agent
              </Link>
            </>
          )}
          {isCustomer && (
            <button
              className="mobile-link"
              onClick={() => {
                setIsMobileMenuOpen(false);
                navigate('/order-history');
              }}
            >
              Order History
            </button>
          )}
          {!user && (
            <button className="mobile-link" onClick={() => { setIsMobileMenuOpen(false); handlePartnerWithUsClick(); }}>
              Partner With Us
            </button>
          )}
        </div>

        {user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <Link
              to={userDashboardLink}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 0',
                borderBottom: '1px solid #F0F0F0',
                fontWeight: '600',
              }}
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <img
                src={avatarDataUri}
                alt="Avatar"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  border: '2px solid #E23744',
                }}
              />
              <span>{user.email}</span>
            </Link>
            <Button variant="outline" size="md" fullWidth onClick={() => { setIsMobileMenuOpen(false); signOut(); }}>
              Sign Out
            </Button>
          </div>
        ) : (
          <Button variant="primary" size="md" fullWidth onClick={() => { setIsMobileMenuOpen(false); handleSignInClick(); }}>
            Sign In / Register
          </Button>
        )}
      </div>
    </header>

    {!isRestaurantOwner && (
      <div className="navbar-mobile-search-row">
        <div className="navbar-search-wrapper navbar-search-wrapper--mobile">
          <form className="navbar-search-clean" onSubmit={handleSearchSubmit}>
            <svg className="search-icon" viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="#696969" strokeWidth="2">
              <circle cx="9" cy="9" r="6" />
              <path d="M13.5 13.5L18 18" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              className="search-input"
              placeholder="Search for surplus bakery, meals, or nearby restaurants"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              onFocus={() => {
                if (searchQuery.trim() && suggestionsFetched) {
                  setShowSuggestions(true);
                }
              }}
            />
          </form>

          {showSuggestions && searchQuery.trim() && (
            <div className="navbar-search-dropdown">
              {suggestions.items.length === 0 && suggestions.restaurants.length === 0 ? (
                <div className="search-dropdown-empty">
                  No results found for &lsquo;{searchQuery.trim()}&rsquo;
                </div>
              ) : (
                <>
                  {suggestions.items.length > 0 && (
                    <div className="search-dropdown-section">
                      <div className="search-dropdown-label">Items</div>
                      {suggestions.items.map((itemName) => (
                        <button
                          key={itemName}
                          type="button"
                          className="search-dropdown-item"
                          onClick={() => {
                            setSearchQuery(itemName);
                            setShowSuggestions(false);
                            navigate(`/explore?q=${encodeURIComponent(itemName)}`);
                          }}
                        >
                          {itemName}
                        </button>
                      ))}
                    </div>
                  )}
                  {suggestions.restaurants.length > 0 && (
                    <div className="search-dropdown-section">
                      <div className="search-dropdown-label">Restaurants</div>
                      {suggestions.restaurants.map((rest) => (
                        <button
                          key={rest.id}
                          type="button"
                          className="search-dropdown-item"
                          onClick={() => {
                            setSearchQuery(rest.name);
                            setShowSuggestions(false);
                            navigate(`/store/${rest.id}`);
                          }}
                        >
                          {rest.name}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
};
