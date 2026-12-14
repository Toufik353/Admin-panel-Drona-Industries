import {
  AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Copy, Check, Eye, EyeOff, Info, MoreHorizontal, TriangleAlert, X,
} from 'lucide-react';
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { apiBlob } from '../lib/api';
import { STATUS_LABEL } from '../lib/constants';
import { formatNumber, initials } from '../lib/format';
import type { DealerStatus } from '../lib/types';

// ---------- buttons ----------
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  size?: 'md' | 'sm';
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({ variant = 'default', size = 'md', loading, icon, children, className = '', disabled, ...rest }: ButtonProps) {
  const cls = ['btn', variant !== 'default' && variant, size === 'sm' && 'sm', !children && 'icon', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} disabled={disabled || loading} {...rest}>
      {loading ? <span className="spinner" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export const Spinner = () => (
  <div className="center-pad" role="status" aria-label="Loading">
    <span className="spinner lg" />
  </div>
);

export const FullPageSpinner = () => (
  <div className="fullpage" role="status" aria-label="Loading">
    <span className="spinner lg" />
  </div>
);

// ---------- form fields ----------
interface FieldShell {
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
}

function Shell({ id, label, error, hint, optional, className = '', children }: FieldShell & { id: string; children: ReactNode }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>
        {label} {optional && <span className="opt">(optional)</span>}
      </label>
      {children}
      {error ? <span className="err" id={`${id}-err`} role="alert">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function TextField({ label, error, hint, optional, className, ...rest }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} optional={optional} className={className}>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...rest} />
    </Shell>
  );
}

export function PasswordField({ label, error, hint, className, ...rest }: FieldShell & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <div className="pw">
        <input id={id} className="input" type={show ? 'text' : 'password'} aria-invalid={!!error} {...rest} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </Shell>
  );
}

export function SelectField({
  label, error, hint, optional, className, children, ...rest
}: FieldShell & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} optional={optional} className={className}>
      <select id={id} className="select" aria-invalid={!!error} {...rest}>{children}</select>
    </Shell>
  );
}

export function TextAreaField({ label, error, hint, optional, className, ...rest }: FieldShell & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} optional={optional} className={className}>
      <textarea id={id} className="textarea" aria-invalid={!!error} {...rest} />
    </Shell>
  );
}

// ---------- display ----------
export const StatusBadge = ({ status }: { status: DealerStatus }) => <span className={`badge ${status}`}>{STATUS_LABEL[status]}</span>;

export function Alert({ kind = 'error', children }: { kind?: 'error' | 'info' | 'warn' | 'success'; children: ReactNode }) {
  const Icon = kind === 'error' ? AlertCircle : kind === 'warn' ? TriangleAlert : kind === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`alert ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="ico">{icon}</div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState icon={<AlertCircle />} title="Couldn't load this" action={onRetry && <Button onClick={onRetry}>Try again</Button>}>
      {message}
    </EmptyState>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: ReactNode }) {
  return (
    <>
      {back}
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </>
  );
}

export function Card({ title, subtitle, actions, children, flush }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="card">
      {title && (
        <div className="card-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {flush ? children : <div className="card-body">{children}</div>}
    </section>
  );
}

/** Dealer avatar. Photos are protected, so they are fetched with the token and shown from a blob URL. */
export function DealerAvatar({ id, name, hasPhoto, large, version = 0 }: { id?: string; name: string; hasPhoto?: boolean; large?: boolean; version?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!id || !hasPhoto) return setSrc(null);
    let url: string | null = null;
    let cancelled = false;
    apiBlob(`/admin/dealers/${id}/photo`).then(
      (blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      },
      () => setSrc(null),
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, hasPhoto, version]);
  return <span className={`avatar ${large ? 'lg' : ''}`}>{src ? <img src={src} alt="" /> : initials(name)}</span>;
}

export function Pagination({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="pager">
      <span>Showing {formatNumber(from)}–{formatNumber(to)} of {formatNumber(total)}</span>
      <div className="row">
        <Button size="sm" icon={<ChevronLeft />} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span className="num">Page {page} of {pages}</span>
        <Button size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next <ChevronRight /></Button>
      </div>
    </div>
  );
}

// ---------- overlays ----------
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const focusable = ref.current?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    (focusable ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} tabIndex={-1}>
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <Button variant="ghost" size="sm" icon={<X />} aria-label="Close" data-close onClick={onClose} />
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title, children, confirmLabel, danger, onConfirm, onClose,
}: { title: string; children: ReactNode; confirmLabel: string; danger?: boolean; onConfirm: () => Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="muted">{children}</div>
    </Modal>
  );
}

export function Menu({ label = 'Actions', children }: { label?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="menu" ref={ref} onClick={(e) => e.stopPropagation()}>
      <Button variant="ghost" size="sm" icon={<MoreHorizontal />} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} />
      {open && <div className="menu-list" role="menu">{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function CopyBox({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copy-box">
      <code aria-label={label}>{value}</code>
      <Button
        icon={copied ? <Check /> : <Copy />}
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

// ---------- toasts ----------
interface Toast { id: number; kind: 'success' | 'error'; message: string }
const ToastContext = createContext<(kind: Toast['kind'], message: string) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`} role="status">
            {t.kind === 'success' ? <CheckCircle2 /> : <AlertCircle />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
