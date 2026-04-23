import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from './LoadingSpinner';

/**
 * ProtectedRoute – redirects to /login if not authenticated.
 * Optionally enforces a role; redirects to dashboard if wrong role.
 *
 * @param {React.ReactNode} children
 * @param {string} [role] - 'driver' | 'rider' (optional)
 */
export default function ProtectedRoute({ children, role }) {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" text="Loading..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Authenticated but no profile yet → send to onboarding
  if (!profile?.role && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  // Wrong role
  if (role && profile?.role && profile.role !== role) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
