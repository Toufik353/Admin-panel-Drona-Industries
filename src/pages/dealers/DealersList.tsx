import { ArrowDown, ArrowUp, ArrowUpDown, Ban, CircleCheck, CirclePause, Download, Eye, Pencil, Search, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, DealerAvatar, EmptyState, ErrorState, Menu, PageHeader, Pagination, Spinner, StatusBadge, useToast } from '../../components/ui';
import { api, downloadFile, errorMessage } from '../../lib/api';
import { STATUSES, STATUS_LABEL } from '../../lib/constants';
import { formatDate, formatNumber, timeAgo } from '../../lib/format';
import { useDebounced, useDocumentTitle, useFetch } from '../../lib/hooks';
import type { Dealer, DealerStatus, Facets, Paged } from '../../lib/types';
import { StatusDialog } from './StatusDialog';

const COLUMNS: { key: string; label: string; sortable?: boolean }[] = [
  { key: 'businessName', label: 'Dealer', sortable: true },
  { key: 'dealerCode', label: 'Dealer ID', sortable: true },
  { key: 'contact', label: 'Contact' },
  { key: 'city', label: 'Location', sortable: true },
  { key: 'status', label: 'Status', sortable: true },
  { key: 'createdAt', label: 'Created', sortable: true },
  { key: 'lastLoginAt', label: 'Last login', sortable: true },
];

