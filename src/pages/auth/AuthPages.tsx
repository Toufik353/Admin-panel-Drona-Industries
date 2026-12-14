import { ArrowLeft, CheckCircle2, ClipboardList, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Brand } from '../../components/Layout';
import { Alert, Button, FullPageSpinner, PasswordField, TextField } from '../../components/ui';
import { ApiError, api, errorMessage } from '../../lib/api';
import { passwordProblem } from '../../lib/constants';
import { useDocumentTitle, useFetch } from '../../lib/hooks';
import type { Admin } from '../../lib/types';

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Brand />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2>One place to onboard and manage your dealer network.</h2>
          <p>Create dealer accounts, control who can sign in to the dealer app, and keep a record of every change.</p>
          <ul>
            <li><Users /> Onboard dealers with a guided, validated form</li>
            <li><ShieldCheck /> Activate, suspend or revoke app access instantly</li>
            <li><ClipboardList /> Full audit trail of admin and dealer activity</li>
          </ul>
        </div>
        <span className="small" style={{ color: '#6c7586' }}>Authorised personnel only</span>
      </aside>
      <main className="auth-main">
        <div className="auth-card">{children}</div>
      </main>
    </div>
  );
}

type Session = { accessToken: string; admin: Admin };
const setupStatus = () => api<{ needsSetup: boolean; requiresSetupToken: boolean }>('/admin/auth/setup-status', { auth: false });

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { acceptSession } = useAuth();
  const setup = useFetch(setupStatus, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (setup.loading && !setup.data) return <FullPageSpinner />;
  if (setup.data?.needsSetup) return <Navigate to="/setup" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      acceptSession(await api<Session>('/admin/auth/login', { method: 'POST', body: { email, password }, auth: false }));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1>Sign in</h1>
      <p>Use your owner or admin account.</p>
      <form onSubmit={submit} noValidate>
        {setup.error && <Alert>{setup.error}</Alert>}
        {error && <Alert>{error}</Alert>}
        <TextField label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        <PasswordField label="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" variant="primary" className="block" loading={busy} disabled={!email || !password}>Sign in</Button>
      </form>
      <div className="foot"><Link to="/forgot-password">Forgot your password?</Link></div>
    </AuthShell>
  );
}

export function SetupPage() {
  useDocumentTitle('Set up');
  const { acceptSession } = useAuth();
  const setup = useFetch(setupStatus, []);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', setupToken: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (setup.loading && !setup.data) return <FullPageSpinner />;
  if (setup.data && !setup.data.needsSetup) return <Navigate to="/login" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (form.name.trim().length < 2) found.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) found.email = 'Enter a valid email address.';
    const problem = passwordProblem(form.password);
    if (problem) found.password = problem;
    if (form.confirm !== form.password) found.confirm = 'The passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    try {
      const { confirm: _confirm, setupToken, ...body } = form;
      acceptSession(
        await api<Session>('/admin/auth/setup', { method: 'POST', body: { ...body, ...(setupToken ? { setupToken } : {}) }, auth: false }),
      );
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1>Create the owner account</h1>
      <p>This portal has no accounts yet. The first account becomes the owner and can add other admins later.</p>
      <form onSubmit={submit} noValidate>
        {error && <Alert>{error}</Alert>}
        <TextField label="Your name" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} autoFocus />
        <TextField label="Email" type="email" autoComplete="username" value={form.email} onChange={set('email')} error={errors.email} />
        <PasswordField label="Password" autoComplete="new-password" value={form.password} onChange={set('password')} error={errors.password} hint="At least 10 characters, with a letter and a number." />
        <PasswordField label="Confirm password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
        {setup.data?.requiresSetupToken && (
          <PasswordField label="Setup token" value={form.setupToken} onChange={set('setupToken')} hint="The SETUP_TOKEN value configured on the server." />
        )}
        <Button type="submit" variant="primary" className="block" loading={busy}>Create account</Button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/admin/auth/forgot-password', { method: 'POST', body: { email }, auth: false });
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1>Reset your password</h1>
      {sent ? (
        <>
          <p>If <b>{email}</b> belongs to an admin account, a reset link has been sent. It expires in 60 minutes.</p>
          <Alert kind="info">No email? An owner can also issue a reset link from Admin users.</Alert>
        </>
      ) : (
        <>
          <p>Enter your account email and we'll send a link to choose a new password.</p>
          <form onSubmit={submit} noValidate>
            {error && <Alert>{error}</Alert>}
            <TextField label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            <Button type="submit" variant="primary" className="block" loading={busy} disabled={!email}>Send reset link</Button>
          </form>
        </>
      )}
      <div className="foot"><Link to="/login"><ArrowLeft size={14} style={{ verticalAlign: -2 }} /> Back to sign in</Link></div>
    </AuthShell>
  );
}

