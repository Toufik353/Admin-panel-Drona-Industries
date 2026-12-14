import { ClipboardList, Search, X } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, EmptyState, ErrorState, PageHeader, Pagination, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { useDebounced, useDocumentTitle, useFetch } from '../lib/hooks';
import type { AuditEntry, Paged } from '../lib/types';
import { ChangeList } from './dealers/DealerProfile';

type AuditPage = Paged<AuditEntry> & { actions: { value: string; label: string }[] };
const EMPTY = { q: '', category: '', action: '', actorType: '', from: '', to: '' };

export function ActivityPage() {
  useDocumentTitle('Dealer activity');
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const q = useDebounced(filters.q);
  const log = useFetch(
    (signal) => api<AuditPage>('/admin/audit-logs', { query: { ...filters, q, page, pageSize: 25 }, signal }),
    [q, filters.category, filters.action, filters.actorType, filters.from, filters.to, page],
  );
  useEffect(() => setPage(1), [q, filters.category, filters.action, filters.actorType, filters.from, filters.to]);

  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const active = Object.values(filters).some(Boolean);
  const actions = (log.data?.actions ?? []).filter((a) => !filters.category || a.value.startsWith(`${filters.category}.`));

  return (
    <>
      <PageHeader title="Dealer activity" subtitle="Audit trail of everything admins and dealers do. Entries cannot be edited or deleted." />
      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search aria-hidden />
            <input className="input" type="search" placeholder="Search by description, person or dealer" aria-label="Search activity" value={filters.q} onChange={set('q')} />
          </div>
          <select className="select" aria-label="Category" value={filters.category} onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value, action: '' }))}>
            <option value="">All categories</option>
            <option value="dealer">Dealers</option>
            <option value="admin">Admins</option>
            <option value="price_list">Price lists</option>
            <option value="order">Orders</option>
            <option value="benefit">Benefits</option>
          </select>
          <select className="select" aria-label="Action" value={filters.action} onChange={set('action')}>
            <option value="">All actions</option>
            {actions.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
          <select className="select" aria-label="Performed by" value={filters.actorType} onChange={set('actorType')}>
            <option value="">Anyone</option>
            <option value="admin">Admins</option>
            <option value="dealer">Dealers</option>
          </select>
          <input className="input" style={{ width: 150 }} type="date" aria-label="From date" value={filters.from} max={filters.to || undefined} onChange={set('from')} />
          <input className="input" style={{ width: 150 }} type="date" aria-label="To date" value={filters.to} min={filters.from || undefined} onChange={set('to')} />
          {active && <Button variant="ghost" icon={<X />} onClick={() => setFilters(EMPTY)}>Clear</Button>}
        </div>

        {log.loading && !log.data ? <Spinner /> : log.error && !log.data ? <ErrorState message={log.error} onRetry={log.reload} /> : log.data?.items.length === 0 ? (
          <EmptyState icon={<ClipboardList />} title={active ? 'No activity matches these filters' : 'No activity yet'}>
            {active ? 'Try widening the date range or clearing the filters.' : 'Actions will be recorded here as they happen.'}
          </EmptyState>
        ) : (
          <>
            <div className="table-wrap" style={{ opacity: log.loading ? 0.6 : 1 }}>
              <table className="tbl">
                <thead>
                  <tr><th>When</th><th>Action</th><th>Description</th><th>Dealer</th><th>Performed by</th><th><span className="sr-only">Details</span></th></tr>
                </thead>
                <tbody>
                  {log.data?.items.map((a) => {
                    const hasDetails = !!a.changes && Object.keys(a.changes).length > 0;
                    return (
                      <Fragment key={a.id}>
                        <tr>
                          <td className="nowrap">{formatDateTime(a.createdAt)}</td>
                          <td><span className="badge plain">{a.actionLabel}</span></td>
                          <td>{a.summary}</td>
                          <td className="nowrap">{a.dealerId ? <Link to={`/dealers/${a.dealerId}`} className="mono">{a.dealerCode}</Link> : <span className="faint">—</span>}</td>
                          <td>
                            <div>{a.actorLabel ?? 'System'}</div>
                            <div className="cell-sub">{a.actorType === 'dealer' ? 'Dealer' : a.actorType === 'admin' ? 'Admin' : 'System'}{a.ip ? ` · ${a.ip}` : ''}</div>
                          </td>
                          <td className="right">
                            {hasDetails && (
                              <Button size="sm" variant="ghost" aria-expanded={open === a.id} onClick={() => setOpen(open === a.id ? null : a.id)}>
                                {open === a.id ? 'Hide' : 'Details'}
                              </Button>
                            )}
                          </td>
                        </tr>
                        {open === a.id && hasDetails && (
                          <tr><td colSpan={6} style={{ background: 'var(--surface-2)', paddingTop: 4 }}><ChangeList changes={a.changes} /></td></tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {log.data && <Pagination page={log.data.page} pageSize={log.data.pageSize} total={log.data.total} onPage={setPage} />}
          </>
        )}
      </div>
    </>
  );
}
