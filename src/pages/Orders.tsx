import { ArrowLeft, Ban, Check, CircleDollarSign, PackageCheck, Search, ShoppingCart, Truck, Undo2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, EmptyState, ErrorState, Modal, PageHeader, Pagination, Spinner, TextAreaField, TextField, useToast } from '../components/ui';
import { ApiError, api, errorMessage } from '../lib/api';
import { ORDER_STATUSES, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from '../lib/constants';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '../lib/format';
import { useDebounced, useDocumentTitle, useFetch } from '../lib/hooks';
import type { Level, Order, OrderDetail, OrderStatus, OrdersPage as OrdersData, Standing } from '../lib/types';

const today = () => new Date().toISOString().slice(0, 10);
const isOverdue = (o: Order) => o.status !== 'cancelled' && o.payment.status === 'due' && !!o.payment.dueOn && o.payment.dueOn < today();

export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => <span className={`badge ${status}`}>{ORDER_STATUS_LABEL[status]}</span>;
export const LevelBadge = ({ level }: { level: Level }) => <span className={`badge level-${level.key}`}>{level.name}</span>;

export function PaymentBadge({ order }: { order: Order }) {
  if (order.status === 'cancelled') return <span className="faint">—</span>;
  if (order.payment.status === 'paid') return <span className="badge paid">Paid</span>;
  return isOverdue(order) ? <span className="badge overdue">Overdue</span> : <span className="badge due">Due</span>;
}

function OrdersTable({ orders, showDealer }: { orders: Order[]; showDealer: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Order</th>{showDealer && <th>Dealer</th>}<th>Placed</th><th className="right">Tins</th><th className="right">Total</th>
            <th>Payment</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} className="rowlink" onClick={() => navigate(`/orders/${o.id}`)}>
              <td><Link to={`/orders/${o.id}`} className="mono" onClick={(e) => e.stopPropagation()}>{o.orderNo}</Link></td>
              {showDealer && (
                <td>
                  <div>{o.dealer.businessName}</div>
                  <div className="cell-sub"><span className="mono">{o.dealer.dealerCode}</span> · {o.dealer.city}</div>
                </td>
              )}
              <td className="nowrap">{formatDateTime(o.placedAt)}</td>
              <td className="right num">{formatNumber(o.quantity ?? 0)}</td>
              <td className="right num">{formatMoney(o.total)}</td>
              <td>
                <div className="row" style={{ gap: 8 }}><PaymentBadge order={o} /></div>
                <div className="cell-sub">
                  {PAYMENT_METHOD_LABEL[o.payment.method]}
                  {o.payment.status === 'due' && o.payment.dueOn && o.status !== 'cancelled' ? ` · due ${formatDate(o.payment.dueOn)}` : ''}
                </div>
              </td>
              <td><OrderStatusBadge status={o.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OrdersPage() {
  useDocumentTitle('Orders');
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? '') as OrderStatus | '';
  const payment = params.get('payment') ?? '';
  const [search, setSearch] = useState(params.get('q') ?? '');
  const q = useDebounced(search);
  const page = Number(params.get('page') ?? 1);

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) (v ? next.set(k, v) : next.delete(k));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };
  useEffect(() => {
    if (q !== (params.get('q') ?? '')) set({ q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const list = useFetch(
    (signal) => api<OrdersData>('/admin/orders', { query: { q, status, payment, page, pageSize: 20 }, signal }),
    [q, status, payment, page],
  );
  const filtered = !!(q || status || payment);

  return (
    <>
      <PageHeader title="Orders" subtitle="Orders placed by dealers from the mobile app. Confirm them, record dispatch and delivery, and note payments received." />
      <div className="card">
        <div className="tabs" role="tablist" aria-label="Filter by status">
          {(['', ...ORDER_STATUSES] as const).map((s) => (
            <button key={s || 'all'} role="tab" aria-selected={status === s} onClick={() => set({ status: s })}>
              {s ? ORDER_STATUS_LABEL[s] : 'All'} <span className="n">{list.data?.counts[s || 'all'] ?? '–'}</span>
            </button>
          ))}
        </div>
        <div className="toolbar">
          <div className="search">
            <Search aria-hidden />
            <input className="input" type="search" placeholder="Search by order number or dealer" aria-label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="select" aria-label="Payment" value={payment} onChange={(e) => set({ payment: e.target.value })}>
            <option value="">Any payment status</option>
            <option value="due">Payment due</option>
            <option value="overdue">Overdue</option>
            <option value="paid">Paid</option>
          </select>
          {filtered && <Button variant="ghost" icon={<X />} onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>Clear</Button>}
        </div>

        {list.loading && !list.data ? <Spinner /> : list.error && !list.data ? <ErrorState message={list.error} onRetry={list.reload} /> : list.data?.items.length === 0 ? (
          <EmptyState icon={<ShoppingCart />} title={filtered ? 'No orders match these filters' : 'No orders yet'}>
            {filtered ? 'Try another status or clear the filters.' : 'Orders appear here as soon as a dealer places one in the app.'}
          </EmptyState>
        ) : (
          <>
            <div style={{ opacity: list.loading ? 0.6 : 1 }}><OrdersTable orders={list.data?.items ?? []} showDealer /></div>
            {list.data && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => set({ page: String(p) })} />}
          </>
        )}
      </div>
    </>
  );
}

// ---------- one order ----------
type Action = { kind: 'status'; to: OrderStatus } | { kind: 'payment'; to: 'paid' | 'due' };

const ACTION_TEXT: Record<string, { title: string; confirm: string; help: string; noteLabel?: string; noteRequired?: boolean }> = {
  confirmed: { title: 'Confirm this order?', confirm: 'Confirm order', help: 'The dealer will see the order as confirmed. Do this once stock and price are checked.' },
  dispatched: { title: 'Mark as dispatched?', confirm: 'Mark dispatched', help: 'The dealer will see the order as on the way.', noteLabel: 'Transport details (LR number, transporter)' },
  delivered: { title: 'Mark as delivered?', confirm: 'Mark delivered', help: 'Use this once the goods have reached the dealer.' },
  cancelled: { title: 'Cancel this order?', confirm: 'Cancel order', help: 'A cancelled order no longer counts towards the dealer\'s level or credit. This cannot be undone.', noteLabel: 'Reason for cancelling', noteRequired: true },
  paid: { title: 'Record payment received?', confirm: 'Mark as paid', help: 'This only records that the money has been received. No payment is taken by this system.', noteLabel: 'Reference (UTR, cheque number, receipt)' },
  due: { title: 'Mark payment as due again?', confirm: 'Mark as due', help: 'Use this if a payment was recorded by mistake or a cheque bounced.', noteLabel: 'Reason' },
};

function ActionDialog({ orderId, action, onClose, onDone }: { orderId: string; action: Action; onClose: () => void; onDone: () => void }) {
  const text = ACTION_TEXT[action.to];
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (text.noteRequired && !note.trim()) return setError(`${text.noteLabel} is required.`);
    setBusy(true);
    setError(null);
    try {
      await api(`/admin/orders/${orderId}/${action.kind}`, { method: 'POST', body: { status: action.to, note: note.trim() || undefined } });
      toast('success', 'Order updated.');
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal
      title={text.title}
      onClose={onClose}
      footer={<><Button onClick={onClose} disabled={busy}>Back</Button><Button variant={action.to === 'cancelled' ? 'danger' : 'primary'} loading={busy} onClick={submit}>{text.confirm}</Button></>}
    >
      <div className="stack">
        <div className="muted">{text.help}</div>
        {text.noteLabel && <TextAreaField label={text.noteLabel} optional={!text.noteRequired} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}
        {error && <Alert>{error}</Alert>}
      </div>
    </Modal>
  );
}

const NEXT_BUTTON: Partial<Record<OrderStatus, { label: string; icon: React.ReactNode }>> = {
  confirmed: { label: 'Confirm order', icon: <Check /> },
  dispatched: { label: 'Mark dispatched', icon: <Truck /> },
  delivered: { label: 'Mark delivered', icon: <PackageCheck /> },
};

export function OrderDetailPage() {
  const { id } = useParams();
  const data = useFetch(() => api<OrderDetail>(`/admin/orders/${id}`), [id]);
  const [action, setAction] = useState<Action | null>(null);
  useDocumentTitle(data.data ? `Order ${data.data.order.orderNo}` : 'Order');

  if (data.loading && !data.data) return <Spinner />;
  if (!data.data) return <ErrorState message={data.error ?? 'Order not found.'} onRetry={data.reload} />;
  const { order, dealer } = data.data;
  const next = order.allowedStatuses.find((s) => s !== 'cancelled');
  const canCancel = order.allowedStatuses.includes('cancelled');
  const steps: [string, string | null, string?][] = [
    ['Placed by dealer', order.placedAt],
    ['Confirmed', order.confirmedAt],
    ['Dispatched', order.dispatchedAt, order.dispatchNote ?? undefined],
    ['Delivered', order.deliveredAt],
  ];

  return (
    <>
      <PageHeader
        back={<Link to="/orders"><ArrowLeft /> Orders</Link>}
        title={<span className="row">Order <span className="mono">{order.orderNo}</span> <OrderStatusBadge status={order.status} /></span>}
        subtitle={`Placed ${formatDateTime(order.placedAt)}${order.priceListNumber ? ` · price list ${order.priceListNumber}` : ''}`}
        actions={
          <>
            {canCancel && <Button icon={<Ban />} onClick={() => setAction({ kind: 'status', to: 'cancelled' })}>Cancel order</Button>}
            {next && NEXT_BUTTON[next] && (
              <Button variant="primary" icon={NEXT_BUTTON[next]!.icon} onClick={() => setAction({ kind: 'status', to: next })}>{NEXT_BUTTON[next]!.label}</Button>
            )}
          </>
        }
      />

      {order.status === 'cancelled' && <div style={{ marginBottom: 16 }}><Alert kind="warn">Cancelled {formatDateTime(order.cancelledAt)}. Reason: {order.cancelReason}</Alert></div>}

      <div className="grid split">
        <div className="stack">
          <Card title="Items" subtitle={`${order.items.length} lines · ${formatNumber(order.items.reduce((a, i) => a + i.quantity, 0))} tins`} flush>
            <div className="table-wrap">
              <table className="tbl">
                <thead><tr><th>Code</th><th>Product</th><th>Pack</th><th className="right">Qty</th><th className="right">Price</th><th className="right">Amount</th></tr></thead>
                <tbody>
                  {order.items.map((i) => (
                    <tr key={i.id}>
                      <td className="mono">{i.code ?? '—'}</td>
                      <td><div>{i.name}</div><div className="cell-sub">{i.sectionTitle}</div></td>
                      <td className="nowrap">{i.packSize}</td>
                      <td className="right num">{i.quantity}</td>
                      <td className="right num">{formatMoney(i.unitPrice)}</td>
                      <td className="right num">{formatMoney(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="totals">
              <div className="kv"><span>Paint price</span><b className="num">{formatMoney(order.subtotal)}</b></div>
              <div className="kv"><span>GST {order.gstPercent}%</span><b className="num">{formatMoney(order.gstAmount)}</b></div>
              <div className="kv grand"><span>Total</span><b className="num">{formatMoney(order.total)}</b></div>
            </div>
          </Card>
        </div>

        <div className="stack">
          <Card title="Payment">
            <div className="kv"><span>Method</span><b>{PAYMENT_METHOD_LABEL[order.payment.method]}</b></div>
            <div className="kv"><span>Status</span><PaymentBadge order={order} /></div>
            {order.payment.status === 'due' && order.payment.dueOn && <div className="kv"><span>Due on</span><b>{formatDate(order.payment.dueOn)}</b></div>}
            {order.payment.paidAt && <div className="kv"><span>Recorded</span><b>{formatDateTime(order.payment.paidAt)}</b></div>}
            {order.paymentNote && <div className="kv"><span>Note</span><b>{order.paymentNote}</b></div>}
            {order.status !== 'cancelled' && (
              <div style={{ marginTop: 12 }}>
                {order.payment.status === 'due'
                  ? <Button icon={<CircleDollarSign />} onClick={() => setAction({ kind: 'payment', to: 'paid' })}>Record payment received</Button>
                  : <Button size="sm" variant="ghost" icon={<Undo2 />} onClick={() => setAction({ kind: 'payment', to: 'due' })}>Mark as due again</Button>}
              </div>
            )}
            <div className="small faint" style={{ marginTop: 10 }}>Payments are recorded here by hand. This portal does not collect money.</div>
          </Card>

          <Card title="Progress">
            <div className="steps-line">
              {steps.map(([label, at, note]) => (
                <div key={label} className={at ? 'done' : ''}>
                  <i /><span className="t">{label}{note ? <div className="cell-sub">{note}</div> : null}</span>
                  <span className="small muted">{at ? formatDateTime(at) : 'Not yet'}</span>
                </div>
              ))}
              {order.cancelledAt && <div className="bad"><i /><span className="t">Cancelled</span><span className="small muted">{formatDateTime(order.cancelledAt)}</span></div>}
            </div>
          </Card>

          <Card title="Dealer" actions={<Link to={`/dealers/${order.dealer.id}`}>Open profile</Link>}>
            <div className="row" style={{ marginBottom: 8 }}><b>{order.dealer.businessName}</b> <LevelBadge level={dealer.level} /></div>
            <div className="kv"><span>Dealer ID</span><b className="mono">{order.dealer.dealerCode}</b></div>
            <div className="kv"><span>Contact</span><b>{dealer.fullName} · {dealer.mobile}</b></div>
            <div className="kv"><span>Deliver to</span><b style={{ textAlign: 'right' }}>{dealer.address}, {order.dealer.city} {dealer.pinCode}</b></div>
            <div className="kv"><span>GSTIN</span><b className="mono">{dealer.gstNumber ?? '—'}</b></div>
            <div className="kv"><span>Credit available</span><b className="num">{formatMoney(dealer.credit.available)} of {formatMoney(dealer.credit.limit)}</b></div>
          </Card>
        </div>
      </div>

      {action && <ActionDialog orderId={order.id} action={action} onClose={() => setAction(null)} onDone={() => { setAction(null); data.reload(); }} />}
    </>
  );
}

// ---------- dealer profile tab ----------
function CreditDialog({ dealerId, current, onClose, onSaved }: { dealerId: string; current: number; onClose: () => void; onSaved: (s: Standing) => void }) {
  const toast = useToast();
  const [value, setValue] = useState(String(current));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const amount = Number(value);
    if (value.trim() === '' || !Number.isFinite(amount) || amount < 0) return setError('Enter an amount of zero or more.');
    setBusy(true);
    try {
      onSaved(await api<Standing>(`/admin/orders/credit-limit/${dealerId}`, { method: 'PUT', body: { creditLimit: amount } }));
      toast('success', 'Credit limit updated.');
    } catch (err) {
      setError(err instanceof ApiError ? err.fields?.creditLimit ?? err.message : errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Modal title="Change credit limit" onClose={onClose} footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
      <TextField label="Credit limit (₹)" inputMode="decimal" value={value} error={error ?? undefined} onChange={(e) => setValue(e.target.value)}
        hint="The most this dealer can owe on unpaid dealer-credit orders. Enter 0 to switch dealer credit off for them." />
    </Modal>
  );
}

export function DealerOrdersTab({ dealerId }: { dealerId: string }) {
  const standing = useFetch(() => api<Standing>(`/admin/orders/standing/${dealerId}`), [dealerId]);
  const orders = useFetch(() => api<OrdersData>('/admin/orders', { query: { dealerId, pageSize: 10 } }), [dealerId]);
  const [editCredit, setEditCredit] = useState(false);
  const s = standing.data;
  if (standing.loading && !s) return <Spinner />;
  if (!s) return <ErrorState message={standing.error ?? 'Could not load.'} onRetry={standing.reload} />;
  const progress = s.nextLevel ? Math.min(100, (s.purchases / s.nextLevel.minPurchase) * 100) : 100;
  const creditPct = s.credit.limit > 0 ? Math.min(100, (s.credit.used / s.credit.limit) * 100) : 0;

  return (
    <div className="stack">
      <div className="grid cols-2">
        <Card title="Level" actions={<LevelBadge level={s.level} />}>
          <div className="kv"><span>Purchases to date (before tax)</span><b className="num">{formatMoney(s.purchases)}</b></div>
          <div className="kv"><span>Orders</span><b className="num">{formatNumber(s.orderCount)}</b></div>
          <div style={{ marginTop: 12 }}>
            <div className="meter"><b style={{ width: `${progress}%` }} /></div>
            <div className="small muted" style={{ marginTop: 6 }}>
              {s.nextLevel ? `${formatMoney(s.amountToNextLevel ?? 0)} more to reach ${s.nextLevel.name}` : 'Top level reached'}
            </div>
          </div>
        </Card>
        <Card title="Dealer credit" actions={<Button size="sm" onClick={() => setEditCredit(true)}>Change limit</Button>}>
          <div className="kv"><span>Credit limit</span><b className="num">{formatMoney(s.credit.limit)}</b></div>
          <div className="kv"><span>In use (unpaid credit orders)</span><b className="num">{formatMoney(s.credit.used)}</b></div>
          <div className="kv"><span>Available</span><b className="num">{formatMoney(s.credit.available)}</b></div>
          <div className="kv"><span>All unpaid orders</span><b className="num">{formatMoney(s.outstanding)}</b></div>
          {s.credit.limit > 0
            ? <div className={`meter ${creditPct > 80 ? 'warn' : ''}`} style={{ marginTop: 12 }}><b style={{ width: `${creditPct}%` }} /></div>
            : <div className="small muted" style={{ marginTop: 10 }}>No credit limit set, so this dealer cannot order on dealer credit.</div>}
        </Card>
      </div>
      <Card title="Recent orders" actions={<Link to={`/orders?q=${encodeURIComponent(orders.data?.items[0]?.dealer.dealerCode ?? '')}`}>View all</Link>} flush>
        {orders.loading && !orders.data ? <Spinner /> : !orders.data?.items.length
          ? <EmptyState icon={<ShoppingCart />} title="No orders yet">This dealer has not placed an order from the app.</EmptyState>
          : <OrdersTable orders={orders.data.items} showDealer={false} />}
      </Card>
      {editCredit && <CreditDialog dealerId={dealerId} current={s.credit.limit} onClose={() => setEditCredit(false)} onSaved={(next) => { standing.setData(next); setEditCredit(false); }} />}
    </div>
  );
}
