import { KeyRound, ShieldCheck, UserCheck, UserPlus, UserX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { CredentialsDialog } from '../components/CredentialsDialog';
import { Alert, Button, ConfirmDialog, ErrorState, Menu, Modal, PageHeader, SelectField, Spinner, TextField, useToast } from '../components/ui';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatDate, initials, timeAgo } from '../lib/format';
import { useDocumentTitle, useFetch } from '../lib/hooks';
import type { Admin, Credentials, Role } from '../lib/types';

export function AdminUsersPage() {
  useDocumentTitle('Admin users');
  const { admin: me } = useAuth();
  const toast = useToast();
  const users = useFetch(() => api<{ items: Admin[] }>('/admin/users'), []);
  const [adding, setAdding] = useState(false);
  const [credentials, setCredentials] = useState<{ credentials: Credentials; name: string } | null>(null);
  const [confirm, setConfirm] = useState<{ user: Admin; patch: { isActive?: boolean; role?: Role }; title: string; text: string; danger?: boolean } | null>(null);

  const sendLink = async (user: Admin) => {
    try {
      const res = await api<{ credentials: Credentials }>(`/admin/users/${user.id}/password-link`, { method: 'POST' });
      setCredentials({ credentials: res.credentials, name: user.name });
    } catch (err) {
      toast('error', errorMessage(err));
    }
  };

  return (
    <>
      <PageHeader
        title="Admin users"
        subtitle="People who can sign in to this portal. Owners can also manage this list; admins cannot."
        actions={<Button variant="primary" icon={<UserPlus />} onClick={() => setAdding(true)}>Add admin</Button>}
      />
      <div className="card">
        {users.loading && !users.data ? <Spinner /> : users.error && !users.data ? <ErrorState message={users.error} onRetry={users.reload} /> : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Name</th><th>Role</th><th>Status</th><th className="right">Assigned dealers</th><th>Last sign-in</th><th>Added</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {users.data?.items.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="row">
                        <span className="avatar">{initials(u.name)}</span>
                        <div>
                          <div className="cell-main">{u.name} {u.id === me?.id && <span className="faint" style={{ fontWeight: 400 }}>(you)</span>}</div>
                          <div className="cell-sub">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td><span className={`badge plain ${u.role === 'owner' ? 'info' : ''}`}>{u.role === 'owner' ? 'Owner' : 'Admin'}</span></td>
                    <td>
                      {!u.isActive ? <span className="badge">Disabled</span> : !u.hasPassword ? <span className="badge pending">Invited</span> : <span className="badge ok">Active</span>}
                    </td>
                    <td className="right num">{u.dealerCount}</td>
                    <td className="nowrap">{timeAgo(u.lastLoginAt)}</td>
                    <td className="nowrap">{formatDate(u.createdAt)}</td>
                    <td className="right">
                      <Menu label={`Actions for ${u.name}`}>
                        {(close) => (
                          <>
                            <button role="menuitem" disabled={!u.isActive} onClick={() => { close(); sendLink(u); }}>
                              <KeyRound /> {u.hasPassword ? 'Create password reset link' : 'Create new invitation link'}
                            </button>
                            {u.id !== me?.id && (
                              <>
                                <button role="menuitem" onClick={() => {
                                  close();
                                  const role: Role = u.role === 'owner' ? 'admin' : 'owner';
                                  setConfirm({
                                    user: u, patch: { role }, title: role === 'owner' ? 'Make owner' : 'Change to admin',
                                    text: role === 'owner'
                                      ? `${u.name} will be able to add, disable and change the role of admin users, including you.`
                                      : `${u.name} will keep access to dealers but will no longer be able to manage admin users.`,
                                  });
                                }}>
                                  <ShieldCheck /> {u.role === 'owner' ? 'Change to admin' : 'Make owner'}
                                </button>
                                <hr />
                                {u.isActive ? (
                                  <button role="menuitem" className="danger" onClick={() => {
                                    close();
                                    setConfirm({ user: u, patch: { isActive: false }, title: 'Disable admin', danger: true, text: `${u.name} will be signed out immediately and will not be able to sign in.` });
                                  }}><UserX /> Disable</button>
                                ) : (
                                  <button role="menuitem" onClick={() => {
                                    close();
                                    setConfirm({ user: u, patch: { isActive: true }, title: 'Enable admin', text: `${u.name} will be able to sign in again.` });
                                  }}><UserCheck /> Enable</button>
                                )}
                              </>
                            )}
                          </>
                        )}
                      </Menu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adding && (
        <AddAdminDialog
          onClose={() => setAdding(false)}
          onDone={(admin, creds) => {
            setAdding(false);
            setCredentials({ credentials: creds, name: admin.name });
            users.reload();
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog title={confirm.title} confirmLabel={confirm.title} danger={confirm.danger} onClose={() => setConfirm(null)}
          onConfirm={async () => {
            try {
              await api(`/admin/users/${confirm.user.id}`, { method: 'PATCH', body: confirm.patch });
              toast('success', 'Admin updated.');
              users.reload();
            } catch (err) {
              toast('error', errorMessage(err));
            }
            setConfirm(null);
          }}>
          {confirm.text}
        </ConfirmDialog>
      )}
      {credentials && <CredentialsDialog credentials={credentials.credentials} recipient={credentials.name} onClose={() => setCredentials(null)} />}
    </>
  );
}

function AddAdminDialog({ onClose, onDone }: { onClose: () => void; onDone: (admin: Admin, credentials: Credentials) => void }) {
  const [form, setForm] = useState({ name: '', email: '', role: 'admin' as Role });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (form.name.trim().length < 2) found.name = 'Enter a name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) found.email = 'Enter a valid email address.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api<{ admin: Admin; credentials: Credentials }>('/admin/users', { method: 'POST', body: form });
      onDone(res.admin, res.credentials);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Add admin" onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack" style={{ gap: 14, paddingBottom: 18 }}>
        {error && <Alert>{error}</Alert>}
        <TextField label="Name" value={form.name} error={errors.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField label="Email" type="email" value={form.email} error={errors.email} maxLength={200} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <SelectField label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
          hint={form.role === 'owner' ? 'Full access, including managing admin users.' : 'Can manage dealers and price lists, but not admin users.'}>
          <option value="admin">Admin</option>
          <option value="owner">Owner</option>
        </SelectField>
        <p className="small muted">They set their own password using a single-use invitation link.</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="primary" loading={busy}>Add admin</Button>
        </div>
      </form>
    </Modal>
  );
}
