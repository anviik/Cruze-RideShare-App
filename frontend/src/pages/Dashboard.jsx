import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

/**
 * Dashboard – simple role-based redirect.
 * Drivers go to /driver, riders go to /rider.
 */
export default function Dashboard() {
  const { profile, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading) return;
    if (!profile?.role) {
      navigate('/onboarding', { replace: true });
    } else if (profile.role === 'driver') {
      navigate('/driver', { replace: true });
    } else {
      navigate('/rider', { replace: true });
    }
  }, [profile, loading, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <LoadingSpinner size="lg" text="Loading your dashboard…" />
    </div>
  );
}
