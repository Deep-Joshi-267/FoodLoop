import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { Navbar } from './components/layout/Navbar/Navbar';
import { Footer } from './components/layout/Footer/Footer';
import { AuthModal } from './components/auth/AuthModal/AuthModal';
import { PageLoader } from './components/common/PageLoader/PageLoader';
import { Home } from './pages/Home';
import { EnterDetails } from './pages/EnterDetails';
import { Information } from './pages/Information';
import { Explore } from './pages/Explore';
import { StoreDetails } from './pages/StoreDetails';
import { Setup } from './pages/Setup';
import { PlaceOrder } from './pages/PlaceOrder';
import { OrderHistory } from './pages/OrderHistory';
import { Analytics } from './pages/Analytics';
import { AiAgent } from './pages/AiAgent';

const HomeRoute = () => {
  const { user, profile, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) {
    const role = profile?.role || user?.user_metadata?.role || 'customer';
    if (role === 'restaurant_owner') {
      if (profile?.business_name && profile?.phone && profile?.address) {
        return <Navigate to="/setup" replace />;
      }
      return <Navigate to="/information" replace />;
    }
    if (profile?.phone && profile?.address) {
      return <Navigate to="/explore" replace />;
    }
    return <Navigate to="/enter-details" replace />;
  }
  return <Home />;
};

const ProtectedRoute = ({ children, allowedRole, requireCompleteProfile = true }) => {
  const { user, profile, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) {
    return <Navigate to="/" replace />;
  }

  const userRole = profile?.role || user?.user_metadata?.role || 'customer';
  if (allowedRole && userRole !== allowedRole) {
    if (userRole === 'restaurant_owner') {
      if (profile?.business_name && profile?.phone && profile?.address) {
        return <Navigate to="/setup" replace />;
      }
      return <Navigate to="/information" replace />;
    }
    if (profile?.phone && profile?.address) {
      return <Navigate to="/explore" replace />;
    }
    return <Navigate to="/enter-details" replace />;
  }

  if (
    userRole === 'customer' &&
    requireCompleteProfile &&
    !(profile?.full_name?.trim() && profile?.phone?.trim() && profile?.address?.trim())
  ) {
    return <Navigate to="/enter-details" replace />;
  }

  return children;
};

export const App = () => {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <div className="app-root">
            <Navbar />
            <Routes>
              <Route path="/" element={<HomeRoute />} />
              <Route
                path="/enter-details"
                element={
                  <ProtectedRoute allowedRole="customer" requireCompleteProfile={false}>
                    <EnterDetails />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/explore"
                element={
                  <ProtectedRoute allowedRole="customer">
                    <Explore />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/store/:id"
                element={
                  <ProtectedRoute allowedRole="customer">
                    <StoreDetails />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/place-order"
                element={
                  <ProtectedRoute allowedRole="customer">
                    <PlaceOrder />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/order-history"
                element={
                  <ProtectedRoute allowedRole="customer">
                    <OrderHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/information"
                element={
                  <ProtectedRoute allowedRole="restaurant_owner">
                    <Information />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/setup"
                element={
                  <ProtectedRoute allowedRole="restaurant_owner">
                    <Setup />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute allowedRole="restaurant_owner">
                    <Analytics />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ai-agent"
                element={
                  <ProtectedRoute allowedRole="restaurant_owner">
                    <AiAgent />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<HomeRoute />} />
            </Routes>
            <Footer />
            <AuthModal />
          </div>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
};

export default App;
