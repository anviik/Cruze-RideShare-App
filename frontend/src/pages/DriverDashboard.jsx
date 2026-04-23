import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { getDriverHistory, acceptRequest, denyRequest } from '../lib/api';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';

function StatCard({ label, value, color = 'indigo' }) {
  const colors = {
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-500 mb-1">{label}</p>
      <p className={`text-3xl font-bold ${colors[color].split(' ')[1]}`}>{value}</p>
    </div>
  );
}

export default function DriverDashboard() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null); // request id being processed
  const [modal, setModal] = useState(null); // {type:'accept'|'deny', requestId, tripId}

  const fetchTrips = useCallback(async () => {
    try {
      const data = await getDriverHistory({ limit: 20 }, token);
      setTrips(data.trips || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load trips');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchTrips(); }, [fetchTrips]);

  const activeTrips = trips.filter((t) => t.status === 'open');
  const pendingRequests = trips
    .filter((t) => t.status === 'open')
    .flatMap((t) =>
      (t.requests || []).filter((r) => r.status === 'pending').map((r) => ({ ...r, trip: t }))
    );
  const completedRides = trips
    .flatMap((t) => (t.requests || []).filter((r) => r.status === 'accepted'))
    .length;

  async function handleAccept() {
    if (!modal) return;
    setActionLoading(modal.requestId);
    try {
      await acceptRequest(modal.requestId, token);
      toast.success('Request accepted!');
      await fetchTrips();
    } catch (err) {
      toast.error(err.message || 'Failed to accept request');
    } finally {
      setActionLoading(null);
      setModal(null);
    }
  }

  async function handleDeny() {
    if (!modal) return;
    setActionLoading(modal.requestId);
    try {
      await denyRequest(modal.requestId, token);
      toast('Request denied');
      await fetchTrips();
    } catch (err) {
      toast.error(err.message || 'Failed to deny request');
    } finally {
      setActionLoading(null);
      setModal(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" text="Loading your dashboard…" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Driver Dashboard</h1>
          <p className="text-slate-500 text-sm mt-0.5">Manage your trips and requests</p>
        </div>
        <Link to="/trips/create" className="btn-primary">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Trip
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <StatCard label="Active Trips" value={activeTrips.length} color="indigo" />
        <StatCard label="Pending Requests" value={pendingRequests.length} color="amber" />
        <StatCard label="Accepted Riders" value={completedRides} color="emerald" />
      </div>

      {/* Pending requests */}
      <section className="mb-8">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          Pending Requests
          {pendingRequests.length > 0 && (
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-amber-500 text-white text-xs font-bold">
              {pendingRequests.length}
            </span>
          )}
        </h2>

        {pendingRequests.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-2xl mb-2">📭</p>
            <p className="text-slate-500 text-sm">No pending requests right now.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div key={req.id} className="card p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center text-sm font-semibold text-indigo-700 flex-shrink-0">
                    {(req.rider?.full_name || 'R').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{req.rider?.full_name || 'Rider'}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {req.trip.from_address} → {req.trip.to_address}
                    </p>
                    {req.trip.depart_time && (
                      <p className="text-xs text-slate-400">
                        {format(parseISO(req.trip.depart_time), 'MMM d, h:mm a')}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setModal({ type: 'deny', requestId: req.id })}
                    disabled={actionLoading === req.id}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Deny
                  </button>
                  <button
                    onClick={() => setModal({ type: 'accept', requestId: req.id })}
                    disabled={actionLoading === req.id}
                    className="btn-primary text-xs py-1.5 px-3"
                  >
                    {actionLoading === req.id ? (
                      <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : 'Accept'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active trips */}
      <section>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Active Trips</h2>

        {activeTrips.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-4xl mb-3">🚗</p>
            <p className="text-slate-600 font-medium mb-1">No active trips yet</p>
            <p className="text-slate-400 text-sm mb-4">Post your first trip to start accepting riders.</p>
            <Link to="/trips/create" className="btn-primary inline-flex">Create Your First Trip</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {activeTrips.map((trip) => (
              <div
                key={trip.id}
                className="card p-4 hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/trips/${trip.id}`)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-sm text-slate-700 font-medium mb-1">
                      <span className="truncate">{trip.from_address}</span>
                      <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                      <span className="truncate">{trip.to_address}</span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-400">
                      {trip.depart_time && <span>{format(parseISO(trip.depart_time), 'MMM d, h:mm a')}</span>}
                      <span>{trip.seats_available} of {trip.seats_total} seats</span>
                      <span className="text-amber-600 font-medium">
                        {trip.request_counts?.pending || 0} pending
                      </span>
                    </div>
                  </div>
                  <Badge status={trip.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirm modals */}
      <Modal
        isOpen={modal?.type === 'accept'}
        onClose={() => setModal(null)}
        onConfirm={handleAccept}
        title="Accept Request"
        message="Accept this rider? Their seat will be confirmed and they'll be notified."
        confirmText="Accept Rider"
        loading={!!actionLoading}
      />
      <Modal
        isOpen={modal?.type === 'deny'}
        onClose={() => setModal(null)}
        onConfirm={handleDeny}
        title="Deny Request"
        message="Deny this request? The rider will be notified."
        confirmText="Deny"
        danger
        loading={!!actionLoading}
      />
    </div>
  );
}
