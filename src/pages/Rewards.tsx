import { Award, Check, Gift, PackageCheck, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Alert, Button, Card, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, SelectField, Spinner, TextAreaField, TextField, useToast } from '../components/ui';
import { ApiError, api, errorMessage } from '../lib/api';
import { BENEFIT_KIND_LABEL, REQUEST_STATUS_LABEL } from '../lib/constants';
import { formatDateTime, formatMoney, formatNumber } from '../lib/format';
import { useDocumentTitle, useFetch } from '../lib/hooks';
import type { Benefit, BenefitKind, BenefitRequest, Level, RequestStatus } from '../lib/types';

type Tab = 'requests' | 'benefits' | 'rules';
const TABS: [Tab, string][] = [['requests', 'Requests'], ['benefits', 'Benefits'], ['rules', 'Levels & order rules']];

export function RewardsPage() {
  useDocumentTitle('Levels & benefits');
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find(([k]) => k === params.get('tab'))?.[0] ?? 'requests') as Tab;
  const levels = useFetch(() => api<{ levels: Level[] }>('/admin/rewards/levels'), []);

  return (
    <>
      <PageHeader title="Levels & benefits" subtitle="Dealers move up a level as they buy. Each level unlocks gifts, trips and vouchers that dealers request from the app." />
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="tabs" role="tablist">
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key} onClick={() => setParams(key === 'requests' ? {} : { tab: key }, { replace: true })}>{label}</button>
          ))}
        </div>
      </div>
      {levels.loading && !levels.data ? <Spinner /> : !levels.data ? <ErrorState message={levels.error ?? 'Could not load.'} onRetry={levels.reload} /> : (
        <>
          {tab === 'requests' && <Requests levels={levels.data.levels} />}
          {tab === 'benefits' && <Benefits levels={levels.data.levels} />}
          {tab === 'rules' && <Rules levels={levels.data.levels} onSaved={levels.reload} />}
        </>
      )}
    </>
  );
}

const levelName = (levels: Level[], key: string) => levels.find((l) => l.key === key)?.name ?? key;

// ---------- requests ----------
type RequestsData = { items: BenefitRequest[]; counts: Record<RequestStatus, number> };
const REQUEST_ACTION: Record<'approved' | 'rejected' | 'delivered', { title: string; confirm: string; help: string; note: string; required?: boolean }> = {
  approved: { title: 'Approve this request?', confirm: 'Approve', help: 'The dealer will see the benefit as approved in the app.', note: 'Note for your team' },
  rejected: { title: 'Reject this request?', confirm: 'Reject', help: 'The dealer will be able to request it again later.', note: 'Reason', required: true },
  delivered: { title: 'Mark as delivered?', confirm: 'Mark delivered', help: 'Use this once the dealer has received the gift, trip or voucher.', note: 'Delivery details' },
};

