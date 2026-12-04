import { AlertTriangle, CheckCircle2, Lock, Clock, ShieldCheck } from 'lucide-react';
import { TICKET_STATUS } from '../../services/ticketMachine.js';

export function SoftCard({ children, className = '' }) {
  return <div className={`soft-card p-6 ${className}`}>{children}</div>;
}

export function SoftInset({ children, className = '' }) {
  return <div className={`soft-inset p-4 ${className}`}>{children}</div>;
}

export function SoftButton({
  children,
  variant = 'default',
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    variant === 'primary'
      ? 'soft-btn-primary'
      : variant === 'danger'
        ? 'soft-btn-danger font-semibold'
        : variant === 'success'
          ? 'soft-btn text-emerald-700 font-semibold hover:text-emerald-800'
          : 'soft-btn text-slate-700 font-semibold';

  return (
    <button
      type={type}
      className={`${base} inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

const STATUS_STYLES = {
  [TICKET_STATUS.ACTIVE]: {
    bg: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70',
    label: 'ACTIVE',
    icon: CheckCircle2,
  },
  [TICKET_STATUS.CLAIMED]: {
    bg: 'bg-indigo-50 text-indigo-700 border border-indigo-200/70',
    label: 'CLAIMED (BURNED)',
    icon: ShieldCheck,
  },
  [TICKET_STATUS.CLAIMED_BY_REP]: {
    bg: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    label: 'CLAIMED BY REP',
    icon: ShieldCheck,
  },
  [TICKET_STATUS.LOCKED]: {
    bg: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    label: 'LOCKED · STATION 2',
    icon: Lock,
  },
  [TICKET_STATUS.EXPIRED]: {
    bg: 'bg-slate-200/80 text-slate-600 border border-slate-300/70',
    label: 'EXPIRED',
    icon: Clock,
  },
};

export function TicketStatusBadge({ status }) {
  const config = STATUS_STYLES[status] || {
    bg: 'bg-slate-100 text-slate-700',
    label: status,
    icon: CheckCircle2,
  };
  const Icon = config.icon;

  return (
    <span
      className={`soft-pill inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold tracking-wide ${config.bg}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {config.label}
    </span>
  );
}

export function FailoverBanner({ health }) {
  if (!health?.failoverActive) return null;

  return (
    <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/70 bg-amber-50/90 px-4 py-2.5 text-xs font-semibold text-amber-900 shadow-sm">
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <span>Failover Active: {health.activeNode}</span>
      </div>
      <span className="font-mono-code text-[11px] text-amber-700">
        Zero-downtime reroute · {health.lastLatencyMs}ms
      </span>
    </div>
  );
}

export function SoftModal({ open, onClose, title, subtitle, children, backdrop = null }) {
  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm">
      {/* Optional layer rendered above the dimmed backdrop but directly behind the modal card */}
      {backdrop}
      <div className="soft-card relative z-10 w-full max-w-md animate-in fade-in zoom-in-95 p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-extrabold text-slate-800">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="soft-btn flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold text-slate-500 hover:text-slate-800"
              aria-label="Close modal"
            >
              ✕
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
