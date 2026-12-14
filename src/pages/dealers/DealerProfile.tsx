import {
  ArrowLeft, Ban, CircleCheck, CirclePause, Download, FileText, History, ImagePlus, KeyRound, LogOut, Mail, Pencil, Trash2, Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CredentialsDialog } from '../../components/CredentialsDialog';
import {
  Alert, Button, Card, ConfirmDialog, DealerAvatar, EmptyState, ErrorState, Modal, PageHeader, Pagination, Spinner, StatusBadge, useToast,
} from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { STATUS_HELP } from '../../lib/constants';
import { formatBytes, formatDate, formatDateTime, timeAgo } from '../../lib/format';
import { useDocumentTitle, useFetch } from '../../lib/hooks';
import type { AuditEntry, Credentials, Dealer, DealerDocument, DealerStatus, Paged } from '../../lib/types';
import { StatusDialog } from './StatusDialog';
import { DealerOrdersTab } from '../Orders';

interface ProfileData {
  dealer: Dealer;
  documentCount: number;
  pendingInvite: { expiresAt: string; issuedAt: string } | null;
  activeSessions: number;
}

type Tab = 'overview' | 'orders' | 'documents' | 'activity' | 'account';

export function DealerProfilePage() {
  const { id } = useParams();
  const toast = useToast();
  const profile = useFetch(() => api<ProfileData>(`/admin/dealers/${id}`), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [statusTo, setStatusTo] = useState<DealerStatus | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);
  const photoInput = useRef<HTMLInputElement>(null);
  useDocumentTitle(profile.data?.dealer.businessName ?? 'Dealer');

  if (profile.error && !profile.data) {
    return (
      <>
        <Link className="crumb" to="/dealers"><ArrowLeft /> Dealers</Link>
        <div className="card"><ErrorState message={profile.error} onRetry={profile.reload} /></div>
      </>
    );
  }
  if (!profile.data) return <Spinner />;
  const { dealer } = profile.data;

  const uploadPhoto = async (file?: File) => {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    try {
      await api(`/admin/dealers/${dealer.id}/photo`, { method: 'PUT', form });
      toast('success', 'Profile photo updated.');
      setPhotoVersion((v) => v + 1);
      profile.reload();
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      if (photoInput.current) photoInput.current.value = '';
    }
  };

  return (
    <>
      <PageHeader
        back={<Link className="crumb" to="/dealers"><ArrowLeft /> Dealers</Link>}
        title="Dealer profile"
        actions={
          <>
            {dealer.status !== 'active' && dealer.status !== 'pending' && <Button icon={<CircleCheck />} onClick={() => setStatusTo('active')}>Activate</Button>}
            {dealer.status !== 'inactive' && <Button icon={<CirclePause />} onClick={() => setStatusTo('inactive')}>Deactivate</Button>}
            {dealer.status !== 'suspended' && <Button icon={<Ban />} onClick={() => setStatusTo('suspended')}>Suspend</Button>}
            <Link className="btn primary" to={`/dealers/${dealer.id}/edit`}><Pencil /> Edit</Link>
          </>
        }
      />

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="profile-head">
          <DealerAvatar id={dealer.id} name={dealer.businessName} hasPhoto={dealer.hasPhoto} large version={photoVersion} />
          <div className="grow">
            <div className="row wrap">
              <h1>{dealer.businessName}</h1>
              <StatusBadge status={dealer.status} />
            </div>
            <div className="muted">
              <span className="mono">{dealer.dealerCode}</span> · {dealer.fullName} · {dealer.city}, {dealer.state}
            </div>
            <div className="small faint">{STATUS_HELP[dealer.status]}{dealer.statusReason ? ` · Reason: ${dealer.statusReason}` : ''}</div>
          </div>
          <input ref={photoInput} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
          <Button size="sm" icon={<ImagePlus />} onClick={() => photoInput.current?.click()}>{dealer.hasPhoto ? 'Change photo' : 'Add photo'}</Button>
        </div>
        <div className="tabs" role="tablist">
          {([['overview', 'Overview'], ['orders', 'Orders & level'], ['documents', 'Documents'], ['activity', 'Activity'], ['account', 'Account & access']] as [Tab, string][]).map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
              {label} {key === 'documents' && <span className="n">{profile.data?.documentCount}</span>}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && <Overview dealer={dealer} />}
      {tab === 'orders' && <DealerOrdersTab dealerId={dealer.id} />}
      {tab === 'documents' && <Documents dealer={dealer} onChange={profile.reload} />}
      {tab === 'activity' && <ActivityTab dealerId={dealer.id} />}
      {tab === 'account' && <Account data={profile.data} onChange={profile.reload} onStatus={setStatusTo} />}

      {statusTo && (
        <StatusDialog dealer={dealer} to={statusTo} onClose={() => setStatusTo(null)} onDone={() => { setStatusTo(null); profile.reload(); }} />
      )}
    </>
  );
}