export function DealersListPage() {
  useDocumentTitle('Dealers');
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  // Filters live in the URL so a view can be bookmarked or linked from the dashboard.
  const filters = {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    state: params.get('state') ?? '',
    city: params.get('city') ?? '',
    sort: params.get('sort') ?? 'createdAt',
    order: params.get('order') ?? 'desc',
    page: Number(params.get('page') ?? 1) || 1,
  };
  const update = (patch: Record<string, string | number>) => {
    const next = new URLSearchParams(params);
    if (!('page' in patch)) next.delete('page');
    for (const [k, v] of Object.entries(patch)) {
      if (v === '' || (k === 'page' && v === 1)) next.delete(k);
      else next.set(k, String(v));
    }
    setParams(next, { replace: true });
  };

  const [search, setSearch] = useState(filters.q);
  const debounced = useDebounced(search);
  useEffect(() => {
    if (debounced !== filters.q) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const facets = useFetch(() => api<Facets>('/admin/dealers/facets'), []);
  const list = useFetch(
    (signal) => api<Paged<Dealer>>('/admin/dealers', { query: { ...filters, pageSize: 15 }, signal }),
    [params.toString()],
  );
  const [statusChange, setStatusChange] = useState<{ dealer: Dealer; to: DealerStatus } | null>(null);
  const [exporting, setExporting] = useState(false);

  const refresh = () => {
    list.reload();
    facets.reload();
  };
  const hasFilters = !!(filters.q || filters.status || filters.state || filters.city);
  const cities = (facets.data?.cities ?? []).filter((c) => !filters.state || c.state === filters.state);
  const counts = facets.data?.statusCounts;
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { q, status, state, city } = filters;
      await downloadFile('/admin/dealers/export.csv', `dealers-${new Date().toISOString().slice(0, 10)}.csv`, { q, status, state, city });
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const sortBy = (key: string) =>
    update({ sort: key, order: filters.sort === key && filters.order === 'asc' ? 'desc' : 'asc' });

  return (
    <>
      <PageHeader
        title="Dealers"
        subtitle="Everyone who has an account for the dealer app."
        actions={
          <>
            <Button icon={<Download />} onClick={exportCsv} loading={exporting}>Export CSV</Button>
            <Link className="btn primary" to="/dealers/new"><UserPlus /> Add new dealer</Link>
          </>
        }
      />

      <div className="card">
        <div className="tabs" role="tablist" aria-label="Filter by status">
          <button role="tab" aria-selected={!filters.status} onClick={() => update({ status: '' })}>
            All {total !== undefined && <span className="n">{formatNumber(total)}</span>}
          </button>
          {STATUSES.map((s) => (
            <button role="tab" key={s} aria-selected={filters.status === s} onClick={() => update({ status: s })}>
              {STATUS_LABEL[s]} {counts && <span className="n">{formatNumber(counts[s])}</span>}
            </button>
          ))}
        </div>

        <div className="toolbar">
          <div className="search">
            <Search aria-hidden />
            <input className="input" type="search" placeholder="Search by name, dealer ID, phone or email" aria-label="Search dealers" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="select" aria-label="Filter by state" value={filters.state} onChange={(e) => update({ state: e.target.value, city: '' })}>
            <option value="">All states</option>
            {(facets.data?.states ?? []).map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="select" aria-label="Filter by city" value={filters.city} onChange={(e) => update({ city: e.target.value })}>
            <option value="">All cities</option>
            {cities.map((c) => <option key={c.city}>{c.city}</option>)}
          </select>
          {hasFilters && (
            <Button variant="ghost" icon={<X />} onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>Clear</Button>
          )}
        </div>

        {list.loading && !list.data ? (
          <Spinner />
        ) : list.error && !list.data ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : list.data && list.data.items.length === 0 ? (
          hasFilters ? (
            <EmptyState icon={<Search />} title="No dealers match these filters">Try a different search or clear the filters.</EmptyState>
          ) : (
            <EmptyState icon={<Users />} title="No dealers yet" action={<Link className="btn primary" to="/dealers/new"><UserPlus /> Add new dealer</Link>}>
              Dealers you onboard will be listed here.
            </EmptyState>
          )
        ) : (
          <>
            <div className="table-wrap" style={{ opacity: list.loading ? 0.6 : 1 }}>
              <table className="tbl">
                <thead>
                  <tr>
                    {COLUMNS.map((c) => (
                      <th key={c.key} aria-sort={filters.sort === c.key ? (filters.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                        {c.sortable ? (
                          <button type="button" onClick={() => sortBy(c.key)}>
                            {c.label}
                            {filters.sort === c.key ? (filters.order === 'asc' ? <ArrowUp /> : <ArrowDown />) : <ArrowUpDown style={{ opacity: 0.4 }} />}
                          </button>
                        ) : c.label}
                      </th>
                    ))}
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.data?.items.map((d) => (
                    <tr key={d.id} className="click" onClick={() => navigate(`/dealers/${d.id}`)}>
                      <td>
                        <div className="row">
                          <DealerAvatar id={d.id} name={d.businessName} hasPhoto={d.hasPhoto} />
                          <div>
                            <Link className="cell-main" to={`/dealers/${d.id}`} onClick={(e) => e.stopPropagation()} style={{ color: 'inherit' }}>{d.businessName}</Link>
                            <div className="cell-sub">{d.fullName}</div>
                          </div>
                        </div>
                      </td>
                      <td className="mono nowrap">{d.dealerCode}</td>
                      <td>
                        <div className="nowrap">{d.mobile}</div>
                        <div className="cell-sub">{d.email}</div>
                      </td>
                      <td>
                        <div>{d.city}</div>
                        <div className="cell-sub">{d.state}</div>
                      </td>
                      <td><StatusBadge status={d.status} /></td>
                      <td className="nowrap">{formatDate(d.createdAt)}</td>
                      <td className="nowrap">{timeAgo(d.lastLoginAt)}</td>
                      <td className="right">
                        <Menu label={`Actions for ${d.businessName}`}>
                          {(close) => (
                            <>
                              <Link role="menuitem" to={`/dealers/${d.id}`}><Eye /> View profile</Link>
                              <Link role="menuitem" to={`/dealers/${d.id}/edit`}><Pencil /> Edit details</Link>
                              <hr />
                              {d.status !== 'active' && d.status !== 'pending' && (
                                <button role="menuitem" onClick={() => { close(); setStatusChange({ dealer: d, to: 'active' }); }}><CircleCheck /> Activate</button>
                              )}
                              {d.status !== 'inactive' && (
                                <button role="menuitem" onClick={() => { close(); setStatusChange({ dealer: d, to: 'inactive' }); }}><CirclePause /> Deactivate</button>
                              )}
                              {d.status !== 'suspended' && (
                                <button role="menuitem" className="danger" onClick={() => { close(); setStatusChange({ dealer: d, to: 'suspended' }); }}><Ban /> Suspend</button>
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
            {list.data && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => update({ page: p })} />}
          </>
        )}
      </div>

      {statusChange && (
        <StatusDialog
          dealer={statusChange.dealer}
          to={statusChange.to}
          onClose={() => setStatusChange(null)}
          onDone={() => { setStatusChange(null); refresh(); }}
        />
      )}
    </>
  );
}