function Requests({ levels }: { levels: Level[] }) {
  const toast = useToast();
  const [status, setStatus] = useState<RequestStatus | ''>('requested');
  const list = useFetch(() => api<RequestsData>('/admin/rewards/requests', { query: { status } }), [status]);
  const [acting, setActing] = useState<{ request: BenefitRequest; to: 'approved' | 'rejected' | 'delivered' } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = (request: BenefitRequest, to: 'approved' | 'rejected' | 'delivered') => { setNote(''); setError(null); setActing({ request, to }); };
  const submit = async () => {
    if (!acting) return;
    if (REQUEST_ACTION[acting.to].required && !note.trim()) return setError('Give a reason.');
    setBusy(true);
    try {
      await api(`/admin/rewards/requests/${acting.request.id}/status`, { method: 'POST', body: { status: acting.to, note: note.trim() || undefined } });
      toast('success', 'Request updated.');
      setActing(null);
      list.reload();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="tabs" role="tablist" aria-label="Filter by status">
        {(['requested', 'approved', 'delivered', 'rejected', ''] as const).map((s) => (
          <button key={s || 'all'} role="tab" aria-selected={status === s} onClick={() => setStatus(s)}>
            {s ? (s === 'requested' ? 'Waiting for a decision' : REQUEST_STATUS_LABEL[s]) : 'All'}
            {s && <span className="n">{list.data?.counts[s] ?? '–'}</span>}
          </button>
        ))}
      </div>
      {list.loading && !list.data ? <Spinner /> : list.error && !list.data ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data?.items.length ? (
        <EmptyState icon={<Gift />} title={status === 'requested' ? 'No requests waiting' : 'Nothing here'}>
          When a dealer taps Request on a benefit in the app, it appears here for your team to confirm.
        </EmptyState>
      ) : (
        <div className="table-wrap" style={{ opacity: list.loading ? 0.6 : 1 }}>
          <table className="tbl">
            <thead><tr><th>Dealer</th><th>Benefit</th><th>Requested</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.data.items.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/dealers/${r.dealer.id}`}>{r.dealer.businessName}</Link>
                    <div className="cell-sub"><span className="mono">{r.dealer.dealerCode}</span> · {r.dealer.city} · {r.dealer.mobile}</div>
                  </td>
                  <td>
                    <div>{r.benefit.title}</div>
                    <div className="cell-sub">{BENEFIT_KIND_LABEL[r.benefit.kind]} · {levelName(levels, r.benefit.levelKey)}</div>
                  </td>
                  <td className="nowrap">{formatDateTime(r.requestedAt)}</td>
                  <td>
                    <span className={`badge ${r.status}`}>{REQUEST_STATUS_LABEL[r.status]}</span>
                    {(r.note || r.handledByName) && <div className="cell-sub">{[r.handledByName && `by ${r.handledByName}`, r.note].filter(Boolean).join(' · ')}</div>}
                  </td>
                  <td className="right nowrap">
                    {r.status === 'requested' && <Button size="sm" variant="primary" icon={<Check />} onClick={() => open(r, 'approved')}>Approve</Button>}
                    {r.status === 'approved' && <Button size="sm" variant="primary" icon={<PackageCheck />} onClick={() => open(r, 'delivered')}>Mark delivered</Button>}
                    {(r.status === 'requested' || r.status === 'approved') && <> <Button size="sm" icon={<X />} onClick={() => open(r, 'rejected')}>Reject</Button></>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {acting && (
        <Modal
          title={REQUEST_ACTION[acting.to].title}
          onClose={() => setActing(null)}
          footer={<><Button onClick={() => setActing(null)} disabled={busy}>Back</Button><Button variant={acting.to === 'rejected' ? 'danger' : 'primary'} loading={busy} onClick={submit}>{REQUEST_ACTION[acting.to].confirm}</Button></>}
        >
          <div className="stack">
            <div><b>{acting.request.benefit.title}</b> for {acting.request.dealer.businessName}. <span className="muted">{REQUEST_ACTION[acting.to].help}</span></div>
            <TextAreaField label={REQUEST_ACTION[acting.to].note} optional={!REQUEST_ACTION[acting.to].required} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            {error && <Alert>{error}</Alert>}
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------- benefits catalogue ----------
type BenefitForm = { levelKey: string; kind: BenefitKind; title: string; description: string; titleHi: string; descriptionHi: string; isActive: boolean };

function BenefitDialog({ levels, benefit, onClose, onSaved }: { levels: Level[]; benefit: Benefit | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<BenefitForm>({
    levelKey: benefit?.levelKey ?? levels[0].key, kind: benefit?.kind ?? 'gift', title: benefit?.title ?? '', description: benefit?.description ?? '',
    titleHi: benefit?.titleHi ?? '', descriptionHi: benefit?.descriptionHi ?? '', isActive: benefit?.isActive ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof BenefitForm) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    if (form.title.trim().length < 2) return setErrors({ title: 'Enter a name.' });
    setBusy(true);
    setError(null);
    try {
      await api(benefit ? `/admin/rewards/benefits/${benefit.id}` : '/admin/rewards/benefits', { method: benefit ? 'PUT' : 'POST', body: form });
      toast('success', benefit ? 'Benefit updated.' : 'Benefit added.');
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields); else setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal wide title={benefit ? 'Edit benefit' : 'Add benefit'} onClose={onClose} footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>{benefit ? 'Save' : 'Add benefit'}</Button></>}>
      <div className="form-grid">
        <SelectField label="Unlocks at level" value={form.levelKey} onChange={set('levelKey')} error={errors.levelKey}>
          {levels.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
        </SelectField>
        <SelectField label="Type" value={form.kind} onChange={set('kind')}>
          {Object.entries(BENEFIT_KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </SelectField>
        <TextField label="Name" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Dinner set" />
        <TextField label="Name in Hindi" optional value={form.titleHi} onChange={set('titleHi')} error={errors.titleHi} />
        <TextField label="Short description" optional value={form.description} onChange={set('description')} error={errors.description} placeholder="e.g. 32 pieces, for 6 people" />
        <TextField label="Description in Hindi" optional value={form.descriptionHi} onChange={set('descriptionHi')} error={errors.descriptionHi} />
        <label className="row full" style={{ gap: 8 }}>
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
          Show this benefit to dealers in the app
        </label>
        {error && <div className="full"><Alert>{error}</Alert></div>}
      </div>
    </Modal>
  );
}

function Benefits({ levels }: { levels: Level[] }) {
  const toast = useToast();
  const list = useFetch(() => api<{ items: Benefit[] }>('/admin/rewards/benefits'), []);
  const [editing, setEditing] = useState<Benefit | 'new' | null>(null);
  const [removing, setRemoving] = useState<Benefit | null>(null);

  if (list.loading && !list.data) return <Spinner />;
  if (!list.data) return <ErrorState message={list.error ?? 'Could not load.'} onRetry={list.reload} />;
  const add = <Button variant="primary" icon={<Plus />} onClick={() => setEditing('new')}>Add benefit</Button>;

  return (
    <div className="stack">
      {list.data.items.length === 0 ? (
        <div className="card"><EmptyState icon={<Gift />} title="No benefits yet" action={add}>Add the gifts, trips and vouchers each level unlocks. Dealers see them in the app under Level &amp; benefits.</EmptyState></div>
      ) : (
        <>
          <div className="row" style={{ justifyContent: 'flex-end' }}>{add}</div>
          {levels.map((level) => {
            const items = list.data!.items.filter((b) => b.levelKey === level.key);
            return (
              <Card key={level.key} title={<span className="row"><span className={`badge level-${level.key}`}>{level.name}</span> benefits</span>} subtitle={`Unlocked from ${formatMoney(level.minPurchase)} in purchases`} flush>
                {items.length === 0 ? <div className="card-body muted">Nothing set for this level.</div> : (
                  <div className="table-wrap">
                    <table className="tbl">
                      <thead><tr><th>Benefit</th><th>Type</th><th>Hindi</th><th className="right">Requests</th><th>Shown to dealers</th><th><span className="sr-only">Actions</span></th></tr></thead>
                      <tbody>
                        {items.map((b) => (
                          <tr key={b.id}>
                            <td><div>{b.title}</div><div className="cell-sub">{b.description}</div></td>
                            <td>{BENEFIT_KIND_LABEL[b.kind]}</td>
                            <td>{b.titleHi ? <><div>{b.titleHi}</div><div className="cell-sub">{b.descriptionHi}</div></> : <span className="faint">Not translated</span>}</td>
                            <td className="right num">{formatNumber(b.requestCount ?? 0)}</td>
                            <td>{b.isActive ? <span className="badge ok">Yes</span> : <span className="badge">Hidden</span>}</td>
                            <td className="right nowrap">
                              <Button size="sm" variant="ghost" icon={<Pencil />} aria-label={`Edit ${b.title}`} onClick={() => setEditing(b)} />
                              <Button size="sm" variant="ghost" icon={<Trash2 />} aria-label={`Remove ${b.title}`} onClick={() => setRemoving(b)} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            );
          })}
        </>
      )}
      {editing && <BenefitDialog levels={levels} benefit={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload(); }} />}
      {removing && (
        <ConfirmDialog
          title="Remove this benefit?" confirmLabel="Remove" danger onClose={() => setRemoving(null)}
          onConfirm={async () => {
            try {
              await api(`/admin/rewards/benefits/${removing.id}`, { method: 'DELETE' });
              toast('success', 'Benefit removed.');
              list.reload();
            } catch (err) {
              toast('error', errorMessage(err));
            }
            setRemoving(null);
          }}
        >
          “{removing.title}” will no longer be offered. A benefit that dealers have already requested cannot be removed; hide it instead.
        </ConfirmDialog>
      )}
    </div>
  );
}

// ---------- level limits and order rules ----------
function Rules({ levels, onSaved }: { levels: Level[]; onSaved: () => void }) {
  const { admin } = useAuth();
  const toast = useToast();
  const isOwner = admin?.role === 'owner';
  const settings = useFetch(() => api<{ gstPercent: number; creditDays: number }>('/admin/rewards/settings'), []);
  const [limits, setLimits] = useState<Record<string, string>>(() => Object.fromEntries(levels.map((l) => [l.key, String(l.minPurchase)])));
  const [rules, setRules] = useState<{ gstPercent: string; creditDays: string } | null>(null);
  const [busy, setBusy] = useState<'levels' | 'rules' | null>(null);
  const [error, setError] = useState<{ levels?: string; rules?: string }>({});
  const r = rules ?? (settings.data ? { gstPercent: String(settings.data.gstPercent), creditDays: String(settings.data.creditDays) } : null);

  const saveLevels = async () => {
    setBusy('levels');
    setError({});
    try {
      await api('/admin/rewards/levels', { method: 'PUT', body: { levels: levels.map((l) => ({ key: l.key, minPurchase: Number(limits[l.key]) })) } });
      toast('success', 'Level limits saved.');
      onSaved();
    } catch (err) {
      setError({ levels: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  };
  const saveRules = async () => {
    if (!r) return;
    setBusy('rules');
    setError({});
    try {
      settings.setData(await api('/admin/rewards/settings', { method: 'PUT', body: { gstPercent: Number(r.gstPercent), creditDays: Number(r.creditDays) } }));
      setRules(null);
      toast('success', 'Order rules saved.');
    } catch (err) {
      setError({ rules: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid cols-2">
      <Card title="Level limits" subtitle="Purchases before tax, counted across all of a dealer's orders that were not cancelled.">
        <div className="stack">
          {levels.map((l, i) => (
            <div key={l.key} className="row" style={{ alignItems: 'flex-start' }}>
              <div style={{ width: 110, paddingTop: 30 }}><span className={`badge level-${l.key}`}><Award size={12} /> {l.name}</span></div>
              <div style={{ flex: 1 }}>
                <TextField label="Purchases needed (₹)" inputMode="numeric" disabled={!isOwner || i === 0} value={limits[l.key]} onChange={(e) => setLimits((s) => ({ ...s, [l.key]: e.target.value }))}
                  hint={`${formatNumber(l.dealerCount ?? 0)} dealer${l.dealerCount === 1 ? '' : 's'} at this level${i === 0 ? ' · starting level' : ''}`} />
              </div>
            </div>
          ))}
          {error.levels && <Alert>{error.levels}</Alert>}
          {isOwner ? <div><Button variant="primary" loading={busy === 'levels'} onClick={saveLevels}>Save level limits</Button></div> : <div className="small muted">Only an owner can change these.</div>}
        </div>
      </Card>
      <Card title="Order rules" subtitle="Applied to new orders placed from the dealer app.">
        {!r ? <Spinner /> : (
          <div className="stack">
            <TextField label="GST on orders (%)" inputMode="decimal" disabled={!isOwner} value={r.gstPercent} onChange={(e) => setRules({ ...r, gstPercent: e.target.value })} hint="Price list prices exclude tax; this is added at checkout." />
            <TextField label="Dealer credit period (days)" inputMode="numeric" disabled={!isOwner} value={r.creditDays} onChange={(e) => setRules({ ...r, creditDays: e.target.value })} hint="Orders on dealer credit fall due this many days after they are placed." />
            {error.rules && <Alert>{error.rules}</Alert>}
            {isOwner ? <div><Button variant="primary" loading={busy === 'rules'} onClick={saveRules}>Save order rules</Button></div> : <div className="small muted">Only an owner can change these.</div>}
            <div className="small faint">Each dealer's credit limit is set on their profile, under Orders &amp; level.</div>
          </div>
        )}
      </Card>
    </div>
  );
}