const Item = ({ label, value, full, mono }: { label: string; value?: string | null; full?: boolean; mono?: boolean }) => (
  <div className={full ? 'full' : ''}>
    <dt>{label}</dt>
    <dd className={mono ? 'mono' : ''} style={{ whiteSpace: full ? 'pre-wrap' : undefined }}>{value || '—'}</dd>
  </div>
);

function Overview({ dealer }: { dealer: Dealer }) {
  return (
    <div className="grid cols-2">
      <Card title="Personal information">
        <dl className="dl" style={{ margin: 0 }}>
          <Item label="Dealer full name" value={dealer.fullName} />
          <Item label="Contact person" value={dealer.contactPerson} />
          <Item label="Mobile number" value={dealer.mobile} />
          <Item label="Email address" value={dealer.email} />
        </dl>
      </Card>
      <Card title="Business information">
        <dl className="dl" style={{ margin: 0 }}>
          <Item label="Business name" value={dealer.businessName} />
          <Item label="Business type" value={dealer.businessType} />
          <Item label="Registration number" value={dealer.registrationNumber} mono />
          <Item label="GST number" value={dealer.gstNumber} mono />
          <Item label="Address" value={`${dealer.address}\n${dealer.city}, ${dealer.state} ${dealer.pinCode}\n${dealer.country}`} full />
        </dl>
      </Card>
      <Card title="Account">
        <dl className="dl" style={{ margin: 0 }}>
          <Item label="Dealer ID" value={dealer.dealerCode} mono />
          <Item label="Assigned admin" value={dealer.assignedAdminName} />
          <Item label="Created" value={`${formatDateTime(dealer.createdAt)}${dealer.createdByName ? ` by ${dealer.createdByName}` : ''}`} />
          <Item label="Activated" value={dealer.activatedAt ? formatDateTime(dealer.activatedAt) : 'Not yet'} />
          <Item label="Last login" value={dealer.lastLoginAt ? formatDateTime(dealer.lastLoginAt) : 'Never'} />
          <Item label="Last updated" value={formatDateTime(dealer.updatedAt)} />
        </dl>
      </Card>
      <Card title="Notes">
        <dl className="dl" style={{ margin: 0 }}>
          <Item label="Dealer notes" value={dealer.notes} full />
          <Item label="Internal admin remarks (not visible to the dealer)" value={dealer.internalRemarks} full />
        </dl>
      </Card>
    </div>
  );
}

