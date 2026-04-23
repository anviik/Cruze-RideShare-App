import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { getTripById, acceptRequest, denyRequest, requestRide, cancelRequest } from '../lib/api';
import MapView from '../components/MapView';
import Badge from '../components/Badge';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';

export default function TripDetail() {
  const { id } = useParams();
  const { profile, token } = useAuth();
  const navigate = useNavigate();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [modal, setModal] = useState(null);

  const isDriver = profile?.role === 'driver';
  const isRider = profile?.role === 'rider';
  const isMyTrip = isDriver && trip?.driver_id === profile?.id;

  const myRequest = isRider
    ? trip?.requests?.find((r) => r.rider_id === profile?.id)
    : null;

  async function fetchTrip() {
    try {
      const data = await getTripById(id, token);
      setTrip(data.trip);
    } catch (err) {
      toast.error(err.message || 'Trip not found');
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { fetchTrip(); }, [id]);

  async function handleAction(type, requestId) {
    setActionLoading(requestId);
    try {
      if (type === 'accept') await acceptRequest(requestId, token);
      else if (type === 'deny') await denyRequest(requestId, token);
      else if (type === 'request') await requestRide(id, token);
      else if (type === 'cancel') await cancelRequest(requestId, token);

      toast.success(
        type === 'accept' ? 'Request accepted!' :
        type === 'deny' ? 'Request denied' :
        type === 'request' ? 'Ride requested!' :
        'Request cancelled'
      );
      await fetchTrip();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    } finally {
      setActionLoading(null);
      setModal(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" text="Loading trip…" />
      </div>
    );
  }

  if (!trip) return null;

  const departTime = trip.depart_time ? parseISO(trip.depart_time) : null;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back
      </button>

      {/* Trip header */}
      <div className="card p-6 mb-4">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <h1 className="text-xl font-bold text-slate-900 truncate">{trip.from_address}</h1>
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <svg className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              <span className="truncate">{trip.to_address}</span>
            </div>
          </div>
          <Badge status={trip.status} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-t border-b border-slate-100 mb-4">
          {departTime && (
            <div>
              <p className="text-xs text-slate-400 mb-0.5">Departs</p>
              <p className="text-sm font-medium text-slate-900">{format(departTime, 'MMM d')}</p>
              <p className="text-sm text-slate-500">{format(departTime, 'h:mm a')}</p>
            </div>
          )}
          <div>
            <p className="text-xs text-slate-400 mb-0.5">Seats</p>
            <p className="text-sm font-medium text-slate-900">{trip.seats_available} available</p>
            <p className="text-sm text-slate-500">of {trip.seats_total} total</p>
          </div>
          {trip.distance_miles && (
            <div>
              <p className="text-xs text-slate-400 mb-0.5">Distance</p>
              <p className="text-sm font-medium text-slate-900">{trip.distance_miles.toFixed(1)} mi</p>
            </div>
          )}
          {trip.duration_minutes && (
            <div>
              <p className="text-xs text-slate-400 mb-0.5">Duration</p>
              <p className="text-sm font-medium text-slate-900">{trip.duration_minutes} min</p>
            </div>
          )}
        </div>

        {/* Driver info */}
        {trip.driver && (
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-semibold">
              {(trip.driver.full_name || 'D').charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">{trip.driver.full_name}</p>
              <p className="text-xs text-slate-400">Driver</p>
            </div>
          </div>
        )}

        {trip.notes && (
          <div className="p-3 bg-amber-50 rounded-lg border border-amber-100">
            <p className="text-xs font-medium text-amber-700 mb-0.5">Driver's note</p>
            <p className="text-sm text-amber-800">{trip.notes}</p>
          </div>
        )}
      </div>

      {/* Map */}
      <div className="mb-4">
        <MapView selectedTrip={trip} height="300px" />
      </div>

      {/* Rider: request action */}
      {isRider && !isMyTrip && (
        <div className="card p-4 mb-4">
          {!myRequest && (
            <button
              onClick={() => setModal({ type: 'request' })}
              disabled={trip.status !== 'open' || trip.seats_available <= 0}
              className="btn-primary w-full py-3"
            >
              {trip.status !== 'open' ? 'Trip is not open' :
               trip.seats_available <= 0 ? 'No seats available' : 'Request a Seat'}
            </button>
          )}
          {myRequest && (
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-700">Your request status</p>
                <p className="text-xs text-slate-400 mt-0.5">Submitted {format(parseISO(myRequest.created_at), 'MMM d, h:mm a')}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge status={myRequest.status} />
                {['pending', 'accepted'].includes(myRequest.status) && (
                  <button
                    onClick={() => setModal({ type: 'cancel', requestId: myRequest.id })}
                    disabled={actionLoading === myRequest.id}
                    className="text-xs text-red-600 hover:text-red-700 font-medium"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Driver: requests list */}
      {isMyTrip && trip.requests && trip.requests.length > 0 && (
        <div className="card p-4">
          <h2 className="font-semibold text-slate-900 mb-3 text-sm">
            Ride Requests ({trip.requests.length})
          </h2>
          <div className="space-y-3">
            {trip.requests.map((req) => (
              <div key={req.id} className="flex items-center gap-3 py-2 border-b border-slate-100 last:border-0">
                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-700 flex-shrink-0">
                  {(req.rider?.full_name || 'R').charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900">{req.rider?.full_name || 'Rider'}</p>
                  <p className="text-xs text-slate-400">{format(parseISO(req.created_at), 'MMM d, h:mm a')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge status={req.status} />
                  {req.status === 'pending' && (
                    <>
                      <button
                        onClick={() => setModal({ type: 'deny', requestId: req.id })}
                        disabled={!!actionLoading}
                        className="text-xs text-red-600 hover:text-red-700 font-medium"
                      >
                        Deny
                      </button>
                      <button
                        onClick={() => handleAction('accept', req.id)}
                        disabled={!!actionLoading}
                        className="btn-primary text-xs py-1 px-3"
                      >
                        {actionLoading === req.id ? (
                          <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : 'Accept'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <Modal
        isOpen={modal?.type === 'request'}
        onClose={() => setModal(null)}
        onConfirm={() => handleAction('request')}
        title="Request This Ride"
        message={`Send a seat request for the trip from "${trip.from_address}" to "${trip.to_address}"?`}
        confirmText="Send Request"
        loading={!!actionLoading}
      />
      <Modal
        isOpen={modal?.type === 'cancel'}
        onClose={() => setModal(null)}
        onConfirm={() => handleAction('cancel', modal.requestId)}
        title="Cancel Request"
        message="Are you sure you want to cancel your ride request?"
        confirmText="Cancel Request"
        danger
        loading={!!actionLoading}
      />
      <Modal
        isOpen={modal?.type === 'deny'}
        onClose={() => setModal(null)}
        onConfirm={() => handleAction('deny', modal.requestId)}
        title="Deny Request"
        message="Deny this rider's request? They will be notified."
        confirmText="Deny"
        danger
        loading={!!actionLoading}
      />
    </div>
  );
}
