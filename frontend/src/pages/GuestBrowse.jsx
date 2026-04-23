import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { getPublicTrips } from '../lib/api';

function shorten(addr, max = 35) {
  if (!addr) return '—';
  return addr.length > max ? addr.substring(0, max) + '…' : addr;
}

export default function GuestBrowse() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    getPublicTrips()
      .then((data) => setTrips(data.trips || []))
      .catch(() => setError('Could not load trips. Make sure the backend is running.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-sky-50 flex flex-col">
      {/* Nav */}
      <header className="px-6 py-4 flex items-center justify-between max-w-5xl mx-auto w-full border-b border-sky-100 bg-white/70 backdrop-blur sticky top-0 z-10">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-sky-400 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="font-bold text-slate-800 text-lg">Cruze</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm text-slate-600 hover:text-slate-900 font-medium transition-colors">
            Sign in
          </Link>
          <Link
            to="/signup"
            className="text-sm px-4 py-2 bg-sky-400 text-white font-semibold rounded-lg hover:bg-sky-500 transition-colors shadow-sm"
          >
            Sign up free
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 py-6">
        {/* CTA banner */}
        <div className="bg-sky-100 border border-sky-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
          <p className="text-sm text-slate-700">
            <span className="font-semibold">Browsing as guest.</span> Sign up to request a seat on any ride.
          </p>
          <Link
            to="/signup"
            className="text-sm px-4 py-2 bg-sky-400 text-white font-semibold rounded-lg hover:bg-sky-500 transition-colors shadow-sm whitespace-nowrap"
          >
            Join Cruze →
          </Link>
        </div>

        <h1 className="text-lg font-bold text-slate-800 mb-4">Available rides</h1>

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-sky-100 p-4 animate-pulse">
                <div className="h-4 bg-sky-100 rounded w-3/4 mb-2" />
                <div className="h-3 bg-sky-50 rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl px-4 py-3">
            {error}
          </div>
        )}

        {!loading && !error && trips.length === 0 && (
          <div className="text-center py-16 text-slate-400 text-sm">
            No open rides right now. Check back soon!
          </div>
        )}

        {!loading && !error && trips.length > 0 && (
          <div className="space-y-3">
            {trips.map((trip) => {
              const departTime = trip.depart_time ? parseISO(trip.depart_time) : null;
              return (
                <div key={trip.id} className="bg-white rounded-xl border border-sky-100 shadow-sm p-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-sm text-slate-700 mb-1">
                        <span className="w-2 h-2 rounded-full bg-sky-400 flex-shrink-0" />
                        <span className="truncate font-medium">{shorten(trip.from_address)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
                        <span className="truncate">{shorten(trip.to_address)}</span>
                      </div>
                    </div>
                    <span className="text-xs bg-sky-50 text-sky-600 font-semibold px-2 py-1 rounded-lg border border-sky-100 whitespace-nowrap">
                      {trip.seats_available} seat{trip.seats_available !== 1 ? 's' : ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 border-t border-sky-50 pt-3">
                    {departTime && (
                      <span className="flex items-center gap-1">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {format(departTime, 'MMM d, h:mm a')}
                      </span>
                    )}
                    {trip.distance_miles && <span>{trip.distance_miles.toFixed(1)} mi</span>}
                    {trip.duration_minutes && <span>{trip.duration_minutes} min</span>}
                    {trip.driver?.full_name && (
                      <span className="ml-auto flex items-center gap-1">
                        <div className="w-4 h-4 rounded-full bg-sky-100 text-sky-600 text-[10px] font-bold flex items-center justify-center">
                          {trip.driver.full_name.charAt(0).toUpperCase()}
                        </div>
                        {trip.driver.full_name}
                      </span>
                    )}
                  </div>

                  <Link
                    to="/signup"
                    className="mt-3 block w-full text-center text-xs py-2 bg-sky-50 text-sky-600 font-semibold rounded-lg border border-sky-100 hover:bg-sky-100 transition-colors"
                  >
                    Sign up to request this ride
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <footer className="text-center py-4 text-xs text-slate-400 border-t border-sky-100">
        © {new Date().getFullYear()} Cruze — Built for campus life.
      </footer>
    </div>
  );
}
