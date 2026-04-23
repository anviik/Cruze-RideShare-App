import { format, parseISO } from 'date-fns';
import Badge from './Badge';

/**
 * TripCard – displays a trip summary.
 *
 * Props:
 *   trip       – trip object from API
 *   onRequest  – callback when "Request Ride" is clicked (rider only)
 *   onAccept   – callback when "Accept" is clicked (driver, incoming requests)
 *   onDeny     – callback when "Deny" is clicked (driver, incoming requests)
 *   showScore  – whether to show match score (ranked view)
 *   myRequest  – existing request object for this trip (rider view)
 *   loading    – disable action buttons
 */
export default function TripCard({
  trip,
  onRequest,
  onViewDetail,
  showScore = false,
  myRequest = null,
  loading = false,
}) {
  const departTime = trip.depart_time ? parseISO(trip.depart_time) : null;

  function shorten(addr, max = 30) {
    if (!addr) return '—';
    return addr.length > max ? addr.substring(0, max) + '…' : addr;
  }

  return (
    <div className="card p-4 hover:shadow-md transition-shadow group">
      {/* Route header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-0.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
            <span className="truncate">{shorten(trip.from_address, 40)}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
            <span className="truncate">{shorten(trip.to_address, 40)}</span>
          </div>
        </div>
        <Badge status={trip.status} className="flex-shrink-0" />
      </div>

      {/* Meta row */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mb-3 border-t border-slate-100 pt-3">
        {departTime && (
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {format(departTime, 'MMM d, h:mm a')}
          </span>
        )}
        {trip.seats_available !== undefined && (
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {trip.seats_available} seat{trip.seats_available !== 1 ? 's' : ''}
          </span>
        )}
        {trip.distance_miles && (
          <span>{trip.distance_miles.toFixed(1)} mi</span>
        )}
        {trip.duration_minutes && (
          <span>{trip.duration_minutes} min</span>
        )}
      </div>

      {/* Driver info */}
      {trip.driver && (
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-700 flex-shrink-0">
            {(trip.driver.full_name || 'D').charAt(0).toUpperCase()}
          </div>
          <span className="text-xs text-slate-600">{trip.driver.full_name || 'Driver'}</span>
        </div>
      )}

      {/* Match score (ranked view) */}
      {showScore && trip.score !== undefined && (
        <div className="flex items-center gap-2 mb-3 p-2 bg-indigo-50 rounded-lg">
          <span className="text-xs font-medium text-indigo-700">
            Match score: {(1 - trip.score).toFixed(0) * 100 === 0 ? 'Perfect' : `${Math.round((1 - trip.score) * 100)}%`}
          </span>
          {trip.pickup_miles !== undefined && (
            <span className="text-xs text-indigo-500">{trip.pickup_miles.toFixed(1)} mi to pickup</span>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2">
        {onViewDetail && (
          <button onClick={() => onViewDetail(trip.id)} className="btn-secondary flex-1 text-xs py-2">
            View Details
          </button>
        )}
        {onRequest && !myRequest && (
          <button
            onClick={() => onRequest(trip)}
            disabled={loading || trip.status !== 'open' || trip.seats_available <= 0}
            className="btn-primary flex-1 text-xs py-2"
          >
            Request Ride
          </button>
        )}
        {myRequest && (
          <div className="flex-1 flex items-center justify-end">
            <Badge status={myRequest.status} />
          </div>
        )}
      </div>
    </div>
  );
}