function Documents({ dealer, onChange }: { dealer: Dealer; onChange: () => void }) {
  const toast = useToast();
  const docs = useFetch(() => api<{ items: DealerDocument[] }>(`/admin/dealers/${dealer.id}/documents`), [dealer.id]);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<DealerDocument | null>(null);
  const [draft, setDraft] = useState<{ file: File; kind: string; label: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const upload = async () => {
    if (!draft) return;
    setUploading(true);
    const form = new FormData();
    form.append('file', draft.file);
    form.append('kind', draft.kind);
    if (draft.label.trim()) form.append('label', draft.label.trim());
    try {
      await api(`/admin/dealers/${dealer.id}/documents`, { method: 'POST', form });
      toast('success', 'File uploaded.');
      setDraft(null);
      docs.reload();
      onChange();
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card
      title="Documents and attachments"
      subtitle="PDF, JPG, PNG or WebP, up to 10 MB each. Only admins can see these."
      actions={
        <>
          <input ref={input} type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(e) => { const file = e.target.files?.[0]; if (file) setDraft({ file, kind: 'document', label: '' }); e.target.value = ''; }} />
          <Button icon={<Upload />} onClick={() => input.current?.click()}>Upload file</Button>
        </>
      }
    >
      {docs.loading && !docs.data ? <Spinner /> : docs.error && !docs.data ? <ErrorState message={docs.error} onRetry={docs.reload} /> : docs.data?.items.length === 0 ? (
        <EmptyState icon={<FileText />} title="No files yet">Upload the dealer's GST certificate, registration proof or other supporting files.</EmptyState>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {docs.data?.items.map((doc) => (
            <div className="file-row" key={doc.id}>
              <span className="fi"><FileText /></span>
              <div className="grow">
                <div className="cell-main" style={{ overflowWrap: 'anywhere' }}>{doc.label || doc.originalName}</div>
                <div className="cell-sub">
                  {doc.label ? `${doc.originalName} · ` : ''}{formatBytes(doc.sizeBytes)} · {formatDate(doc.createdAt)}{doc.uploadedByName ? ` · ${doc.uploadedByName}` : ''}
                </div>
              </div>
              <span className="badge plain">{doc.kind === 'document' ? 'Document' : 'Attachment'}</span>
              <Button size="sm" icon={<Download />} aria-label={`Download ${doc.originalName}`}
                onClick={() => downloadFile(`/admin/dealers/${dealer.id}/documents/${doc.id}/download`, doc.originalName).catch((e) => toast('error', errorMessage(e)))} />
              <Button size="sm" variant="ghost" icon={<Trash2 />} aria-label={`Delete ${doc.originalName}`} onClick={() => setRemoving(doc)} />
            </div>
          ))}
        </div>
      )}

      {draft && (
        <Modal title="Upload file" onClose={() => setDraft(null)} footer={
          <>
            <Button onClick={() => setDraft(null)} disabled={uploading}>Cancel</Button>
            <Button variant="primary" loading={uploading} onClick={upload}>Upload</Button>
          </>
        }>
          <div className="stack" style={{ gap: 12 }}>
            <div className="file-row">
              <span className="fi"><FileText /></span>
              <div className="grow"><div className="cell-main" style={{ overflowWrap: 'anywhere' }}>{draft.file.name}</div><div className="cell-sub">{formatBytes(draft.file.size)}</div></div>
            </div>
            <div className="field">
              <label htmlFor="doc-label">Label <span className="opt">(optional)</span></label>
              <input id="doc-label" className="input" maxLength={120} placeholder="e.g. GST certificate" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="doc-kind">Type</label>
              <select id="doc-kind" className="select" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
                <option value="document">Document</option>
                <option value="attachment">Supporting attachment</option>
              </select>
            </div>
          </div>
        </Modal>
      )}

      {removing && (
        <ConfirmDialog title="Delete file" confirmLabel="Delete file" danger onClose={() => setRemoving(null)}
          onConfirm={async () => {
            try {
              await api(`/admin/dealers/${dealer.id}/documents/${removing.id}`, { method: 'DELETE' });
              toast('success', 'File deleted.');
              docs.reload();
              onChange();
            } catch (err) {
              toast('error', errorMessage(err));
            }
            setRemoving(null);
          }}>
          "{removing.label || removing.originalName}" will be permanently deleted. This cannot be undone.
        </ConfirmDialog>
      )}
    </Card>
  );
}

