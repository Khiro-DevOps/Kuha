import { Link } from 'react-router-dom';
import {
  Printer,
  Users,
  LockOpen,
  FileSearch,
  Activity,
  ArrowRight,
  Ticket,
} from 'lucide-react';
import { useSystem } from '../../context/SystemContext.jsx';
import { TICKET_STATUS } from '../../services/ticketMachine.js';
import { SoftCard, SoftInset } from '../../components/soft/SoftUI.jsx';

export default function OverviewPage() {
  const { tickets, walkInQueue, auditLogs, health } = useSystem();

  const activeCount = tickets.filter((t) => t.status === TICKET_STATUS.ACTIVE).length;
  const printedCount = tickets.filter(
    (t) =>
      t.status === TICKET_STATUS.CLAIMED || t.status === TICKET_STATUS.CLAIMED_BY_REP
  ).length;
  const lockedCount = tickets.filter((t) => t.status === TICKET_STATUS.LOCKED).length;
  const waitingWalkIns = walkInQueue.filter((w) => w.status !== 'COMPLETED').length;

  const stats = [
    { label: 'Active QR Tickets', value: activeCount, icon: Ticket, tone: 'text-emerald-700' },
    { label: 'Station 1 Printed', value: printedCount, icon: Printer, tone: 'text-slate-900' },
    { label: 'Station 2 Queue', value: waitingWalkIns, icon: Users, tone: 'text-amber-700' },
    { label: 'Locked Tickets', value: lockedCount, icon: LockOpen, tone: 'text-rose-600' },
  ];

  const modules = [
    {
      to: '/registrar/station-1',
      title: 'Station 1 · Express Kiosk Prints',
      desc: 'View live log of self-claim and representative printed documents.',
      icon: Printer,
    },
    {
      to: '/registrar/station-2',
      title: 'Station 2 · Walk-In Counter Queue',
      desc: 'Call next walk-in numbers and mark counter service completed.',
      icon: Users,
    },
    {
      to: '/registrar/locked',
      title: 'Locked Tickets Override Desk',
      desc: 'Verify physical student ID and unlock / reset 6-digit PINs.',
      icon: LockOpen,
    },
    {
      to: '/registrar/audit',
      title: 'Immutable Audit Logs',
      desc: 'Inspect timestamped security, print, lock, and failover events.',
      icon: FileSearch,
    },
    {
      to: '/registrar/health',
      title: 'System Health & Crypto-Agility',
      desc: 'Simulate Primary Node crash failover and run Web Crypto archive tests.',
      icon: Activity,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Registrar Overview</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Live operational snapshot across Station 1 Express Kiosk, Station 2 Counter, and Failover Nodes.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <SoftCard key={label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {label}
              </span>
              <Icon className="h-4 w-4 text-slate-400" />
            </div>
            <p className={`font-mono-code mt-2 text-2xl font-extrabold ${tone}`}>{value}</p>
          </SoftCard>
        ))}
      </div>

      {/* Quick Module Navigation */}
      <div>
        <h2 className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Registrar Modules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map(({ to, title, desc, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="soft-card group flex flex-col justify-between p-5 transition hover:border-slate-400"
            >
              <div>
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
                <p className="mt-1 text-xs text-slate-500">{desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-slate-900 group-hover:translate-x-0.5 transition-transform">
                Open module
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Activity Snapshot */}
      <SoftCard className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Recent System Activity</h2>
            <p className="text-[11px] text-slate-500">
              Active Node: <span className="font-mono-code font-bold">{health.activeNode}</span>
            </p>
          </div>
          <Link
            to="/registrar/audit"
            className="text-xs font-bold text-slate-700 hover:text-slate-950"
          >
            View all logs →
          </Link>
        </div>

        <div className="space-y-2">
          {auditLogs.slice(0, 4).map((log) => (
            <SoftInset
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-code rounded bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-800">
                  {log.eventType}
                </span>
                <span className="text-slate-700">{log.details}</span>
              </div>
              <span className="font-mono-code text-[10px] text-slate-400">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
            </SoftInset>
          ))}
        </div>
      </SoftCard>
    </div>
  );
}
