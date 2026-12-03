import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { setRemember, supabase } from './supabase';
import { api, setViewAs } from './api';

export type Role = 'admin' | 'teacher' | 'student';
export type Profile = { id: string; full_name: string; email: string; role: Role; department?: string | null; avatar_url?: string | null; roll_number?: string | null; program?: string | null; semester?: number | null; phone?: string | null; is_sample?: boolean; is_active?: boolean; real_role?: Role; can_switch?: boolean };
type AuthValue = { session: Session | null; profile: Profile | null; loading: boolean; profileError: string; signIn: (id: string, pw: string, remember?: boolean) => Promise<void>; signOut: () => Promise<void>; setProfile: (p: Profile) => void };
const Ctx = createContext<AuthValue>(null as never);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession()
      .then(({ data }) => { if (alive) setSession(data.session); })
      .catch(() => undefined)
      .finally(() => { if (alive) setSessionLoading(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); setSessionLoading(false); if (!s) { setProfile(null); setProfileError(''); } });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  const token = session?.access_token;
  useEffect(() => {
    if (!token) return;
    let alive = true;
    api<Profile>('/users/me').then(p => { if (alive) { setProfile(p); setProfileError(''); } }).catch(e => { if (alive) setProfileError(e.message); });
    return () => { alive = false; };
  }, [token]);
  // Derived: loading until the session is known and, when signed in, until the profile (or an error) has arrived.
  const loading = sessionLoading || (!!token && !profile && !profileError);

  const signIn = useCallback(async (identifier: string, password: string, remember = true) => {
    const t = await api<{ access_token: string; refresh_token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password }) }, { auth: false });
    setRemember(remember);
    const { error } = await supabase.auth.setSession(t);
    if (error) throw new Error('Could not start your session. Please try again.');
  }, []);
  const signOut = useCallback(async () => { setViewAs(null); await supabase.auth.signOut(); setProfile(null); }, []);

  const value = useMemo(() => ({ session, profile, loading, profileError, signIn, signOut, setProfile }), [session, profile, loading, profileError, signIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
