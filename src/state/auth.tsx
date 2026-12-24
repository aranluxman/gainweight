import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/cloud';
import { SUPABASE_URL } from '../lib/config';

export interface User {
  id: string;
  email: string;
  /** First name from Google, when there is one. */
  firstName: string;
}

interface Auth {
  /** undefined while we're still finding out */
  user: User | null | undefined;
  /** They came from a "reset password" email and need to pick a new one. */
  recovering: boolean;
  doneRecovering: () => void;
}

const Ctx = createContext<Auth | null>(null);

const toUser = (u: Session['user']): User => ({ id: u.id, email: u.email ?? '', firstName: String(u.user_metadata?.full_name ?? u.user_metadata?.name ?? '').trim().split(/\s+/)[0] ?? '' });

/** The sign-in saved on this phone, for opening the app with no internet once the hourly token has run out. */
function savedUser(): User | null {
  try {
    const raw = JSON.parse(localStorage.getItem(`sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`) ?? 'null') as Partial<Session> | null;
    return raw?.user?.id ? toUser(raw.user) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      const next = session ? toUser(session.user) : event === 'SIGNED_OUT' || navigator.onLine ? null : savedUser();
      // The token refreshes every hour: keep the same object, so nothing reloads.
      setUser((old) => (old && next && old.id === next.id && old.email === next.email ? old : next));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo(() => ({ user, recovering, doneRecovering: () => setRecovering(false) }), [user, recovering]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}
