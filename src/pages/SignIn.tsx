import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, MailCheck } from 'lucide-react';
import { supabase } from '../lib/cloud';
import { SUPABASE_KEY, SUPABASE_URL } from '../lib/config';
import { Field, inputClass, Logo, PrimaryButton } from '../components/ui';

type Mode = 'in' | 'up' | 'forgot';
const home = () => `${window.location.origin}/`;

/** Supabase's messages, in words people can act on. */
export function authMessage(err: { message: string; code?: string; status?: number }): string {
  switch (err.code) {
    case 'invalid_credentials': return 'That email and password don’t match. Try again, or reset your password.';
    case 'email_not_confirmed': return 'Check your inbox first and tap the link we sent you.';
    case 'user_already_exists':
    case 'email_exists': return 'There’s already an account with that email. Sign in instead.';
    case 'weak_password': return 'Pick a stronger password: 8 characters or more, and not a common one.';
    case 'same_password': return 'That’s your current password. Pick a new one.';
    case 'email_address_invalid':
    case 'validation_failed': return 'That email doesn’t look right.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Too many tries. Wait a few minutes, then try again.';
    case 'signup_disabled': return 'New accounts are closed right now.';
  }
  return /fetch|network/i.test(err.message) || !navigator.onLine ? 'No internet. Connect and try again.' : 'That didn’t work. Try again in a moment.';
}

export function SignIn() {
  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<'confirm' | 'reset' | null>(null);
  const [google, setGoogle] = useState(false);

  // The Google button shows up by itself once Google is switched on in Supabase.
  useEffect(() => {
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
      .then((r) => r.json())
      .then((s) => setGoogle(s?.external?.google === true))
      .catch(() => {});
  }, []);

  const go = (m: Mode) => {
    setMode(m);
    setError('');
    setSent(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const mail = email.trim();
    if (mode === 'in') {
      const { error: err } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (err) setError(authMessage(err));
    } else if (mode === 'up') {
      const { data, error: err } = await supabase.auth.signUp({ email: mail, password, options: { emailRedirectTo: home() } });
      if (err) setError(authMessage(err));
      // No session means the email has to be confirmed first.
      else if (!data.session) setSent('confirm');
    } else {
      const { error: err } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: home() });
      if (err) setError(authMessage(err));
      else setSent('reset');
    }
    setBusy(false);
  };

  const withGoogle = async () => {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: home() } });
    if (err) setError(authMessage(err));
  };

  if (sent)
    return (
      <Frame>
        <div className="fade-up text-center" role="status">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-accent-soft text-accent-text"><MailCheck size={28} /></span>
          <h1 className="title mt-5 text-[28px] font-bold">Check your email</h1>
          <p className="mx-auto mt-3 max-w-[320px] text-[16px] leading-relaxed text-muted">
            {sent === 'confirm' ? <>We sent a link to <b className="font-semibold text-ink">{email.trim()}</b>. Tap it, then come back and sign in.</> : <>If <b className="font-semibold text-ink">{email.trim()}</b> has an account, a link to pick a new password is on its way.</>}
          </p>
          <PrimaryButton className="mt-7" onClick={() => go('in')}>Back to sign in</PrimaryButton>
        </div>
      </Frame>
    );

  const title = { in: 'Welcome back', up: 'Make your account', forgot: 'Reset your password' }[mode];
  return (
    <Frame>
      <div key={mode} className="fade-up">
        <h1 className="title text-[32px] font-bold">{title}</h1>
        <p className="mt-2.5 text-[16px] leading-snug text-muted">
          {{ in: 'Snap your food, see what it does for you.', up: 'Snap your food, see what it does for you. Free to use.', forgot: 'Tell us your email and we’ll send you a link.' }[mode]}
        </p>
        {google && mode !== 'forgot' && (
          <>
            <button type="button" onClick={withGoogle} className="press mt-7 flex h-14 w-full items-center justify-center gap-3 rounded-full border border-line bg-card text-[17px] font-semibold">
              <GoogleMark /> Continue with Google
            </button>
            <p className="mt-5 flex items-center gap-3 text-[14px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</p>
          </>
        )}
        <form onSubmit={submit} className={`space-y-4 ${google && mode !== 'forgot' ? 'mt-5' : 'mt-7'}`}>
          <Field label="Email">
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" required className={inputClass} />
          </Field>
          {mode !== 'forgot' && <PasswordField value={password} onChange={setPassword} fresh={mode === 'up'} />}
          {error && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-[15px] leading-snug text-danger">{error}</p>}
          <PrimaryButton type="submit" disabled={busy}>{busy ? 'One second…' : { in: 'Sign in', up: 'Create account', forgot: 'Send the link' }[mode]}</PrimaryButton>
        </form>
        {mode === 'in' && <button onClick={() => go('forgot')} className="press mx-auto mt-2 block h-11 px-3 text-[15px] font-medium text-muted">Forgot your password?</button>}
        <p className="mt-4 text-center text-[16px] text-muted">
          {mode === 'in' ? 'New here?' : mode === 'up' ? 'Already have an account?' : 'Remembered it?'}{' '}
          <button onClick={() => go(mode === 'in' ? 'up' : 'in')} className="press h-11 px-1 font-semibold text-ink underline underline-offset-4">{mode === 'in' ? 'Create an account' : 'Sign in'}</button>
        </p>
        {mode === 'up' && <p className="mt-3 text-center text-[13px] leading-relaxed text-muted">You need to be 13 or older. Only you can see what you log. Photos and questions you give the AI are sent to OpenAI to be answered.</p>}
      </div>
    </Frame>
  );
}

/** After tapping the link in a "reset password" email. */
export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError(authMessage(err));
    else onDone();
  };
  return (
    <Frame>
      <h1 className="title text-[32px] font-bold">Pick a new password</h1>
      <form onSubmit={save} className="mt-7 space-y-4">
        <PasswordField value={password} onChange={setPassword} fresh />
        {error && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-[15px] leading-snug text-danger">{error}</p>}
        <PrimaryButton type="submit" disabled={busy}>Save password</PrimaryButton>
      </form>
    </Frame>
  );
}

function PasswordField({ value, onChange, fresh }: { value: string; onChange: (v: string) => void; fresh: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Field label="Password" hint={fresh ? '8 characters or more' : undefined}>
        <input value={value} onChange={(e) => onChange(e.target.value)} type={show ? 'text' : 'password'} name="password" autoComplete={fresh ? 'new-password' : 'current-password'} minLength={fresh ? 8 : undefined} required className={`${inputClass} pr-14`} />
      </Field>
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="press absolute top-[29px] right-1.5 grid size-11 place-items-center rounded-full text-muted">
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
}

export function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="sky" aria-hidden />
      <main className="relative mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-6" style={{ paddingTop: 'calc(var(--safe-t) + 28px)', paddingBottom: 'calc(var(--safe-b) + 28px)' }}>
        <p className="flex items-center gap-2 text-[20px] font-bold tracking-[-0.03em]"><Logo size={34} /> GainTrack</p>
        <div className="my-auto py-10">{children}</div>
      </main>
    </>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.6 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}
