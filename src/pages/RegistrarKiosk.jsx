import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  Ticket,
  Printer,
  ShieldAlert,
  CheckCircle2,
  LogOut,
  Delete,
  Sparkles,
  Users,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSystem } from '../context/SystemContext.jsx';
import { formatPin, TICKET_STATUS } from '../services/ticketMachine.js';
import PrintableDocument from '../components/PrintableDocument.jsx';
import QrCameraScanner from '../components/QrCameraScanner.jsx';
import {
  FailoverBanner,
  SoftButton,
  SoftCard,
  SoftInset,
  SoftModal,
  TicketStatusBadge,
} from '../components/soft/SoftUI.jsx';

export default function RegistrarKiosk() {
  const { user, isAuthenticated, logout } = useAuth();
  const {
    tickets,
    health,
    lookupTicketForKiosk,
    attemptKioskPinVerification,
    issueWalkInNumber,
    refreshData,
  } = useSystem();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [manualId, setManualId] = useState('');
  const [scanResult, setScanResult] = useState(null);

  // PIN Modal state
  const [pinModalTicket, setPinModalTicket] = useState(null);
  const [pinDigits, setPinDigits] = useState('');
  const [pinFeedback, setPinFeedback] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Print Modal state (with simulated kiosk printing progress)
  const [claimedTicketToPrint, setClaimedTicketToPrint] = useState(null);
  const [printProgress, setPrintProgress] = useState(0);
  const [printPhase, setPrintPhase] = useState('idle'); // 'idle' | 'printing' | 'done'

  useEffect(() => {
    if (!claimedTicketToPrint || printPhase !== 'printing') return;

    const timer = setInterval(() => {
      setPrintProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setPrintPhase('done');
          return 100;
        }
        return Math.min(100, prev + 8);
      });
    }, 220);

    return () => clearInterval(timer);
  }, [claimedTicketToPrint, printPhase]);

  const getPrintStageLabel = (progress) => {
    if (progress < 30) return 'Verifying SHA-256 integrity & decrypting document payload…';
    if (progress < 60) return 'Spooling Official Registrar Document to Express Printer (Tray A)…';
    if (progress < 90) return 'Printing pages & applying verification seal…';
    return 'Burning single-use QR ticket & dispensing document…';
  };

  // Station 2 Walk-In state
  const [latestWalkIn, setLatestWalkIn] = useState(null);
  const [isIssuingWalkIn, setIsIssuingWalkIn] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const tick = setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const handleScanTicketId = useCallback(
    (ticketId) => {
      const clean = String(ticketId || '').trim();
      if (!clean) return;
      setManualId(clean);

      const { ticket, evaluation } = lookupTicketForKiosk(clean);
      setScanResult({ ticket, evaluation });

      if (evaluation.allowed && ticket) {
        setPinModalTicket(ticket);
        setPinDigits('');
        setPinFeedback(null);
      }
    },
    [lookupTicketForKiosk]
  );

  // Auto-open ticket if scanned via external camera opening /kiosk?ticket=...
  useEffect(() => {
    const ticketParam = searchParams.get('ticket');
    if (ticketParam) {
      handleScanTicketId(ticketParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, handleScanTicketId]);

  const handleKeypadPress = (digit) => {
    if (pinDigits.length >= 6) return;
    setPinDigits((prev) => prev + digit);
  };

  const handleKeypadBackspace = () => {
    setPinDigits((prev) => prev.slice(0, -1));
  };

  const handleSubmitPin = async () => {
    if (!pinModalTicket || pinDigits.length < 6) return;
    setIsVerifying(true);
    try {
      const outcome = await attemptKioskPinVerification(
        pinModalTicket.id,
        pinDigits,
        user?.name || 'Express Kiosk #01'
      );

      if (outcome.success) {
        setPinModalTicket(null);
        setPinDigits('');
        setScanResult({
          ticket: outcome.ticket,
          evaluation: {
            allowed: false,
            effectiveStatus: outcome.ticket.status,
            reason: outcome.message,
          },
        });
        setClaimedTicketToPrint(outcome.ticket);
        setPrintProgress(8);
        setPrintPhase('printing');
      } else {
        setPinDigits('');
        setPinFeedback({
          type: outcome.lockedNow ? 'locked' : 'error',
          message: outcome.message,
        });
        if (outcome.lockedNow) {
          setPinModalTicket(null);
          setScanResult({
            ticket: outcome.ticket,
            evaluation: {
              allowed: false,
              effectiveStatus: TICKET_STATUS.LOCKED,
              reason: outcome.message,
            },
          });
        } else {
          setPinModalTicket(outcome.ticket);
        }
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePrintNow = () => {
    window.print();
  };

  const handleGetWalkIn = async () => {
    setIsIssuingWalkIn(true);
    try {
      const slip = await issueWalkInNumber(user?.name || 'Express Kiosk #01');
      setLatestWalkIn(slip);
    } finally {
      setIsIssuingWalkIn(false);
    }
  };

  const handleExitKiosk = () => {
    if (isAuthenticated) {
      logout();
    }
    navigate('/', { replace: true });
  };

  return (
    <>
      <PrintableDocument ticket={claimedTicketToPrint} />

      <div className="no-print min-h-screen bg-slate-100 px-4 py-5 lg:px-6">
        <div className="w-full">
          {/* Thin Operator Bar Above Kiosk Hardware Frame */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>Kiosk Terminal Simulation Mode</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">
                {user?.terminalLocation || 'Registrar Main Lobby'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <SoftButton onClick={refreshData} className="px-3 py-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Refresh
              </SoftButton>
              <SoftButton
                variant={isAuthenticated ? 'danger' : 'default'}
                onClick={handleExitKiosk}
                className="px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                {isAuthenticated ? 'Sign Out' : 'Back to Sign In'}
              </SoftButton>
            </div>
          </div>

          {/* Kiosk Hardware Terminal Frame */}
          <div className="overflow-hidden rounded-[26px] border-[10px] border-slate-900 bg-slate-900 shadow-xl">
            {/* Top Hardware Bezel Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-5 py-2.5 text-white">
              <div className="flex items-center gap-3">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-slate-700 ring-2 ring-slate-600"
                  title="Built-in Kiosk Camera Sensor"
                />
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-slate-300" />
                  <span className="text-xs font-extrabold tracking-wider uppercase">
                    {user?.name || 'Express Kiosk #01'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 text-[11px] font-medium text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      health?.failoverActive ? 'bg-amber-400' : 'bg-emerald-400'
                    }`}
                  />
                  {health?.failoverActive ? 'Backup Node Active' : 'Primary Node Online'}
                </span>
                <span className="hidden sm:inline text-slate-500">|</span>
                <span className="hidden sm:inline">Printer Tray A: Ready</span>
                <span className="text-slate-500">|</span>
                <span className="font-mono-code font-bold text-white">{clockText}</span>
              </div>
            </div>

            {/* Inner Kiosk Touchscreen Display */}
            <div className="rounded-2xl bg-slate-50 p-5 lg:p-6">
              <FailoverBanner health={health} />

              {/* Kiosk Welcome Banner */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                    University Registrar Self-Service Kiosk
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Touch Station 1 to scan your QR Claim Ticket, or Station 2 for a Walk-In Queue Number.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700">
                    2-Station Express Flow
                  </span>
                </div>
              </div>

              {/* 2-Station Grid */}
              <div className="grid gap-5 lg:grid-cols-12">
            {/* STATION 1: Express Appointment Kiosk */}
            <SoftCard className="lg:col-span-7">
              <div className="mb-5 flex items-center justify-between gap-2">
                <div>
                  <span className="soft-pill inline-block bg-indigo-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                    Station 1 · Express Appointment Kiosk
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold text-slate-800">
                    Scan QR Claim Ticket
                  </h2>
                  <p className="text-xs text-slate-500">
                    Two-factor verification (QR + 6-Digit PIN) with burn-on-print protection
                  </p>
                </div>
              </div>

              {/* Camera QR Scanner + Manual Ticket ID Fallback */}
              <SoftInset className="p-4">
                <QrCameraScanner onScan={handleScanTicketId} />

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleScanTicketId(manualId);
                  }}
                  className="mt-3 flex w-full gap-2"
                >
                  <input
                    type="text"
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                    placeholder="Or enter Ticket ID manually (e.g., TKT-2026-8841)"
                    className="soft-input font-mono-code flex-1 px-3.5 py-2.5 text-sm uppercase text-slate-800"
                  />
                  <SoftButton type="submit" variant="primary">
                    Verify ID
                  </SoftButton>
                </form>

                {/* Status Feedback Banner */}
                {scanResult && !scanResult.evaluation.allowed && (
                  <div
                    className={`mt-4 flex items-start gap-3 rounded-2xl border p-4 text-xs font-semibold ${
                      scanResult.evaluation.effectiveStatus === TICKET_STATUS.CLAIMED ||
                      scanResult.evaluation.effectiveStatus === TICKET_STATUS.CLAIMED_BY_REP
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                        : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-extrabold">
                        Status: {scanResult.evaluation.effectiveStatus}
                      </p>
                      <p className="mt-0.5 font-medium">{scanResult.evaluation.reason}</p>
                    </div>
                  </div>
                )}
              </SoftInset>

              {/* Quick Ticket Lookup from Supabase */}
              <div className="mt-5">
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-slate-500" />
                  <span>Recent Tickets ({tickets.length})</span>
                </div>
                {tickets.length === 0 ? (
                  <SoftInset className="p-4 text-center text-xs text-slate-500">
                    No tickets in Supabase yet. Scan a Student QR code or create a request in the Student Portal.
                  </SoftInset>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {tickets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleScanTicketId(t.id)}
                        className="soft-btn flex flex-col items-start p-3.5 text-left"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-mono-code text-xs font-extrabold text-indigo-700">
                            {t.id}
                          </span>
                          <TicketStatusBadge status={t.status} />
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-xs font-bold text-slate-700">
                          {t.documentType}
                        </p>
                        <div className="mt-1 flex w-full items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {t.claimantType === 'REPRESENTATIVE'
                              ? `Rep: ${t.representativeName}`
                              : 'Self-Claim'}
                          </span>
                          <span className="font-mono-code text-slate-400">
                            {t.studentId}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </SoftCard>

            {/* STATION 2: Walk-In Queue Generator */}
            <SoftCard className="flex flex-col justify-between lg:col-span-5">
              <div>
                <span className="soft-pill inline-block bg-amber-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                  Station 2 · Walk-In &amp; Manual Assistance
                </span>
                <h2 className="mt-2 text-xl font-extrabold text-slate-800">
                  Walk-In Queue Generator
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  No online appointment or have a LOCKED ticket? Tap below to get a Registrar
                  Counter queue number.
                </p>

                <SoftInset className="mt-6 flex flex-col items-center p-6 text-center">
                  <div className="soft-card-sm mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-amber-600">
                    <Ticket className="h-8 w-8" />
                  </div>
                  <SoftButton
                    variant="primary"
                    onClick={handleGetWalkIn}
                    disabled={isIssuingWalkIn}
                    className="w-full py-4 text-base font-extrabold"
                  >
                    <Users className="h-5 w-5" />
                    {isIssuingWalkIn ? 'Issuing Slip…' : 'Get Walk-in Queue Number'}
                  </SoftButton>
                  <p className="mt-3 text-[11px] text-slate-500">
                    Instantly pushes your number to the Registrar Dashboard (Station 2 Queue)
                  </p>
                </SoftInset>

                {latestWalkIn && (
                  <div className="soft-card-sm mt-5 border border-emerald-200/80 p-5 text-center">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Your Walk-In Queue Number
                    </p>
                    <p className="font-mono-code mt-1 text-4xl font-extrabold tracking-wider text-slate-800">
                      {latestWalkIn.queueNumber}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">
                      Please wait for your number to be called at{' '}
                      <strong>Station 2 (Registrar Counter)</strong>.
                    </p>
                  </div>
                )}
              </div>

              <SoftInset className="mt-6 p-4 text-xs text-slate-600">
                <p className="font-extrabold text-slate-700">2-Station Traffic Rule</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-500">
                  <li>
                    <strong>Station 1:</strong> Paid QR + PIN holders claim &amp; print in under 15 seconds.
                  </li>
                  <li>
                    <strong>Station 2:</strong> Walk-ins and tickets locked after 3 failed PIN attempts.
                  </li>
                </ul>
              </SoftInset>
            </SoftCard>
              </div>
            </div>

            {/* Bottom Hardware Dispenser & Scanner Bay Strip */}
            <div className="grid grid-cols-2 gap-3 bg-slate-900 px-5 py-3 text-[11px] text-slate-400">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2">
                <span className="font-bold uppercase tracking-wider text-slate-300">
                  QR Optical Bay
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-code text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  READY
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2">
                <span className="font-bold uppercase tracking-wider text-slate-300">
                  Dispenser Slot · Tray A
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-mono-code ${
                    printPhase === 'printing'
                      ? 'text-amber-400'
                      : printPhase === 'done'
                        ? 'text-emerald-400'
                        : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      printPhase === 'printing'
                        ? 'animate-ping bg-amber-400'
                        : printPhase === 'done'
                          ? 'bg-emerald-400'
                          : 'bg-slate-600'
                    }`}
                  />
                  {printPhase === 'printing'
                    ? 'PRINTING…'
                    : printPhase === 'done'
                      ? 'COLLECT DOC'
                      : 'IDLE'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 6-Digit PIN Verification Modal */}
        <SoftModal
          open={Boolean(pinModalTicket)}
          onClose={() => {
            setPinModalTicket(null);
            setPinDigits('');
            setPinFeedback(null);
          }}
          title="Enter 6-Digit Claim PIN"
          subtitle={
            pinModalTicket
              ? `${pinModalTicket.id} · ${pinModalTicket.documentType}`
              : ''
          }
        >
          {pinModalTicket && (
            <div className="space-y-4">
              {pinModalTicket.claimantType === 'REPRESENTATIVE' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
                  Authorized Representative Claim:{' '}
                  <strong>{pinModalTicket.representativeName}</strong>
                </div>
              )}

              <SoftInset className="py-4 text-center">
                <p className="font-mono-code text-3xl font-extrabold tracking-[0.22em] text-slate-800">
                  {pinDigits ? formatPin(pinDigits) : '___-___'}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Attempts used: {pinModalTicket.failedAttempts || 0} / 3
                </p>
              </SoftInset>

              {pinFeedback && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {pinFeedback.message}
                </div>
              )}

              {/* Tactile Soft UI Numpad */}
              <div className="grid grid-cols-3 gap-2.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <SoftButton
                    key={digit}
                    onClick={() => handleKeypadPress(digit)}
                    className="font-mono-code py-3.5 text-lg font-extrabold"
                  >
                    {digit}
                  </SoftButton>
                ))}
                <SoftButton
                  onClick={() => setPinDigits('')}
                  className="py-3.5 text-xs font-bold text-slate-500"
                >
                  Clear
                </SoftButton>
                <SoftButton
                  onClick={() => handleKeypadPress('0')}
                  className="font-mono-code py-3.5 text-lg font-extrabold"
                >
                  0
                </SoftButton>
                <SoftButton
                  onClick={handleKeypadBackspace}
                  className="py-3.5 text-slate-600"
                  aria-label="Backspace"
                >
                  <Delete className="h-5 w-5" />
                </SoftButton>
              </div>

              <SoftButton
                variant="primary"
                onClick={handleSubmitPin}
                disabled={pinDigits.length < 6 || isVerifying}
                className="w-full py-3.5"
              >
                <Printer className="h-4 w-4" />
                {isVerifying ? 'Verifying…' : 'Verify PIN & Print Document'}
              </SoftButton>
            </div>
          )}
        </SoftModal>

        {/* Simulated Kiosk Printing & Official Document Dispense Modal */}
        <SoftModal
          open={Boolean(claimedTicketToPrint)}
          onClose={
            printPhase === 'done'
              ? () => {
                  setClaimedTicketToPrint(null);
                  setPrintPhase('idle');
                  setPrintProgress(0);
                }
              : undefined
          }
          title={
            printPhase === 'printing'
              ? 'Printing Official Document…'
              : 'Document Printed & QR Burned'
          }
          subtitle={
            printPhase === 'printing'
              ? 'Express Kiosk Printer — Tray A (Simulated)'
              : 'Please collect your document from Tray A. QR ticket is now burned.'
          }
        >
          {claimedTicketToPrint && (
            <div className="space-y-4">
              {printPhase === 'printing' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span className="flex items-center gap-2">
                      <Printer className="h-4 w-4 animate-pulse text-indigo-600" />
                      {getPrintStageLabel(printProgress)}
                    </span>
                    <span className="font-mono-code text-slate-900">{printProgress}%</span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-slate-900 transition-all duration-200"
                      style={{ width: `${printProgress}%` }}
                    />
                  </div>

                  <SoftInset className="space-y-1 p-3.5 text-xs">
                    <p className="font-bold text-slate-800">
                      {claimedTicketToPrint.documentType} (x{claimedTicketToPrint.quantity})
                    </p>
                    <p className="text-slate-500">
                      Ticket: <span className="font-mono-code">{claimedTicketToPrint.id}</span> ·{' '}
                      {claimedTicketToPrint.studentName}
                    </p>
                  </SoftInset>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    <span>
                      Dispensed to Tray A · Ticket marked{' '}
                      <strong>{claimedTicketToPrint.status}</strong>.
                    </span>
                  </div>

                  {/* Simulated Printed Sheet Preview */}
                  <div className="rounded-xl border border-slate-300 bg-white p-4 text-xs text-slate-800">
                    <div className="border-b border-slate-200 pb-2 text-center">
                      <p className="text-[10px] font-bold tracking-widest uppercase text-slate-500">
                        Office of the University Registrar
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                        {claimedTicketToPrint.documentType}
                      </p>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-slate-400">Student:</span>{' '}
                        <strong className="text-slate-800">
                          {claimedTicketToPrint.studentName}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400">ID:</span>{' '}
                        <strong className="font-mono-code text-slate-800">
                          {claimedTicketToPrint.studentId}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Copies:</span>{' '}
                        <strong className="text-slate-800">
                          {claimedTicketToPrint.quantity}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400">Claimant:</span>{' '}
                        <strong className="text-slate-800">
                          {claimedTicketToPrint.claimantType === 'REPRESENTATIVE'
                            ? claimedTicketToPrint.representativeName
                            : 'Self-Claim'}
                        </strong>
                      </div>
                    </div>
                    <p className="font-mono-code mt-3 truncate border-t border-slate-100 pt-2 text-[10px] text-slate-400">
                      SHA-256: {claimedTicketToPrint.sha256Hash}
                    </p>
                  </div>

                  <div className="flex gap-2.5">
                    <SoftButton
                      onClick={handlePrintNow}
                      className="flex-1 py-2.5 text-xs"
                    >
                      <Printer className="h-4 w-4" />
                      Browser Print Dialog
                    </SoftButton>
                    <SoftButton
                      variant="primary"
                      onClick={() => {
                        setClaimedTicketToPrint(null);
                        setPrintPhase('idle');
                        setPrintProgress(0);
                      }}
                      className="flex-1 py-2.5 text-xs"
                    >
                      Done / Next Student
                    </SoftButton>
                  </div>
                </>
              )}
            </div>
          )}
        </SoftModal>
      </div>
    </>
  );
}
