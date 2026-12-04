import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Printer,
  Users,
  LockOpen,
  FileSearch,
  Activity,
  ShieldCheck,
  Database,
  RotateCcw,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSystem } from '../../context/SystemContext.jsx';
import { TICKET_STATUS } from '../../services/ticketMachine.js';
import { isSupabaseConfigured } from '../../services/supabaseClient.js';
import { FailoverBanner, SoftButton } from '../../components/soft/SoftUI.jsx';

export default function RegistrarLayout() {
  const { user, logout } = useAuth();
  const { tickets, walkInQueue, health, resetDemoData } = useSystem();
  const navigate = useNavigate();

  const lockedCount = tickets.filter((t) => t.status === TICKET_STATUS.LOCKED).length;
  const activeWalkInCount = walkInQueue.filter((w) => w.status !== 'COMPLETED').length;
  const printedCount = tickets.filter(
    (t) =>
      t.status === TICKET_STATUS.CLAIMED || t.status === TICKET_STATUS.CLAIMED_BY_REP
  ).length;

  const navItems = [
    { to: '/registrar', label: 'Overview', icon: LayoutDashboard, end: true },
    {
      to: '/registrar/station-1',
      label: 'Station 1 · Prints',
      icon: Printer,
      badge: printedCount,
    },
    {
      to: '/registrar/station-2',
      label: 'Station 2 · Walk-In',
      icon: Users,
      badge: activeWalkInCount,
    },
    {
      to: '/registrar/locked',
      label: 'Locked Tickets',
      icon: LockOpen,
      badge: lockedCount,
      alert: lockedCount > 0,
    },
    { to: '/registrar/audit', label: 'Audit Logs', icon: FileSearch },
    {
      to: '/registrar/health',
      label: 'Health & Crypto',
      icon: Activity,
      alert: health?.failoverActive,
    },
  ];

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col lg:flex-row">
        {/* Sidebar Navigation */}
        <aside className="border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
          <div className="flex h-full flex-col justify-between p-4">
            <div>
              {/* Brand */}
              <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-900">
                    Registrar Ops
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {user?.name || 'Ms. Elena Santos'}
                  </p>
                </div>
              </div>

              {/* Navigation Links */}
              <nav className="mt-4 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                {navItems.map(({ to, label, icon: Icon, end, badge, alert }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) =>
                      `flex shrink-0 items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-xs font-bold transition ${
                        isActive
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{label}</span>
                        </span>
                        {typeof badge === 'number' && (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono-code text-[10px] font-extrabold ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : alert
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>

            {/* Bottom Utility Controls */}
            <div className="mt-4 hidden space-y-2 border-t border-slate-100 pt-4 lg:block">
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold text-slate-600">
                <Database className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">
                  {isSupabaseConfigured ? 'Supabase Connected' : 'Mock Sync (Phase 1)'}
                </span>
              </div>
              <SoftButton onClick={resetDemoData} className="w-full py-2 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Mock Data
              </SoftButton>
              <SoftButton variant="danger" onClick={handleLogout} className="w-full py-2 text-xs">
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </SoftButton>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-4 lg:p-8">
          {/* Mobile Quick Actions */}
          <div className="mb-4 flex items-center justify-end gap-2 lg:hidden">
            <SoftButton onClick={resetDemoData} className="px-3 py-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </SoftButton>
            <SoftButton variant="danger" onClick={handleLogout} className="px-3 py-1.5 text-xs">
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </SoftButton>
          </div>

          <FailoverBanner health={health} />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
