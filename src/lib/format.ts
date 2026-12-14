const DATE = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const DATE_TIME = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
});
const NUMBER = new Intl.NumberFormat('en-IN');
const PRICE = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

// Date-only strings ('2026-11-01') are parsed as local dates so they never shift a day.
const toDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v));

export const formatDate = (v?: string | null) => (v ? DATE.format(toDate(v)) : '—');
export const formatDateTime = (v?: string | null) => (v ? DATE_TIME.format(toDate(v)) : '—');
export const formatNumber = (n: number) => NUMBER.format(n);
export const formatPrice = (v: number | string | undefined) =>
  v === undefined ? '—' : typeof v === 'number' ? PRICE.format(v) : v;

export function timeAgo(v?: string | null): string {
  if (!v) return 'Never';
  const seconds = Math.round((Date.now() - new Date(v).getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(v);
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** '2026-11' -> 'Nov' (with the year when asked, e.g. for tooltips). */
export function monthLabel(ym: string, withYear = false) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-IN', withYear ? { month: 'long', year: 'numeric' } : { month: 'short' });
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';

const money = (digits: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: digits, minimumFractionDigits: digits });
const MONEY = money(0);
const MONEY_PAISE = money(2);
/** Rupees with Indian digit grouping, e.g. ₹2,00,000. */
export const formatMoney = (n: number) => (Number.isInteger(n) ? MONEY : MONEY_PAISE).format(n);
/** Rounded to the rupee, for headline figures. */
export const formatRupees = (n: number) => MONEY.format(Math.round(n));
