import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Card, EmptyState, PageHeader, PasswordField, TextField, useToast } from '../components/ui';
import { ApiError, api, errorMessage } from '../lib/api';
import { BRAND, passwordProblem } from '../lib/constants';
import { formatDateTime } from '../lib/format';
import { useDocumentTitle } from '../lib/hooks';
import type { Admin } from '../lib/types';
import { SearchX } from 'lucide-react';

export function SettingsPage() {
  useDocumentTitle('Settings');
  const { admin, updateAdmin, acceptSession } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(admin?.name ?? '');
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    setSavingName(true);
    try {
      updateAdmin((await api<{ admin: Admin }>('/admin/auth/me', { method: 'PATCH', body: { name } })).admin);
      toast('success', 'Profile saved.');
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!pw.currentPassword) found.currentPassword = 'Enter your current password.';
    const problem = passwordProblem(pw.newPassword);
    if (problem) found.newPassword = problem;
    if (pw.confirm !== pw.newPassword) found.confirm = 'The passwords do not match.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSavingPw(true);
    setError(null);
    try {
      const { confirm: _confirm, ...body } = pw;
      acceptSession(await api('/admin/auth/change-password', { method: 'POST', body }));
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      toast('success', 'Password changed. Other devices have been signed out.');
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else setError(errorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account for this portal." />
      <div className="grid cols-2">
        <Card title="Profile">
          <form onSubmit={saveName} className="stack" style={{ gap: 14 }}>
            <TextField label="Name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
            <TextField label="Email" value={admin?.email ?? ''} readOnly hint="Contact an owner to change your sign-in email." />
            <div className="kv"><span>Role</span><b style={{ textTransform: 'capitalize' }}>{admin?.role}</b></div>
            <div className="kv"><span>Last sign-in</span><span>{formatDateTime(admin?.lastLoginAt)}</span></div>
            <div><Button type="submit" variant="primary" loading={savingName} disabled={name.trim().length < 2 || name.trim() === admin?.name}>Save profile</Button></div>
          </form>
        </Card>
        <Card title="Change password" subtitle="Changing it signs you out on every other device.">
          <form onSubmit={savePassword} className="stack" style={{ gap: 14 }} noValidate>
            {error && <Alert>{error}</Alert>}
            <PasswordField label="Current password" autoComplete="current-password" value={pw.currentPassword} error={errors.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
            <PasswordField label="New password" autoComplete="new-password" value={pw.newPassword} error={errors.newPassword} hint="At least 10 characters, with a letter and a number." onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
            <PasswordField label="Confirm new password" autoComplete="new-password" value={pw.confirm} error={errors.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            <div><Button type="submit" variant="primary" loading={savingPw}>Change password</Button></div>
          </form>
        </Card>
        <Card title="About">
          <div className="kv"><span>Organisation</span><b>{BRAND.company}</b></div>
          <div className="kv"><span>Portal</span><span>{BRAND.product}</span></div>
          <div className="kv"><span>Dealer accounts</span><span>Shared with the dealer mobile app</span></div>
        </Card>
      </div>
    </>
  );
}

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="card">
      <EmptyState icon={<SearchX />} title="Page not found" action={<Link className="btn primary" to="/">Go to dashboard</Link>}>
        The page you are looking for does not exist or has moved.
      </EmptyState>
    </div>
  );
}
