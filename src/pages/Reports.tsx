import { BarChart3, Download } from 'lucide-react';
import { useState } from 'react';
import { BarChart, HBars } from '../components/charts';
import { Button, Card, EmptyState, ErrorState, PageHeader, Spinner, useToast } from '../components/ui';
import { api, downloadFile, errorMessage } from '../lib/api';
import { STATUSES, STATUS_LABEL } from '../lib/constants';
import { formatNumber, monthLabel } from '../lib/format';
import { useDocumentTitle, useFetch } from '../lib/hooks';
import type { StatusCounts } from '../lib/types';

interface ReportData {
  counts: StatusCounts;
  registrationTrend: { month: string; count: number }[];
  byState: { label: string; total: number; active: number }[];
  byCity: { label: string; state: string; total: number }[];
  byBusinessType: { label: string; total: number }[];
  byAdmin: { label: string; total: number }[];
  onboarding: { activated: number; awaitingActivation: number; avgHoursToActivate: number | null };
}

const duration = (hours: number | null) =>
  hours === null ? '—' : hours < 1 ? 'Under 1 hour' : hours < 48 ? `${hours} hours` : `${(hours / 24).toFixed(1)} days`;

export function ReportsPage() {
  useDocumentTitle('Reports & analytics');
  const toast = useToast();
  const [months, setMonths] = useState(12);
  const [exporting, setExporting] = useState(false);
  const report = useFetch(() => api<ReportData>('/admin/reports', { query: { months } }), [months]);
  const data = report.data;

  const exportCsv = async () => {
    setExporting(true);
    try {
      await downloadFile('/admin/dealers/export.csv', `dealers-${new Date().toISOString().slice(0, 10)}.csv`);
    } catch (err) {
      toast('error', errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const periodTotal = data?.registrationTrend.reduce((n, m) => n + m.count, 0) ?? 0;
  const activation = data && data.counts.total ? Math.round((data.onboarding.activated / data.counts.total) * 100) : 0;

  return (
    <>
      <PageHeader
        title="Reports & analytics"
        subtitle="How the dealer network is growing and where it is."
        actions={<Button icon={<Download />} loading={exporting} onClick={exportCsv}>Export all dealers (CSV)</Button>}
      />
      {report.loading && !data ? <Spinner /> : report.error && !data ? <ErrorState message={report.error} onRetry={report.reload} /> : !data || data.counts.total === 0 ? (
        <div className="card"><EmptyState icon={<BarChart3 />} title="Nothing to report yet">Reports appear once dealers have been onboarded.</EmptyState></div>
      ) : (
        <div className="stack">
          <div className="grid cols-3">
            <div className="card stat">
              <div className="k">Activation rate</div>
              <div className="v num">{activation}%</div>
              <div className="d">{formatNumber(data.onboarding.activated)} of {formatNumber(data.counts.total)} dealers have set a password</div>
            </div>
            <div className="card stat">
              <div className="k">Awaiting activation</div>
              <div className="v num">{formatNumber(data.onboarding.awaitingActivation)}</div>
              <div className="d">Invited but not yet signed up</div>
            </div>
            <div className="card stat">
              <div className="k">Average time to activate</div>
              <div className="v" style={{ fontSize: 24 }}>{duration(data.onboarding.avgHoursToActivate)}</div>
              <div className="d">From invitation to first password</div>
            </div>
          </div>

          <Card
            title="Dealer registrations"
            subtitle={`${formatNumber(periodTotal)} dealers onboarded in the last ${months} months`}
            actions={
              <select className="select" style={{ width: 'auto' }} aria-label="Period" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
                <option value={6}>Last 6 months</option>
                <option value={12}>Last 12 months</option>
                <option value={24}>Last 24 months</option>
              </select>
            }
          >
            <BarChart unit="dealers" height={240}
              data={data.registrationTrend.map((m) => ({ label: months > 12 ? `${monthLabel(m.month)} ${m.month.slice(2, 4)}` : monthLabel(m.month), title: monthLabel(m.month, true), value: m.count }))} />
          </Card>

          <div className="grid cols-2">
            <Card title="Dealers by state" flush>
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>State</th><th className="right">Dealers</th><th className="right">Active</th><th style={{ width: '40%' }}>Share of network</th></tr></thead>
                  <tbody>
                    {data.byState.map((s) => (
                      <tr key={s.label}>
                        <td>{s.label}</td>
                        <td className="right num">{formatNumber(s.total)}</td>
                        <td className="right num">{formatNumber(s.active)}</td>
                        <td>
                          <div className="hbar" style={{ gridTemplateColumns: '1fr auto' }}>
                            <span className="track"><span className="fill" style={{ width: `${(s.total / data.counts.total) * 100}%`, display: 'block' }} /></span>
                            <span className="val small" style={{ fontWeight: 500 }}>{Math.round((s.total / data.counts.total) * 100)}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <div className="stack">
              <Card title="Dealers by status">
                <HBars rows={STATUSES.map((s) => ({ label: STATUS_LABEL[s], value: data.counts[s], tone: s }))} />
              </Card>
              <Card title="Top cities">
                <HBars rows={data.byCity.map((c) => ({ label: c.label, value: c.total, hint: `${c.label}, ${c.state}: ${c.total}` }))} />
              </Card>
            </div>
          </div>

          <div className="grid cols-2">
            <Card title="Dealers by business type">
              <HBars rows={data.byBusinessType.map((t) => ({ label: t.label, value: t.total }))} />
            </Card>
            <Card title="Dealers by assigned admin">
              <HBars rows={data.byAdmin.map((a) => ({ label: a.label, value: a.total }))} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
