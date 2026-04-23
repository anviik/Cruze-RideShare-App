import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { useAuth } from '../contexts/AuthContext';
import { getRiderHistory, getDriverHistory } from '../lib/api';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';

function EmptyState({ icon, title, subtitle }) {
  return (
    <div className="card p-12 text-center">
      <p className="text-4xl mb-3">{icon}</p>
      <p className="text-slate-600 font-medium mb-1">{title}</p>
      <p className="text-slate-400 text-sm">{subtitle}</p>
    </div>
  );
}

function RiderHistory({ token }) {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await getRiderHistory({ status: statusFilter || undefined, page, limit: 10 }, token);
        setRequests(data.requests || []);
        setTotalPages(data.pages || 1);
      } catch { /* ignore */ }
      setLoading(false);
    })();
  }, [token, statusFilter, page]);

  const statuses = ['', 'pending', 'accepted', 'denied', 'cancelled'];

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        {statuses.map((s) => (
          <button
            key={s || 'all'}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              statusFilter === s
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
            }`}
          >
            {s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : requests.length === 0 ? (
        <EmptyState icon="🎒" title="No rides yet" subtitle="Once you request a ride, it will appear here." />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className="card p-4 hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => req.trip?.id && navigate(`/trips/${req.trip.id}`)}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900 mb-1">
                    <span className="truncate">{req.trip?.from_address || '—'}</span>
                    <svg className="w-4 h-4 text-slate-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                    </svg>
                    <span className="truncate">{req.trip?.to_address || '—'}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    {req.trip?.depart_time && (
                      <span>{format(parseISO(req.trip.depart_time), 'MMM d, h:mm a')}</span>
                    )}
                    {req.trip?.driver && (
                      <span>Driver: {req.trip.driver.full_name}</span>
                    )}
                    {req.trip?.distance_miles && (
                      <span>{req.trip.distance_miles.toFixed(1)} mi</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <Badge status={req.status} />
                  <span className="text-xs text-slate-400">
                    {format(parseISO(req.created_at), 'MMM d')}
                  </span>
                </div>
              </div>
            </div>
          ))}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1} className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40">←</button>
              <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page === totalPages} className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40">→</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DriverHistory({ token }) {
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedTrip, setExpandedTrip] = useState(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await getDriverHistory({ status: statusFilter || undefined, page, limit: 10 }, token);
        setTrips(data.trips || []);
        setTotalPages(data.pages || 1);
      } catch { /* ignore */ }
      setLoading(false);
    })();
  }, [token, statusFilter, page]);

  const statuses = ['', 'open', 'closed', 'cancelled'];

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {statuses.map((s) => (
          <button
            key={s || 'all'}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              statusFilter === s
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
            }`}
          >
            {s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : trips.length === 0 ? (
        <EmptyState icon="🚗" title="No trips yet" subtitle="Trips you create will appear here." />
      ) : (
        <div className="space-y-3">
          {trips.map((trip) => (
            <div key={trip.id} className="card overflow-hidden">
              <div
                className="p-4 hover:bg-slate-50 cursor-pointer transition-colors"
                onClick={() => setExpandedTrip(expandedTrip === trip.id ? null : trip.id)}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900 mb-1">
                      <span className="truncate">{trip.from_address}</span>
                      <svg className="w-4 h-4 text-slate-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                      <span className="truncate">{trip.to_address}</span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                      {trip.depart_time && <span>{format(parseISO(trip.depart_time), 'MMM d, h:mm a')}</span>}
                      <span>{trip.seats_total} seats total</span>
                      {trip.request_counts && (
                        <>
                          <span className="text-emerald-600">{trip.request_counts.accepted} accepted</span>
                          {trip.request_counts.pending > 0 && <span className="text-amber-600">{trip.request_counts.pending} pending</span>}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge status={trip.status} />
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/trips/${trip.id}`); }}
                      className="text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                    >
                      View
                    </button>
                  </div>
                </div>
              </div>

              {/* Expanded: accepted riders */}
              {expandedTrip === trip.id && trip.accepted_riders?.length > 0 && (
                <div className="border-t border-slate-100 px-4 py-3 bg-slate-50">
                  <p className="text-xs font-medium text-slate-600 mb-2">Accepted Riders</p>
                  <div className="space-y-2">
                    {trip.accepted_riders.map((rider) => (
                      <div key={rider.id} className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-700">
                          {(rider.full_name || 'R').charAt(0)}
                        </div>
                        <span className="text-sm text-slate-700">{rider.full_name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page === 1} className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40">←</button>
              <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page === totalPages} className="btn-secondary py-1.5 px-3 text-sm disabled:opacity-40">→</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function History() {
  const { profile, token } = useAuth();
  const [activeTab, setActiveTab] = useState(profile?.role === 'driver' ? 'driver' : 'rider');

  const tabs = [];
  if (profile?.role === 'rider' || !profile?.role) tabs.push({ id: 'rider', label: 'As Rider' });
  if (profile?.role === 'driver' || !profile?.role) tabs.push({ id: 'driver', label: 'As Driver' });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Ride History</h1>
        <p className="text-slate-500 text-sm mt-1">Your past and current trips.</p>
      </div>

      {/* Tabs */}
      {tabs.length > 1 && (
        <div className="flex gap-1 p-1 bg-slate-100 rounded-lg w-fit mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'rider' && <RiderHistory token={token} />}
      {activeTab === 'driver' && <DriverHistory token={token} />}
    </div>
  );
}
