import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { updateMe } from '../lib/api';

const roles = [
  {
    id: 'driver',
    title: 'Driver',
    tagline: 'I have a car',
    desc: 'Post trips, pick up riders, and offset your commute costs.',
    perks: ['Set your own schedule', 'Choose who rides with you', 'Offset fuel costs'],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l3 1m6-11h2l3 4 1 3h-2M9 16H5" />
      </svg>
    ),
  },
  {
    id: 'rider',
    title: 'Rider',
    tagline: 'I need a ride',
    desc: 'Find trips posted by drivers heading your way, any day.',
    perks: ['No car needed', 'Affordable daily commutes', 'Travel with campus neighbors'],
    icon: (
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
];

export default function Onboarding() {
  const { token, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleContinue() {
    if (!selected) return;
    setLoading(true);
    try {
      await updateMe({ role: selected }, token);
      await refreshProfile();
      toast.success(`You're set up as a ${selected}.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Failed to save role');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-sky-50 flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="font-bold text-slate-900 tracking-tight">Cruze</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mb-1">How will you use Cruze?</h1>
          <p className="text-slate-500 text-sm">Choose your role — you can update this later in settings.</p>
        </div>

        {/* Role cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          {roles.map((role) => {
            const active = selected === role.id;
            return (
              <button
                key={role.id}
                onClick={() => setSelected(role.id)}
                className={`text-left p-5 rounded-xl border-2 transition-all focus:outline-none ${
                  active
                    ? 'border-blue-600 bg-blue-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-sky-50/60'
                }`}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
                  active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  {role.icon}
                </div>

                <p className="text-base font-bold text-slate-900 mb-0.5">{role.title}</p>
                <p className="text-xs text-slate-400 mb-3">{role.tagline}</p>
                <p className="text-xs text-slate-600 leading-relaxed mb-4">{role.desc}</p>

                <ul className="space-y-1.5">
                  {role.perks.map((perk) => (
                    <li key={perk} className="flex items-center gap-2 text-xs text-slate-500">
                      <svg className={`w-3.5 h-3.5 flex-shrink-0 ${active ? 'text-blue-500' : 'text-slate-300'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      {perk}
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        <button
          onClick={handleContinue}
          disabled={!selected || loading}
          className="w-full py-3 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
        >
          {loading && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
          {loading
            ? 'Setting up…'
            : selected
            ? `Continue as ${selected.charAt(0).toUpperCase() + selected.slice(1)}`
            : 'Select a role to continue'}
        </button>
      </div>
    </div>
  );
}
