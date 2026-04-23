import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { createTrip } from '../lib/api';
import PlacesAutocomplete from '../components/PlacesAutocomplete';

export default function CreateTrip() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const [from, setFrom] = useState({ address: '', lat: null, lng: null });
  const [to, setTo] = useState({ address: '', lat: null, lng: null });
  const [departDate, setDepartDate] = useState('');
  const [departTime, setDepartTime] = useState('');
  const [seats, setSeats] = useState(2);
  const [notes, setNotes] = useState('');

  function validate() {
    const e = {};
    if (!from.lat || !from.lng) e.from = 'Please select a valid pickup location from the dropdown';
    if (!to.lat || !to.lng) e.to = 'Please select a valid destination from the dropdown';
    if (!departDate) e.date = 'Departure date is required';
    if (!departTime) e.time = 'Departure time is required';
    if (seats < 1 || seats > 8) e.seats = 'Seats must be between 1 and 8';
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);

    const departIso = new Date(`${departDate}T${departTime}:00`).toISOString();

    try {
      const data = await createTrip(
        {
          from_address: from.address,
          from_lat: from.lat,
          from_lng: from.lng,
          to_address: to.address,
          to_lat: to.lat,
          to_lng: to.lng,
          depart_time: departIso,
          seats_total: seats,
          notes: notes.trim() || undefined,
        },
        token
      );

      toast.success('Trip created! Riders can now request a seat.');
      navigate('/driver');
    } catch (err) {
      toast.error(err.message || 'Failed to create trip');
    } finally {
      setLoading(false);
    }
  }

  const minDate = new Date().toISOString().split('T')[0];

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
      {/* Back button */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back
      </button>

      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Create a Trip</h1>
        <p className="text-slate-500 text-sm mt-1">Fill in your route details to let riders find you.</p>
      </div>

      <div className="card p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Route */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Route</h2>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Pickup location
              </label>
              <PlacesAutocomplete
                value={from.address}
                onChange={setFrom}
                placeholder="Where are you starting from?"
              />
              {errors.from && <p className="mt-1 text-xs text-red-600">{errors.from}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Destination
              </label>
              <PlacesAutocomplete
                value={to.address}
                onChange={setTo}
                placeholder="Where are you going?"
              />
              {errors.to && <p className="mt-1 text-xs text-red-600">{errors.to}</p>}
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Schedule */}
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Schedule</h2>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Date</label>
                <input
                  type="date"
                  value={departDate}
                  min={minDate}
                  onChange={(e) => setDepartDate(e.target.value)}
                  className={`input ${errors.date ? 'border-red-300' : ''}`}
                />
                {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Time</label>
                <input
                  type="time"
                  value={departTime}
                  onChange={(e) => setDepartTime(e.target.value)}
                  className={`input ${errors.time ? 'border-red-300' : ''}`}
                />
                {errors.time && <p className="mt-1 text-xs text-red-600">{errors.time}</p>}
              </div>
            </div>
          </div>

          <hr className="border-slate-100" />

          {/* Seats */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Available seats
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSeats((s) => Math.max(1, s - 1))}
                className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
              >
                −
              </button>
              <span className="text-xl font-bold text-slate-900 w-8 text-center">{seats}</span>
              <button
                type="button"
                onClick={() => setSeats((s) => Math.min(8, s + 1))}
                className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
              >
                +
              </button>
              <span className="text-sm text-slate-400 ml-1">seats (max 8)</span>
            </div>
            {errors.seats && <p className="mt-1 text-xs text-red-600">{errors.seats}</p>}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Notes <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="e.g. AC available, no pets, meeting at main gate…"
              className="input resize-none"
            />
            <p className="text-xs text-slate-400 mt-1 text-right">{notes.length}/500</p>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3 text-base">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating trip…
              </span>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Create Trip
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
