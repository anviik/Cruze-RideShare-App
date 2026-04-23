import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { updateMe } from '../lib/api';
import Badge from '../components/Badge';

export default function Profile() {
  const { profile, token, refreshProfile } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        full_name: profile.full_name || '',
        phone: profile.phone || '',
      });
    }
  }, [profile]);

  function validate() {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Name is required';
    if (form.full_name.length > 100) e.full_name = 'Name is too long';
    if (form.phone && !/^[\d\s\-+().]{7,20}$/.test(form.phone)) {
      e.phone = 'Invalid phone number format';
    }
    return e;
  }

  async function handleSave(e) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    setSaved(false);

    try {
      await updateMe(
        { full_name: form.full_name.trim(), phone: form.phone.trim() || undefined },
        token
      );
      await refreshProfile();
      setSaved(true);
      toast.success('Profile updated!');
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  }

  const initials = (form.full_name || 'U')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Your Profile</h1>
        <p className="text-slate-500 text-sm mt-1">Keep your details up to date.</p>
      </div>

      {/* Avatar + role */}
      <div className="card p-6 mb-4 flex items-center gap-5">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-indigo-100 flex-shrink-0">
          {initials}
        </div>
        <div>
          <p className="text-lg font-bold text-slate-900">{form.full_name || 'Your Name'}</p>
          {profile?.role && <Badge status={profile.role} className="mt-1" />}
          {profile?.created_at && (
            <p className="text-xs text-slate-400 mt-1">
              Member since {new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>
      </div>

      {/* Edit form */}
      <div className="card p-6">
        <h2 className="font-semibold text-slate-900 mb-4">Edit Details</h2>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Full name</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              className={`input ${errors.full_name ? 'border-red-300' : ''}`}
              placeholder="Your full name"
            />
            {errors.full_name && <p className="mt-1 text-xs text-red-600">{errors.full_name}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Phone number <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className={`input ${errors.phone ? 'border-red-300' : ''}`}
              placeholder="+1 (555) 000-0000"
            />
            {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Role</label>
            <div className="input bg-slate-50 text-slate-500 cursor-not-allowed capitalize">
              {profile?.role || '—'}
            </div>
            <p className="text-xs text-slate-400 mt-1">Contact support to change your role.</p>
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 font-medium rounded-lg transition-all flex items-center justify-center gap-2 ${
              saved
                ? 'bg-emerald-600 text-white'
                : 'btn-primary'
            }`}
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Saving…
              </>
            ) : saved ? (
              <>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                Saved!
              </>
            ) : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
