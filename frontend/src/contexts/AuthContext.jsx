import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(null);

  /** Fetch profile from our backend after auth. */
  async function fetchProfile(session) {
    if (!session) {
      setProfile(null);
      setToken(null);
      return;
    }

    const jwt = session.access_token;
    setToken(jwt);

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/me`, {
        headers: { Authorization: `Bearer ${jwt}` },
      });

      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile);
      } else {
        // Profile row might not exist yet (right after signup, before trigger fires)
        setProfile(null);
      }
    } catch {
      setProfile(null);
    }
  }

  useEffect(() => {
    // Check existing session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      fetchProfile(session).finally(() => setLoading(false));
    });

    // Listen for auth state changes (login / logout / token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setUser(session?.user ?? null);
        await fetchProfile(session);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  /** Refresh the profile object (call after updating profile). */
  async function refreshProfile() {
    const { data: { session } } = await supabase.auth.getSession();
    await fetchProfile(session);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setToken(null);
  }

  return (
    <AuthContext.Provider value={{ user, profile, token, loading, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
