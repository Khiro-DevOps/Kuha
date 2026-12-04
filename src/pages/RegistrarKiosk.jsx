import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  QrCode,
  Printer,
  ShieldAlert,
  LogOut,
  Delete,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSystem } from '../context/SystemContext.jsx';
import { formatPin, TICKET_STATUS } from '../services/ticketMachine.js';
import PrintableDocument from '../components/PrintableDocument.jsx';
import QrCameraScanner from '../components/QrCameraScanner.jsx';
import PaperFeedAnimation from '../components/kiosk/PaperFeedAnimation.jsx';
import ResultAnimation from '../components/kiosk/ResultAnimation.jsx';
import {
  FailoverBanner,
  SoftButton,
  SoftCard,
  SoftInset,
  SoftModal,
} from '../components/soft/SoftUI.jsx';

export default function RegistrarKiosk() {
  const { user, isAuthenticated, logout } = useAuth();
  const {
    health,
    lookupTicketForKiosk,
    attemptKioskPinVerification,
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

  // Failure result modal (locked ticket / verification or printing error)
  const [failureResult, setFailureResult] = useState(null); // { title, message }

  useEffect(() => {
    if (!claimedTicketToPrint || printPhase !== 'printing') return;

    const timer = setInterval(() => {
      setPrintProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setPrintPhase('done');
          return 100;
        }
        return Math.min(100, prev + 4);
      });
    }, 160);

    return () => clearInterval(timer);
  }, [claimedTicketToPrint, printPhase]);

  const getPrintStageLabel = (progress) => {
    if (progress < 30) return 'Verifying SHA-256 integrity & decrypting document payload…';
    if (progress < 60) return 'Spooling Official Registrar Document to Express Printer (Tray A)…';
    if (progress < 90) return 'Printing pages & applying verification seal…';
    return 'Burning single-use QR ticket & dispensing document…';
  };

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
          setFailureResult({
            title: 'Ticket Locked',
            message: outcome.message,
          });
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
    } catch (err) {
      setPinModalTicket(null);
      setPinDigits('');
      setFailureResult({
        title: 'Printing Failed',
        message:
          err?.message ||
          'The kiosk could not complete your request. Please try again or proceed to Station 2.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePrintNow = () => {
    window.print();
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

      <div className="no-print flex min-h-screen flex-col overflow-x-hidden bg-slate-100 p-3 lg:p-4">
        <div className="flex w-full flex-1 flex-col">
          {/* Thin Operator Bar Above Kiosk Hardware Frame */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
              <span>Kiosk Terminal Simulation Mode</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">
                {user?.terminalLocation || 'Registrar Main Lobby'}
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <SoftButton onClick={refreshData} className="px-3 py-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
                Refresh
              </SoftButton>
              <SoftButton
                variant="danger"
                onClick={handleExitKiosk}
                className="px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                {isAuthenticated ? 'Sign Out' : 'Back to Sign In'}
              </SoftButton>
            </div>
          </div>

          {/* Kiosk Hardware Terminal Frame */}
          <div className="flex flex-1 flex-col overflow-hidden rounded-lg border-[6px] sm:border-[10px] border-slate-900 bg-slate-900 shadow-xl">
            {/* Top Hardware Bezel Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 bg-slate-900 px-3.5 sm:px-5 py-2.5 text-white">
              <div className="flex items-center gap-3">
                <span
                  className="h-2.5 w-2.5 rounded-full bg-slate-700 ring-2 ring-slate-600"
                  title="Built-in Kiosk Camera Sensor"
                />
                <div className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-slate-300" />
                  <span className="text-xs font-extrabold tracking-wider uppercase">
                    {(user?.name || 'Kuha Kiosk').replace(/\s*#\d+\b/, '')}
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
            <div className="flex flex-1 flex-col rounded-lg bg-slate-50 p-3 sm:p-5 lg:p-6">
              <FailoverBanner health={health} />

            {/* STATION 1: Express Appointment Kiosk */}
            <SoftCard className="flex flex-1 flex-col p-4 sm:p-6">
              <div className="mb-4 sm:mb-5 flex items-center justify-between gap-2">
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
              <SoftInset className="flex flex-1 flex-col justify-between p-3 sm:p-4">
                <QrCameraScanner onScan={handleScanTicketId} />

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleScanTicketId(manualId);
                  }}
                  className="mt-3 flex w-full flex-col gap-2 sm:flex-row"
                >
                  <input
                    type="text"
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                    placeholder="Or enter Ticket ID manually (e.g., TKT-2026-8841)"
                    className="soft-input font-mono-code min-w-0 w-full flex-1 px-3.5 py-2.5 text-sm uppercase text-slate-800"
                  />
                  <SoftButton type="submit" variant="primary" className="w-full shrink-0 sm:w-auto">
                    Verify ID
                  </SoftButton>
                </form>

                {/* Status Feedback Banner */}
                {scanResult && !scanResult.evaluation.allowed && (
                  <div
                    className={`mt-4 flex items-start gap-3 rounded-lg border p-4 text-xs font-semibold ${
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
            </SoftCard>
            </div>
          </div>

          {/* Mobile Action Bar Below Kiosk Card (50 | 50 side by side) */}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
            <SoftButton onClick={refreshData} className="w-full py-2.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Refresh
            </SoftButton>
            <SoftButton
              variant="danger"
              onClick={handleExitKiosk}
              className="w-full py-2.5 text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              {isAuthenticated ? 'Sign Out' : 'Back to Sign In'}
            </SoftButton>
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
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800">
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
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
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
          backdrop={
            claimedTicketToPrint ? (
              <PaperFeedAnimation
                progress={printProgress}
                phase={printPhase}
                ticket={claimedTicketToPrint}
              />
            ) : null
          }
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
                  <div className="flex flex-col items-center py-2 text-center">
                    <ResultAnimation variant="success" />
                    <p className="mt-4 text-sm font-extrabold text-slate-800">Claim Successful</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Dispensed to Tray A · Ticket marked{' '}
                      <strong className="text-emerald-700">{claimedTicketToPrint.status}</strong>.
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

        {/* Failure Result Modal (locked ticket / verification or printing error) */}
        <SoftModal
          open={Boolean(failureResult)}
          onClose={() => setFailureResult(null)}
          title={failureResult?.title || 'Request Failed'}
          subtitle="Your document was not printed."
        >
          {failureResult && (
            <div className="space-y-4">
              <div className="flex flex-col items-center py-2 text-center">
                <ResultAnimation variant="fail" />
                <p className="mt-4 text-sm font-extrabold text-slate-800">
                  {failureResult.title}
                </p>
                <p className="mt-1 text-xs text-slate-500">{failureResult.message}</p>
              </div>
              <div className="flex gap-2.5">
                <SoftButton
                  variant="primary"
                  onClick={() => setFailureResult(null)}
                  className="w-full py-2.5 text-xs"
                >
                  Back to Kiosk
                </SoftButton>
              </div>
            </div>
          )}
        </SoftModal>
      </div>
    </>
  );
}
