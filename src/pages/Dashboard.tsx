import { Activity as ActivityIcon, BarChart3, Download, Tags, UserPlus, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { BarChart, HBars, LineChart } from '../components/charts';
import { Card, DealerAvatar, EmptyState, ErrorState, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { api } from '../lib/api';
import { STATUSES, STATUS_HELP, STATUS_LABEL } from '../lib/constants';
import { formatDate, formatNumber, formatRupees, monthLabel, timeAgo } from '../lib/format';
import { useDocumentTitle, useFetch } from '../lib/hooks';
import type { AuditEntry, Dealer, OrderSummary, StatusCounts } from '../lib/types';

interface DashboardData {
  counts: StatusCounts;
  newThisMonth: number;
  registrationTrend: { month: string; count: number }[];
  recentDealers: Dealer[];
  loginActivity: { day: string; logins: number; dealers: number }[];
  engagement: { activeLast7Days: number; activeLast30Days: number; neverSignedIn: number };
  recentActivity: AuditEntry[];
}

const dayLabel = (iso: string, long = false) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', long ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });

export function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { admin } = useAuth();
  const { data, error, loading, reload } = useFetch(() => api<DashboardData>('/admin/dashboard'), []);
  const work = useFetch(() => api<OrderSummary>('/admin/orders/summary'), []);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { counts } = data;
  const totalLogins = data.loginActivity.reduce((n, d) => n + d.logins, 0);

  return (
    <>
      <PageHeader
        title={`Welcome back, ${admin?.name.split(' ')[0]}`}
        subtitle="An overview of your dealer network."
        actions={<Link className="btn primary" to="/dealers/new"><UserPlus /> Add new dealer</Link>}
      />

      <div className="grid cols-5" style={{ marginBottom: 16 }}>
        <Link className="card stat" to="/dealers">
          <div className="k"><i className="total" /> Registered dealers</div>
          <div className="v num">{formatNumber(counts.total)}</div>
          <div className="d">{formatNumber(data.newThisMonth)} added this month</div>
        </Link>
        {STATUSES.map((s) => (
          <Link className="card stat" to={`/dealers?status=${s}`} key={s}>
            <div className="k"><i className={s} /> {s === 'pending' ? 'Pending activation' : STATUS_LABEL[s]}</div>
            <div className="v num">{formatNumber(counts[s])}</div>
            <div className="d">{STATUS_HELP[s]}</div>
          </Link>
        ))}
      </div>

      {work.data && (
        <div className="grid cols-5" style={{ marginBottom: 16 }}>
          <Link className="card stat" to="/orders?status=placed">
            <div className="k"><i className="pending" /> Orders to confirm</div>
            <div className="v num">{formatNumber(work.data.toConfirm)}</div>
            <div className="d">Placed from the dealer app</div>
          </Link>
          <Link className="card stat" to="/orders?status=confirmed">
            <div className="k"><i className="total" /> Ready to dispatch</div>
            <div className="v num">{formatNumber(work.data.toDispatch)}</div>
            <div className="d">{formatNumber(work.data.inTransit)} on the way</div>
          </Link>
          <Link className="card stat" to="/orders?payment=due">
            <div className="k"><i className={work.data.paymentsOverdue ? 'suspended' : ''} /> Payments due</div>
            <div className="v num">{formatRupees(work.data.amountDue)}</div>
            <div className="d">{formatNumber(work.data.paymentsDue)} orders · {formatNumber(work.data.paymentsOverdue)} overdue</div>
          </Link>
          <Link className="card stat" to="/orders">
            <div className="k"><i className="active" /> Orders this month</div>
            <div className="v num">{formatRupees(work.data.salesThisMonth)}</div>
            <div className="d">{formatNumber(work.data.ordersThisMonth)} orders, before tax</div>
          </Link>
          <Link className="card stat" to="/rewards">
            <div className="k"><i className="pending" /> Benefit requests</div>
            <div className="v num">{formatNumber(work.data.benefitRequests)}</div>
            <div className="d">Waiting for a decision</div>
          </Link>
        </div>
      )}

      {counts.total === 0 ? (
        <div className="card">
          <EmptyState icon={<Users />} title="No dealers yet" action={<Link className="btn primary" to="/dealers/new"><UserPlus /> Add your first dealer</Link>}>
            Onboard a dealer to create their account for the dealer app. Charts appear here once you have dealers.
          </EmptyState>
        </div>
      ) : (
        <div className="stack">
          <div className="grid split">
            <Card title="Dealer registrations" subtitle="New dealers onboarded per month, last 12 months">
              <BarChart
                unit="dealers"
                data={data.registrationTrend.map((m) => ({ label: monthLabel(m.month), title: monthLabel(m.month, true), value: m.count }))}
              />
            </Card>
            <Card title="Dealers by status" subtitle={`${formatNumber(counts.total)} in total`}>
              <HBars rows={STATUSES.map((s) => ({ label: STATUS_LABEL[s], value: counts[s], tone: s }))} />
              <div style={{ marginTop: 18 }}>
                <div className="kv"><span>Signed in, last 7 days</span><b className="num">{formatNumber(data.engagement.activeLast7Days)}</b></div>
                <div className="kv"><span>Signed in, last 30 days</span><b className="num">{formatNumber(data.engagement.activeLast30Days)}</b></div>
                <div className="kv"><span>Active but never signed in</span><b className="num">{formatNumber(data.engagement.neverSignedIn)}</b></div>
              </div>
            </Card>
          </div>

          <div className="grid split">
            <Card title="Dealer app sign-ins" subtitle={`${formatNumber(totalLogins)} sign-ins in the last 14 days`}>
              <LineChart
                unit="sign-ins"
                data={data.loginActivity.map((d) => ({ label: dayLabel(d.day), title: `${dayLabel(d.day, true)} · ${d.dealers} dealer${d.dealers === 1 ? '' : 's'}`, value: d.logins }))}
              />
            </Card>
            <Card title="Quick actions">
              <div className="quick">
                <Link to="/dealers/new"><UserPlus /> Add dealer</Link>
                <Link to="/dealers?status=pending"><Users /> Review pending</Link>
                <Link to="/price-lists"><Tags /> Price lists</Link>
                <Link to="/reports"><BarChart3 /> Reports</Link>
                <Link to="/activity"><ActivityIcon /> Audit trail</Link>
                <Link to="/reports"><Download /> Export dealers</Link>
              </div>
            </Card>
          </div>

          <div className="grid cols-2">
            <Card title="Recently onboarded" actions={<Link className="small" to="/dealers">View all</Link>} flush>
              {data.recentDealers.map((d) => (
                <Link className="list-item" to={`/dealers/${d.id}`} key={d.id}>
                  <DealerAvatar id={d.id} name={d.businessName} hasPhoto={d.hasPhoto} />
                  <div className="grow">
                    <div className="cell-main">{d.businessName}</div>
                    <div className="cell-sub"><span className="mono">{d.dealerCode}</span> · {d.city}, {d.state} · {formatDate(d.createdAt)}</div>
                  </div>
                  <StatusBadge status={d.status} />
                </Link>
              ))}
            </Card>
            <Card title="Latest activity" actions={<Link className="small" to="/activity">View all</Link>} flush>
              {data.recentActivity.map((a) => (
                <div className="list-item" key={a.id}>
                  <div className="grow">
                    <div>{a.summary}</div>
                    <div className="cell-sub">{a.actorLabel ?? 'System'} · {timeAgo(a.createdAt)}</div>
                  </div>
                  <span className="badge plain">{a.actionLabel}</span>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
