import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/layout/Navbar/Navbar';
import { Footer } from './components/layout/Footer/Footer';
import { AuthModal } from './components/auth/AuthModal/AuthModal';
import { PageLoader } from './components/common/PageLoader/PageLoader';
import { Home } from './pages/Home';
import { EnterDetails } from './pages/EnterDetails';
import { Information } from './pages/Information';
import { Explore } from './pages/Explore';
import { StoreDetails } from './pages/StoreDetails';

const HomeRoute = () => {
  const { user, profile, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) {
    const role = profile?.role || user?.user_metadata?.role || 'customer';
    if (role === 'restaurant_owner') {
      return <Navigate to="/information" replace />;
    }
    if (profile?.phone && profile?.address) {
      return <Navigate to="/explore" replace />;
    }
    return <Navigate to="/enter-details" replace />;
  }
  return <Home />;
};

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-root">
          <Navbar />
          <Routes>
            <Route path="/" element={<HomeRoute />} />
            <Route path="/enter-details" element={<ProtectedRoute><EnterDetails /></ProtectedRoute>} />
            <Route path="/information" element={<ProtectedRoute><Information /></ProtectedRoute>} />
            <Route path="/explore" element={<ProtectedRoute><Explore /></ProtectedRoute>} />
            <Route path="/store/:id" element={<ProtectedRoute><StoreDetails /></ProtectedRoute>} />
            <Route path="*" element={<HomeRoute />} />
          </Routes>
          <Footer />
          <AuthModal />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
