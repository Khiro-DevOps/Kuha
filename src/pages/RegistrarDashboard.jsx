import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Activity,
  ServerCrash,
  LockOpen,
  Play,
  CheckCircle2,
  FileSearch,
  KeyRound,
  LogOut,
  RotateCcw,
  Printer,
  Database,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSystem } from '../context/SystemContext.jsx';
import { TICKET_STATUS } from '../services/ticketMachine.js';
import { cryptoService } from '../services/cryptoService.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import {
  FailoverBanner,
  SoftButton,
  SoftCard,
  SoftInset,
  TicketStatusBadge,
} from '../components/soft/SoftUI.jsx';

const AUDIT_FILTERS = [
  'ALL',
  'REQUEST_CREATED',
  'DOCUMENT_PRINTED',
  'CLAIMED_BY_REP',
  'PIN_FAILED',
  'TICKET_LOCKED',
  'TICKET_UNLOCKED',
  'NODE_FAILOVER',
];

export default function RegistrarDashboard() {
  const { user, logout } = useAuth();
  const {
    tickets,
    walkInQueue,
    auditLogs,
    health,
    simulatePrimaryCrash,
    togglePrimaryCrash,
    callNextWalkIn,
    completeWalkIn,
    unlockLockedTicket,
    resetDemoData,
  } = useSystem();
  const navigate = useNavigate();

  const [auditFilter, setAuditFilter] = useState('ALL');
  const [unlockedToast, setUnlockedToast] = useState(null);
  const [cryptoPreview, setCryptoPreview] = useState(null);
  const [isEncrypting, setIsEncrypting] = useState(false);

  const station1Feed = useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.status === TICKET_STATUS.CLAIMED ||
          t.status === TICKET_STATUS.CLAIMED_BY_REP
      ),
    [tickets]
  );

  const lockedTickets = useMemo(
    () => tickets.filter((t) => t.status === TICKET_STATUS.LOCKED),
    [tickets]
  );

  const activeWalkIns = useMemo(
    () => walkInQueue.filter((w) => w.status !== 'COMPLETED'),
    [walkInQueue]
  );

  const filteredLogs = useMemo(
    () =>
      auditFilter === 'ALL'
        ? auditLogs
        : auditLogs.filter((l) => l.eventType === auditFilter),
    [auditLogs, auditFilter]
  );

  const handleUnlock = async (ticketId) => {
    const unlocked = await unlockLockedTicket(ticketId, user?.name || 'Ms. Elena Santos');
    if (unlocked) {
      setUnlockedToast(`Unlocked ${unlocked.id} — New 6-digit PIN: ${unlocked.pin}`);
      setTimeout(() => setUnlockedToast(null), 6000);
    }
  };

  const handleRunCryptoDemo = async () => {
    const sample = tickets[0];
    if (!sample) return;
    setIsEncrypting(true);
    try {
      const envelope = await cryptoService.encryptArchivePayload({
        ticketId: sample.id,
        studentId: sample.studentId,
        documentType: sample.documentType,
        status: sample.status,
      });
      const verified = await cryptoService.decryptArchivePayload(envelope);
      setCryptoPreview({
        ticketId: sample.id,
        cipher: envelope.cipher,
        kem: envelope.kem,
        pqcTarget: envelope.pqcReadyTarget,
        sha256: envelope.sha256,
        ciphertextSnippet: envelope.ciphertext.slice(0, 44) + '…',
        integrityVerified: verified.integrityVerified,
      });
    } finally {
      setIsEncrypting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen px-4 py-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <FailoverBanner health={health} />

        {/* Header */}
        <header className="soft-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="soft-inset flex h-12 w-12 items-center justify-center rounded-2xl text-indigo-600">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-800">
                Registrar Operations Dashboard
              </h1>
              <p className="text-xs text-slate-500">
                {user?.name} · {user?.title || 'University Registrar'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="soft-pill inline-flex items-center gap-1.5 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-slate-600">
              <Database className="h-3.5 w-3.5 text-indigo-500" />
              {isSupabaseConfigured
                ? 'Supabase Connected'
                : 'Phase 1: Mock Sync (Supabase Ready)'}
            </span>
            <SoftButton onClick={resetDemoData} className="text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Mock Data
            </SoftButton>
            <SoftButton variant="danger" onClick={handleLogout} className="text-xs">
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </SoftButton>
          </div>
        </header>

        {/* System Health & Failover Resilience Panel */}
        <SoftCard className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className={`soft-inset flex h-11 w-11 items-center justify-center rounded-2xl ${
                  simulatePrimaryCrash ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-800">
                  Distributed Failover Health Monitor
                </h2>
                <p className="text-xs text-slate-500">
                  Active Node:{' '}
                  <strong className="font-mono-code text-slate-700">
                    {health.activeNode}
                  </strong>{' '}
                  · Timeout Guard: 1500ms · Latency: {health.lastLatencyMs}ms
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-bold">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    simulatePrimaryCrash ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                />
                <span>Primary (:4001)</span>
                <span className="ml-2 h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span>Backup (:4002)</span>
              </div>

              <SoftButton
                variant={simulatePrimaryCrash ? 'danger' : 'default'}
                onClick={() => togglePrimaryCrash(!simulatePrimaryCrash)}
                className="text-xs"
              >
                <ServerCrash className="h-4 w-4" />
                {simulatePrimaryCrash
                  ? 'Restore Primary Node'
                  : 'Simulate Primary Crash'}
              </SoftButton>
            </div>
          </div>
        </SoftCard>

        {unlockedToast && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-sm">
            {unlockedToast}
          </div>
        )}

        {/* 2-Station Live Monitor */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Station 1 Express Feed */}
          <SoftCard className="lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
                  Station 1 Feed
                </span>
                <h2 className="text-base font-extrabold text-slate-800">
                  Express Kiosk Prints ({station1Feed.length})
                </h2>
              </div>
              <Printer className="h-5 w-5 text-indigo-500" />
            </div>

            <div className="space-y-3">
              {station1Feed.length === 0 ? (
                <SoftInset className="p-4 text-center text-xs text-slate-500">
                  No documents printed yet.
                </SoftInset>
              ) : (
                station1Feed.map((t) => (
                  <SoftInset key={t.id} className="p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-code text-xs font-extrabold text-indigo-700">
                        {t.id}
                      </span>
                      <TicketStatusBadge status={t.status} />
                    </div>
                    <p className="mt-1 text-xs font-bold text-slate-800">
                      {t.documentType} (x{t.quantity})
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {t.studentName} ·{' '}
                      {t.claimantType === 'REPRESENTATIVE'
                        ? `Claimed by Rep: ${t.representativeName}`
                        : 'Self-Claimed'}
                    </p>
                  </SoftInset>
                ))
              )}
            </div>
          </SoftCard>

          {/* Station 2 Walk-In Queue & Locked Ticket Override */}
          <SoftCard className="lg:col-span-7">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Walk-In Queue */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                      Station 2 Queue
                    </span>
                    <h2 className="text-base font-extrabold text-slate-800">
                      Walk-In Counter ({activeWalkIns.length})
                    </h2>
                  </div>
                  <SoftButton
                    variant="primary"
                    onClick={() => callNextWalkIn(user?.name)}
                    className="px-3 py-1.5 text-xs"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Call Next
                  </SoftButton>
                </div>

                <div className="space-y-2.5">
                  {activeWalkIns.length === 0 ? (
                    <SoftInset className="p-4 text-center text-xs text-slate-500">
                      No walk-in tickets waiting.
                    </SoftInset>
                  ) : (
                    activeWalkIns.map((item) => (
                      <SoftInset
                        key={item.id}
                        className="flex items-center justify-between p-3"
                      >
                        <div>
                          <p className="font-mono-code text-base font-extrabold text-slate-800">
                            {item.queueNumber}
                          </p>
                          <span
                            className={`text-[10px] font-extrabold uppercase ${
                              item.status === 'SERVING'
                                ? 'text-emerald-600'
                                : 'text-amber-600'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        {item.status === 'SERVING' && (
                          <SoftButton
                            variant="success"
                            onClick={() => completeWalkIn(item.id, user?.name)}
                            className="px-3 py-1.5 text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Complete
                          </SoftButton>
                        )}
                      </SoftInset>
                    ))
                  )}
                </div>
              </div>

              {/* Locked Tickets Queue */}
              <div>
                <div className="mb-3">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-600">
                    Station 2 Overrides
                  </span>
                  <h2 className="text-base font-extrabold text-slate-800">
                    Locked Tickets ({lockedTickets.length})
                  </h2>
                </div>

                <div className="space-y-2.5">
                  {lockedTickets.length === 0 ? (
                    <SoftInset className="p-4 text-center text-xs text-slate-500">
                      No locked tickets awaiting ID verification.
                    </SoftInset>
                  ) : (
                    lockedTickets.map((t) => (
                      <SoftInset key={t.id} className="space-y-2 p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-code text-xs font-extrabold text-rose-700">
                            {t.id}
                          </span>
                          <span className="text-[10px] font-bold text-rose-600">
                            {t.failedAttempts}/3 PIN fails
                          </span>
                        </div>
                        <p className="text-xs font-bold text-slate-800">
                          {t.studentName} — {t.documentType}
                        </p>
                        <SoftButton
                          variant="primary"
                          onClick={() => handleUnlock(t.id)}
                          className="w-full py-2 text-xs"
                        >
                          <LockOpen className="h-3.5 w-3.5" />
                          Verify ID &amp; Unlock / Reset PIN
                        </SoftButton>
                      </SoftInset>
                    ))
                  )}
                </div>
              </div>
            </div>
          </SoftCard>
        </div>

        {/* Crypto-Agility & Immutable Audit Logs */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Crypto-Agility Panel */}
          <SoftCard className="lg:col-span-4">
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-indigo-600" />
              <div>
                <h2 className="text-sm font-extrabold text-slate-800">
                  Crypto-Agility &amp; Archival Security
                </h2>
                <p className="text-[11px] text-slate-500">
                  AES-256-GCM + RSA-OAEP · ML-KEM (Kyber) Ready
                </p>
              </div>
            </div>

            <SoftButton
              onClick={handleRunCryptoDemo}
              disabled={isEncrypting}
              className="w-full text-xs"
            >
              {isEncrypting
                ? 'Encrypting & Verifying…'
                : 'Run Live Web Crypto Archive Test'}
            </SoftButton>

            {cryptoPreview && (
              <SoftInset className="mt-4 space-y-1.5 p-3.5 text-[11px]">
                <p className="font-bold text-emerald-700">
                  ✓ Round-Trip Decrypted &amp; SHA-256 Verified ({cryptoPreview.ticketId})
                </p>
                <p>
                  <strong>Cipher:</strong> {cryptoPreview.cipher}
                </p>
                <p>
                  <strong>Active KEM:</strong> {cryptoPreview.kem}
                </p>
                <p>
                  <strong>PQC Upgrade Path:</strong> {cryptoPreview.pqcTarget}
                </p>
                <p className="font-mono-code break-all text-[10px] text-slate-500">
                  Ciphertext: {cryptoPreview.ciphertextSnippet}
                </p>
              </SoftInset>
            )}
          </SoftCard>

          {/* Immutable Audit Logs */}
          <SoftCard className="lg:col-span-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSearch className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-extrabold text-slate-800">
                  Immutable Audit Logs ({filteredLogs.length})
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AUDIT_FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setAuditFilter(f)}
                    className={`rounded-xl px-2.5 py-1 text-[10px] font-extrabold cursor-pointer transition ${
                      auditFilter === f
                        ? 'bg-indigo-600 text-white'
                        : 'soft-btn text-slate-600'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {filteredLogs.map((log) => (
                <SoftInset
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-2 p-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">
                        {log.eventType}
                      </span>
                      {log.ticketId && (
                        <span className="font-mono-code text-[11px] font-bold text-slate-600">
                          {log.ticketId}
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-slate-500">
                        {log.actor}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-700">{log.details}</p>
                  </div>
                  <div className="text-right font-mono-code text-[10px] text-slate-400">
                    <p>{new Date(log.timestamp).toLocaleTimeString()}</p>
                    <p>{log.nodeId}</p>
                  </div>
                </SoftInset>
              ))}
            </div>
          </SoftCard>
        </div>
      </div>
    </div>
  );
}
