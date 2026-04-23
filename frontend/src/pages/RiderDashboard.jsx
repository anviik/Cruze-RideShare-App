import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { getRankedTrips, requestRide, getRiderHistory } from '../lib/api';
import TripCard from '../components/TripCard';
import MapView from '../components/MapView';
import PlacesAutocomplete from '../components/PlacesAutocomplete';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';

const RADIUS_OPTIONS = [
  { value: 5, label: '5 miles' },
  { value: 10, label: '10 miles' },
  { value: 25, label: '25 miles' },
  { value: 50, label: '50 miles' },
];

export default function RiderDashboard() {
  const { token } = useAuth();
  const navigate = useNavigate();

  const [from, setFrom] = useState({ address: '', lat: null, lng: null });
  const [to, setTo] = useState({ address: '', lat: null, lng: null });
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [radius, setRadius] = useState(10);

  const [trips, setTrips] = useState([]);
  const [myRequests, setMyRequests] = useState([]); // existing requests by this rider
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [requestModal, setRequestModal] = useState(null); // trip object
  const [requestLoading, setRequestLoading] = useState(false);

  const fetchMyRequests = useCallback(async () => {
    try {
      const data = await getRiderHistory({}, token);
      setMyRequests(data.requests || []);
    } catch { /* non-critical */ }
  }, [token]);

  async function handleSearch(e) {
    e?.preventDefault();
    if (!from.lat || !from.lng) {
      toast.error('Select a valid pickup location from the dropdown');
      return;
    }
    if (!date) {
      toast.error('Please select a date');
      return;
    }
    if (!time) {
      toast.error('Please select a departure time');
      return;
    }

    setSearching(true);
    setSearched(false);

    try {
      const params = {
        from_lat: from.lat,
        from_lng: from.lng,
        rider_lat: from.lat,
        rider_lng: from.lng,
        radius_miles: radius,
        date,
      };
      if (to.lat) { params.to_lat = to.lat; params.to_lng = to.lng; }

      const data = await getRankedTrips(params, token);

      // Filter to trips departing at or after the selected time
      const cutoff = new Date(`${date}T${time}`);
      const filtered = (data.trips || []).filter(
        (t) => !t.depart_time || new Date(t.depart_time) >= cutoff
      );
      setTrips(filtered);
      await fetchMyRequests();
    } catch (err) {
      toast.error(err.message || 'Search failed');
    } finally {
      setSearching(false);
      setSearched(true);
    }
  }

  async function handleRequestConfirm() {
    if (!requestModal) return;
    setRequestLoading(true);
    try {
      await requestRide(requestModal.id, token);
      toast.success('Ride requested! The driver will review your request.');
      setRequestModal(null);
      await fetchMyRequests();
      // Update local trip list
      setTrips((prev) =>
        prev.map((t) =>
          t.id === requestModal.id ? { ...t, seats_available: t.seats_available - 0 } : t
        )
      );
    } catch (err) {
      toast.error(err.message || 'Failed to request ride');
    } finally {
      setRequestLoading(false);
    }
  }

  function getMyRequest(tripId) {
    return myRequests.find((r) => r.trip?.id === tripId || r.trip_id === tripId) || null;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Find a Ride</h1>
        <p className="text-slate-500 text-sm mt-0.5">Search for trips posted by drivers near you</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Search panel */}
        <div className="lg:col-span-1">
          <div className="card p-5 sticky top-24">
            <h2 className="font-semibold text-slate-900 mb-4 text-sm uppercase tracking-wide">Search Trips</h2>
            <form onSubmit={handleSearch} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">From <span className="text-red-400">*</span></label>
                <PlacesAutocomplete
                  value={from.address}
                  onChange={setFrom}
                  placeholder="Pickup location"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">To</label>
                <PlacesAutocomplete
                  value={to.address}
                  onChange={setTo}
                  placeholder="Destination (optional)"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Date <span className="text-red-400">*</span></label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    required
                    className="input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Time <span className="text-red-400">*</span></label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                    className="input text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Search radius</label>
                <select
                  value={radius}
                  onChange={(e) => setRadius(Number(e.target.value))}
                  className="input text-sm"
                >
                  {RADIUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={searching || !from.lat}
                className="btn-primary w-full"
              >
                {searching ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Searching…
                  </span>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    Search Trips
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Results + Map */}
        <div className="lg:col-span-2 space-y-6">
          {/* Map */}
          <MapView
            trips={searched ? trips : []}
            selectedTrip={selectedTrip}
            height="280px"
          />

          {/* Results */}
          {searching && (
            <div className="flex items-center justify-center py-12">
              <LoadingSpinner text="Finding trips near you…" />
            </div>
          )}

          {!searching && searched && trips.length === 0 && (
            <div className="card p-10 text-center">
              <p className="text-slate-600 font-medium mb-1">No trips found</p>
              <p className="text-slate-400 text-sm">Try expanding your search radius or choosing a different date or time.</p>
            </div>
          )}

          {!searching && trips.length > 0 && (
            <div>
              <p className="text-sm text-slate-500 mb-3">
                {trips.length} trip{trips.length !== 1 ? 's' : ''} found
                {trips[0]?.score !== undefined ? ' · ranked by match quality' : ''}
              </p>
              <div className="space-y-3">
                {trips.map((trip) => (
                  <TripCard
                    key={trip.id}
                    trip={trip}
                    showScore={trip.score !== undefined}
                    myRequest={getMyRequest(trip.id)}
                    onViewDetail={(id) => {
                      setSelectedTrip(trip);
                      navigate(`/trips/${id}`);
                    }}
                    onRequest={(t) => setRequestModal(t)}
                  />
                ))}
              </div>
            </div>
          )}

          {!searched && !searching && (
            <div className="card p-10 text-center border-dashed">
              <p className="text-slate-600 font-medium mb-1">Enter a location to search</p>
              <p className="text-slate-400 text-sm">Fill in the form on the left to find available trips.</p>
            </div>
          )}
        </div>
      </div>

      {/* Request confirmation modal */}
      <Modal
        isOpen={!!requestModal}
        onClose={() => setRequestModal(null)}
        onConfirm={handleRequestConfirm}
        title="Request This Ride"
        message={requestModal
          ? `Request a seat on the trip from "${requestModal.from_address}" to "${requestModal.to_address}"? The driver will be notified and can accept or deny your request.`
          : ''}
        confirmText="Send Request"
        loading={requestLoading}
      />
    </div>
  );
}