interface TokenInfo {
  purpose: 'invite' | 'reset';
  accountType: 'admin' | 'dealer';
  name: string;
  businessName: string | null;
  dealerCode: string | null;
  email: string;
}

/** Landing page for invitation and reset links, for admins and dealers alike. */
export function SetPasswordPage() {
  useDocumentTitle('Set password');
  const navigate = useNavigate();
  // The token arrives in the URL fragment and is removed from the address bar once read.
  const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
  const [token, setToken] = useState(readToken);
  const [info, setInfo] = useState<TokenInfo | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [fatalTitle, setFatalTitle] = useState('Link not valid');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ accountType: 'admin' | 'dealer' } | null>(null);

  // Pasting another link into the same tab only changes the fragment, so watch for that too.
  useEffect(() => {
    const onHash = () => {
      const next = readToken();
      if (!next) return;
      setInfo(null);
      setFatal(null);
      setDone(null);
      setToken(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!token) return setFatal('This link is incomplete. Open the full link you were sent.');
    window.history.replaceState(null, '', window.location.pathname);
    api<TokenInfo>('/account/token/inspect', { method: 'POST', body: { token }, auth: false }).then(setInfo, (err) => {
      setFatalTitle(err instanceof ApiError && err.code === 'invalid_token' ? 'Link not valid' : "Couldn't open this link");
      setFatal(errorMessage(err));
    });
  }, [token]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    const problem = passwordProblem(password);
    if (problem) found.password = problem;
    if (confirm !== password) found.confirm = 'The passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    try {
      setDone(await api('/account/token/complete', { method: 'POST', body: { token, password }, auth: false }));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'invalid_token') setFatal(err.message);
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (fatal) {
    return (
      <AuthShell>
        <h1>{fatalTitle}</h1>
        <p>{fatal}</p>
        <div className="foot" style={{ textAlign: 'left' }}><Link to="/login">Go to admin sign in</Link></div>
      </AuthShell>
    );
  }
  if (!info) return <FullPageSpinner />;

  if (done) {
    return (
      <AuthShell>
        <CheckCircle2 size={40} color="#0aac23" aria-hidden />
        <h1 style={{ marginTop: 10 }}>Password set</h1>
        {done.accountType === 'dealer' ? (
          <p>Your dealer account is ready. Open the dealer mobile app and sign in with your email or mobile number and this password.</p>
        ) : (
          <>
            <p>You can now sign in to the admin portal.</p>
            <Button variant="primary" className="block" onClick={() => navigate('/login')}>Go to sign in</Button>
          </>
        )}
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1>{info.purpose === 'invite' ? 'Activate your account' : 'Choose a new password'}</h1>
      <p>
        {info.accountType === 'dealer'
          ? <>Hello {info.name}. Set a password for <b>{info.businessName}</b> (Dealer ID <span className="mono">{info.dealerCode}</span>).</>
          : <>Hello {info.name}. Set a password for the admin account {info.email}.</>}
      </p>
      <form onSubmit={submit} noValidate>
        {error && <Alert>{error}</Alert>}
        <PasswordField label="New password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint="At least 10 characters, with a letter and a number." autoFocus />
        <PasswordField label="Confirm password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
        <Button type="submit" variant="primary" className="block" loading={busy}>Set password</Button>
      </form>
    </AuthShell>
  );
}
