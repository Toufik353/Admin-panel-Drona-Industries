import { ArrowLeft, ChevronDown, ChevronRight, FileSpreadsheet, Search, Tags, Trash2, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, Spinner, TextField, useToast } from '../components/ui';
import { ApiError, api, errorMessage } from '../lib/api';
import { formatDate, formatDateTime, formatNumber, formatPrice } from '../lib/format';
import { useDocumentTitle, useFetch } from '../lib/hooks';
import type { PriceList, PriceListSummary } from '../lib/types';

interface SheetPreview {
  sheet: string;
  company: string | null;
  listNumber: string | null;
  effectiveFrom: string | null;
  sectionCount: number;
  itemCount: number;
}

const today = () => new Date().toISOString().slice(0, 10);

export function PriceListsPage() {
  useDocumentTitle('Price lists');
  const navigate = useNavigate();
  const lists = useFetch(() => api<{ items: PriceListSummary[]; currentId: string | null }>('/admin/price-lists'), []);
  const [importing, setImporting] = useState(false);

  return (
    <>
      <PageHeader
        title="Price lists"
        subtitle="Dealers see the published list with the latest effective date that has already started."
        actions={<Button variant="primary" icon={<Upload />} onClick={() => setImporting(true)}>Import price list</Button>}
      />
      <div className="card">
        {lists.loading && !lists.data ? <Spinner /> : lists.error && !lists.data ? <ErrorState message={lists.error} onRetry={lists.reload} /> : lists.data?.items.length === 0 ? (
          <EmptyState icon={<Tags />} title="No price lists yet" action={<Button variant="primary" icon={<Upload />} onClick={() => setImporting(true)}>Import price list</Button>}>
            Import the dealer price list spreadsheet (.xlsx). It is saved as a draft until you publish it.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr><th>List number</th><th>Effective from</th><th>Status</th><th className="right">Ranges</th><th className="right">Price rows</th><th>Imported</th><th>Source</th></tr>
              </thead>
              <tbody>
                {lists.data?.items.map((p) => (
                  <tr key={p.id} className="click" onClick={() => navigate(`/price-lists/${p.id}`)}>
                    <td><Link className="cell-main" to={`/price-lists/${p.id}`} onClick={(e) => e.stopPropagation()} style={{ color: 'inherit' }}>{p.listNumber}</Link></td>
                    <td className="nowrap">{formatDate(p.effectiveFrom)}</td>
                    <td>
                      <div className="row">
                        <span className={`badge ${p.status}`}>{p.status === 'published' ? 'Published' : 'Draft'}</span>
                        {p.id === lists.data?.currentId && <span className="badge info plain">Shown to dealers</span>}
                        {p.status === 'published' && p.effectiveFrom > today() && <span className="badge plain">Scheduled</span>}
                      </div>
                    </td>
                    <td className="right num">{p.sectionCount}</td>
                    <td className="right num">{formatNumber(p.itemCount)}</td>
                    <td><div className="nowrap">{formatDate(p.createdAt)}</div><div className="cell-sub">{p.createdByName}</div></td>
                    <td className="cell-sub">{p.sourceFilename}{p.sourceSheet ? ` / ${p.sourceSheet}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {importing && <ImportDialog onClose={() => setImporting(false)} onDone={(id) => navigate(`/price-lists/${id}`)} />}
    </>
  );
}

function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: (id: string) => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<SheetPreview[] | null>(null);
  const [sheet, setSheet] = useState('');
  const [listNumber, setListNumber] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const choose = (s: SheetPreview) => {
    setSheet(s.sheet);
    setListNumber(s.listNumber ?? '');
    setEffectiveFrom(s.effectiveFrom ?? '');
    setErrors({});
  };

  const preview = async (picked?: File) => {
    if (!picked) return;
    setFile(picked);
    setSheets(null);
    setError(null);
    setBusy(true);
    const form = new FormData();
    form.append('file', picked);
    try {
      const res = await api<{ sheets: SheetPreview[] }>('/admin/price-lists/preview', { method: 'POST', form });
      setSheets(res.sheets);
      choose(res.sheets[0]);
    } catch (err) {
      setError(errorMessage(err));
      setFile(null);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const submit = async () => {
    if (!file) return;
    const found: Record<string, string> = {};
    if (!listNumber.trim()) found.listNumber = 'Enter the list number.';
    if (!effectiveFrom) found.effectiveFrom = 'Enter the effective date.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append('file', file);
    form.append('sheet', sheet);
    form.append('listNumber', listNumber.trim());
    form.append('effectiveFrom', effectiveFrom);
    try {
      const res = await api<{ id: string }>('/admin/price-lists/import', { method: 'POST', form });
      toast('success', 'Price list imported as a draft.');
      onDone(res.id);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <Modal title="Import price list" wide onClose={onClose} footer={
      <>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="primary" loading={busy && !!sheets} disabled={!sheets} onClick={submit}>Import as draft</Button>
      </>
    }>
      <div className="stack" style={{ gap: 14 }}>
        {error && <Alert>{error}</Alert>}
        <div className="dropzone">
          <input ref={input} type="file" hidden accept=".xlsx" onChange={(e) => preview(e.target.files?.[0])} />
          <Button icon={<FileSpreadsheet />} loading={busy && !sheets} onClick={() => input.current?.click()}>{file ? 'Choose a different file' : 'Choose .xlsx file'}</Button>
          <p className="small" style={{ marginTop: 8 }}>
            {file ? file.name : 'Use the standard dealer price list layout: numbered ranges, each with an "S.No" header row naming the pack sizes.'}
          </p>
        </div>
        {sheets && (
          <>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="label" style={{ padding: 0, marginBottom: 8 }}>Sheet to import</legend>
              <div className="stack" style={{ gap: 8 }}>
                {sheets.map((s) => (
                  <label className="choice" key={s.sheet}>
                    <input type="radio" name="sheet" checked={sheet === s.sheet} onChange={() => choose(s)} />
                    <div>
                      <b>{s.sheet}</b>
                      <span>
                        List {s.listNumber ?? 'not found'} · effective {s.effectiveFrom ? formatDate(s.effectiveFrom) : 'not found'} · {s.sectionCount} ranges · {formatNumber(s.itemCount)} price rows
                      </span>
                    </div>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="form-grid">
              <TextField label="List number" value={listNumber} error={errors.listNumber} maxLength={40} onChange={(e) => setListNumber(e.target.value)} hint="Read from the sheet. Correct it here if needed." />
              <TextField label="Effective from" type="date" value={effectiveFrom} error={errors.effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

export function PriceListDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const detail = useFetch(() => api<{ priceList: PriceList }>(`/admin/price-lists/${id}`), [id]);
  const [query, setQuery] = useState('');
  const [openSections, setOpenSections] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<'publish' | 'unpublish' | 'delete' | null>(null);
  const list = detail.data?.priceList;
  useDocumentTitle(list ? `Price list ${list.listNumber}` : 'Price list');

  // Searching filters rows across every range and opens the ranges that match.
  const sections = useMemo(() => {
    if (!list) return [];
    const needle = query.trim().toLowerCase();
    if (!needle) return list.sections;
    return list.sections
      .map((s) => ({ ...s, items: s.title.toLowerCase().includes(needle) ? s.items : s.items.filter((i) => i.kind === 'item' && i.name.toLowerCase().includes(needle)) }))
      .filter((s) => s.items.length > 0);
  }, [list, query]);

  if (detail.error && !detail.data) return <ErrorState message={detail.error} onRetry={detail.reload} />;
  if (!list) return <Spinner />;

  const act = async () => {
    try {
      if (confirm === 'delete') {
        await api(`/admin/price-lists/${list.id}`, { method: 'DELETE' });
        toast('success', 'Draft deleted.');
        navigate('/price-lists', { replace: true });
        return;
      }
      await api(`/admin/price-lists/${list.id}/${confirm}`, { method: 'POST' });
      toast('success', confirm === 'publish' ? 'Price list published.' : 'Price list moved back to draft.');
      detail.reload();
    } catch (err) {
      toast('error', errorMessage(err));
    }
    setConfirm(null);
  };

  const isOpen = (sid: string) => !!query.trim() || openSections.has(sid);
  const toggle = (sid: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(sid)) next.delete(sid);
      else next.add(sid);
      return next;
    });
  const allOpen = list.sections.every((s) => openSections.has(s.id));

  return (
    <>
      <PageHeader
        back={<Link className="crumb" to="/price-lists"><ArrowLeft /> Price lists</Link>}
        title={<>Price list {list.listNumber} <span className={`badge ${list.status}`} style={{ verticalAlign: 4, marginLeft: 6 }}>{list.status === 'published' ? 'Published' : 'Draft'}</span></>}
        subtitle={`${list.company ?? ''}${list.title ? ` · ${list.title}` : ''}`}
        actions={
          list.status === 'draft' ? (
            <>
              <Button icon={<Trash2 />} onClick={() => setConfirm('delete')}>Delete draft</Button>
              <Button variant="primary" onClick={() => setConfirm('publish')}>Publish to dealers</Button>
            </>
          ) : (
            <Button onClick={() => setConfirm('unpublish')}>Unpublish</Button>
          )
        }
      />

      <div className="grid split" style={{ marginBottom: 16 }}>
        <Card title="Details">
          <dl className="dl" style={{ margin: 0 }}>
            <div><dt>Effective from</dt><dd>{formatDate(list.effectiveFrom)}</dd></div>
            <div><dt>Contents</dt><dd>{list.sectionCount} ranges · {formatNumber(list.itemCount)} price rows</dd></div>
            <div><dt>Imported</dt><dd>{formatDateTime(list.createdAt)}{list.createdByName ? ` by ${list.createdByName}` : ''}</dd></div>
            <div><dt>Published</dt><dd>{list.publishedAt ? `${formatDateTime(list.publishedAt)}${list.publishedByName ? ` by ${list.publishedByName}` : ''}` : 'Not published'}</dd></div>
            <div className="full"><dt>Source</dt><dd>{list.sourceFilename}{list.sourceSheet ? ` / sheet ${list.sourceSheet}` : ''}</dd></div>
          </dl>
        </Card>
        <Card title="Terms & conditions">
          {list.terms.length ? (
            <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }} className="muted">{list.terms.map((t) => <li key={t}>{t}</li>)}</ol>
          ) : <span className="muted">None found in the sheet.</span>}
        </Card>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search aria-hidden />
            <input className="input" type="search" placeholder="Search products and colours" aria-label="Search price list" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <Button onClick={() => setOpenSections(allOpen ? new Set() : new Set(list.sections.map((s) => s.id)))} disabled={!!query.trim()}>
            {allOpen ? 'Collapse all' : 'Expand all'}
          </Button>
        </div>
        {sections.length === 0 && <EmptyState icon={<Search />} title="No products match">Try a different search.</EmptyState>}
        {sections.map((s) => (
          <div className="price-section" key={s.id}>
            <button type="button" aria-expanded={isOpen(s.id)} onClick={() => toggle(s.id)}>
              {isOpen(s.id) ? <ChevronDown /> : <ChevronRight />}
              <span className="grow">{s.title}</span>
              <span className="faint small" style={{ fontWeight: 400 }}>{s.items.filter((i) => i.kind === 'item').length} rows</span>
            </button>
            {isOpen(s.id) && (
              <>
                {s.description && <p className="desc">{s.description}</p>}
                <div className="table-wrap">
                  <table className="tbl prices">
                    <thead>
                      <tr><th>S.No</th><th>Colour / product</th>{s.packSizes.map((p) => <th key={p} className="right">{p}</th>)}</tr>
                    </thead>
                    <tbody>
                      {s.items.map((i) => i.kind === 'heading' ? (
                        <tr key={i.id} className="heading"><td colSpan={2 + s.packSizes.length}>{i.name}</td></tr>
                      ) : (
                        <tr key={i.id}>
                          <td className="faint">{i.code}</td>
                          <td className="name">{i.name}</td>
                          {s.packSizes.map((p) => <td key={p} className="right num nowrap">{i.prices[p] === undefined ? <span className="faint">—</span> : formatPrice(i.prices[p])}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      {confirm && (
        <ConfirmDialog
          title={confirm === 'publish' ? 'Publish price list' : confirm === 'unpublish' ? 'Unpublish price list' : 'Delete draft'}
          confirmLabel={confirm === 'publish' ? 'Publish' : confirm === 'unpublish' ? 'Unpublish' : 'Delete draft'}
          danger={confirm !== 'publish'}
          onClose={() => setConfirm(null)}
          onConfirm={act}
        >
          {confirm === 'publish' && `Dealers will see list ${list.listNumber} in the dealer app from ${formatDate(list.effectiveFrom)}, replacing any published list with an earlier effective date.`}
          {confirm === 'unpublish' && `List ${list.listNumber} will no longer be shown to dealers. They will see the previous published list, if there is one.`}
          {confirm === 'delete' && `Draft list ${list.listNumber} will be permanently deleted. This cannot be undone.`}
        </ConfirmDialog>
      )}
    </>
  );
}