export function ChangeList({ changes }: { changes: Record<string, unknown> | null }) {
  if (!changes || !Object.keys(changes).length) return null;
  const show = (v: unknown) => (v === null || v === '' ? 'empty' : String(v));
  return (
    <div className="changes">
      {Object.entries(changes).map(([field, value]) => {
        const diff = value && typeof value === 'object' && 'to' in (value as object) ? (value as { from: unknown; to: unknown }) : null;
        return (
          <div key={field}>
            <b>{field}:</b> {diff ? <><s>{show(diff.from)}</s> → {show(diff.to)}</> : show(value)}
          </div>
        );
      })}
    </div>
  );
}

function ActivityTab({ dealerId }: { dealerId: string }) {
  const [page, setPage] = useState(1);
  const log = useFetch(() => api<Paged<AuditEntry>>(`/admin/dealers/${dealerId}/activity`, { query: { page, pageSize: 15 } }), [dealerId, page]);
  return (
    <Card title="Activity" subtitle="Everything admins and the dealer have done on this account." flush>
      {log.loading && !log.data ? <Spinner /> : log.error && !log.data ? <ErrorState message={log.error} onRetry={log.reload} /> : (
        <>
          <div className="card-body">
            <ul className="timeline">
              {log.data?.items.map((a) => (
                <li key={a.id}>
                  <span className="ic"><History /></span>
                  <div>
                    <div>{a.summary}</div>
                    <div className="cell-sub">
                      {a.actorType === 'dealer' ? 'Dealer' : a.actorLabel ?? 'System'} · <span title={timeAgo(a.createdAt)}>{formatDateTime(a.createdAt)}</span>
                    </div>
                    <ChangeList changes={a.changes} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {log.data && <Pagination page={log.data.page} pageSize={log.data.pageSize} total={log.data.total} onPage={setPage} />}
        </>
      )}
    </Card>
  );
}

function Account({ data, onChange, onStatus }: { data: ProfileData; onChange: () => void; onStatus: (s: DealerStatus) => void }) {
  const { dealer, pendingInvite, activeSessions } = data;
  const toast = useToast();
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const issue = async (key: string, path: string, body?: unknown) => {
    setBusy(key);
    try {
      const res = await api<{ credentials: Credentials }>(path, { method: 'POST', body });
      setResetOpen(false);
      setCredentials(res.credentials);
      onChange();
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid cols-2">
      <Card title="Access to the dealer app">
        <div className="action-row">
          <div>
            <b>Account status</b>
            <p>{STATUS_HELP[dealer.status]}.{dealer.statusChangedAt ? ` Since ${formatDate(dealer.statusChangedAt)}.` : ''}</p>
          </div>
          <StatusBadge status={dealer.status} />
        </div>

        {!dealer.hasPassword ? (
          <div className="action-row">
            <div>
              <b>Invitation</b>
              <p>
                {pendingInvite
                  ? `An invitation is outstanding and expires ${formatDateTime(pendingInvite.expiresAt)}. Issuing a new one cancels it.`
                  : 'No valid invitation is outstanding. Issue a new link so the dealer can set a password.'}
              </p>
            </div>
            <Button icon={<Mail />} loading={busy === 'invite'} disabled={dealer.status !== 'pending'} onClick={() => issue('invite', `/admin/dealers/${dealer.id}/invite`)}>
              {pendingInvite ? 'Issue new link' : 'Issue invitation'}
            </Button>
          </div>
        ) : (
          <div className="action-row">
            <div>
              <b>Reset password</b>
              <p>Send a reset link or issue a temporary password.{dealer.mustChangePassword ? ' A temporary password is currently in place.' : ''}</p>
            </div>
            <Button icon={<KeyRound />} disabled={dealer.status !== 'active'} onClick={() => setResetOpen(true)}>Reset password</Button>
          </div>
        )}

        <div className="action-row">
          <div>
            <b>Revoke mobile app access</b>
            <p>
              Signs the dealer out of every device now ({activeSessions} active session{activeSessions === 1 ? '' : 's'}). They can sign in again with their password; to block that, deactivate or suspend the account.
            </p>
          </div>
          <Button icon={<LogOut />} onClick={() => setRevokeOpen(true)}>Sign out everywhere</Button>
        </div>

        <div className="action-row">
          <div>
            <b>{dealer.status === 'suspended' ? 'Suspended' : 'Suspend account'}</b>
            <p>{dealer.status === 'suspended' ? `Reason: ${dealer.statusReason ?? 'not given'}` : 'Blocks sign-in immediately and records the reason.'}</p>
          </div>
          {dealer.status === 'suspended'
            ? <Button icon={<CircleCheck />} onClick={() => onStatus('active')}>Reinstate</Button>
            : <Button variant="danger" icon={<Ban />} onClick={() => onStatus('suspended')}>Suspend</Button>}
        </div>
      </Card>

      <Card title="Account details">
        <div className="kv"><span>Dealer ID</span><b className="mono">{dealer.dealerCode}</b></div>
        <div className="kv"><span>Login email</span><span>{dealer.email}</span></div>
        <div className="kv"><span>Login mobile</span><span>{dealer.mobile}</span></div>
        <div className="kv"><span>Password</span><span>{!dealer.hasPassword ? 'Not set yet' : dealer.mustChangePassword ? 'Temporary (must change)' : 'Set by dealer'}</span></div>
        <div className="kv"><span>Account created</span><span>{formatDateTime(dealer.createdAt)}</span></div>
        <div className="kv"><span>Activated</span><span>{dealer.activatedAt ? formatDateTime(dealer.activatedAt) : 'Not yet'}</span></div>
        <div className="kv"><span>Last login</span><span>{dealer.lastLoginAt ? formatDateTime(dealer.lastLoginAt) : 'Never'}</span></div>
        <div className="kv"><span>Active sessions</span><span className="num">{activeSessions}</span></div>
        <div className="kv"><span>Assigned admin</span><span>{dealer.assignedAdminName ?? '—'}</span></div>
      </Card>

      {resetOpen && (
        <Modal title="Reset dealer password" onClose={() => setResetOpen(false)}>
          <div className="stack" style={{ gap: 12, paddingBottom: 18 }}>
            <Alert kind="info">Choose how {dealer.contactPerson} gets a new password.</Alert>
            <div className="action-row">
              <div><b>Reset link</b><p>Single-use link valid for 60 minutes. The current password keeps working until the dealer uses it.</p></div>
              <Button loading={busy === 'link'} onClick={() => issue('link', `/admin/dealers/${dealer.id}/reset-password`, { mode: 'link' })}>Create link</Button>
            </div>
            <div className="action-row">
              <div><b>Temporary password</b><p>Replaces the password now, signs the dealer out everywhere and must be changed at next sign-in.</p></div>
              <Button loading={busy === 'temp'} onClick={() => issue('temp', `/admin/dealers/${dealer.id}/reset-password`, { mode: 'temporary_password' })}>Generate</Button>
            </div>
          </div>
        </Modal>
      )}

      {revokeOpen && (
        <ConfirmDialog title="Sign out everywhere" confirmLabel="Sign out dealer" danger onClose={() => setRevokeOpen(false)}
          onConfirm={async () => {
            try {
              await api(`/admin/dealers/${dealer.id}/revoke-access`, { method: 'POST' });
              toast('success', 'The dealer has been signed out of all devices.');
              onChange();
            } catch (err) {
              toast('error', errorMessage(err));
            }
            setRevokeOpen(false);
          }}>
          {dealer.businessName} will be signed out of the dealer app on every device immediately.
        </ConfirmDialog>
      )}

      {credentials && <CredentialsDialog credentials={credentials} recipient={dealer.contactPerson} loginId={dealer.email} onClose={() => setCredentials(null)} />}
    </div>
  );
}
