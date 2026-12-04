import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  FileText,
  Wallet,
  PlusCircle,
  UserCheck,
  Users,
  Copy,
  Check,
  WifiOff,
  LogOut,
  CreditCard,
  ShieldCheck,
  CalendarClock,
  RotateCcw,
  Download,
  Maximize2,
  X,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useSystem } from '../context/SystemContext.jsx';
import { DOCUMENT_CATALOG, PAYMENT_METHODS } from '../config/constants.js';
import { buildQrTicketUrl, TICKET_STATUS } from '../services/ticketMachine.js';
import SidebarLayout from '../components/SidebarLayout.jsx';
import {
  FailoverBanner,
  SoftButton,
  SoftCard,
  SoftInset,
  SoftModal,
  TicketStatusBadge,
} from '../components/soft/SoftUI.jsx';

export default function StudentPortal() {
  const { user, logout } = useAuth();
  const { tickets, health, createDocumentRequest, refreshData } = useSystem();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('wallet'); // 'wallet' | 'request'
  const [selectedDocId, setSelectedDocId] = useState(DOCUMENT_CATALOG[0].id);
  const [quantity, setQuantity] = useState(1);
  const [claimantType, setClaimantType] = useState('SELF');
  const [representativeName, setRepresentativeName] = useState('');
  const [authorizationConsent, setAuthorizationConsent] = useState(false);
  const [formError, setFormError] = useState('');

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].id);
  const [isProcessingPay, setIsProcessingPay] = useState(false);

  const [copiedId, setCopiedId] = useState(null);
  const [walletFilter, setWalletFilter] = useState('ALL');
  const [expandedTicket, setExpandedTicket] = useState(null);
  const [repTouched, setRepTouched] = useState(false);

  const myTickets = useMemo(() => {
    if (!user?.studentId) return tickets;
    return tickets.filter((t) => t.studentId === user.studentId);
  }, [tickets, user?.studentId]);

  const ticketStats = useMemo(() => {
    const active = myTickets.filter((t) => t.status === TICKET_STATUS.ACTIVE).length;
    const claimed = myTickets.filter(
      (t) => t.status === TICKET_STATUS.CLAIMED || t.status === TICKET_STATUS.CLAIMED_BY_REP
    ).length;
    const attention = myTickets.filter(
      (t) => t.status === TICKET_STATUS.LOCKED || t.status === TICKET_STATUS.EXPIRED
    ).length;
    return { active, claimed, attention, total: myTickets.length };
  }, [myTickets]);

  const featuredTicket = useMemo(() => {
    return (
      myTickets.find((t) => t.status === TICKET_STATUS.ACTIVE) ||
      myTickets[0] ||
      null
    );
  }, [myTickets]);

  const selectedDoc = useMemo(
    () => DOCUMENT_CATALOG.find((d) => d.id === selectedDocId) || DOCUMENT_CATALOG[0],
    [selectedDocId]
  );

  const totalAmount = selectedDoc.unitPrice * quantity;

  const hasDuplicateActiveDoc = useMemo(() => {
    return myTickets.some(
      (t) =>
        t.status === TICKET_STATUS.ACTIVE &&
        t.documentType === selectedDoc.name
    );
  }, [myTickets, selectedDoc]);

  const repNameTrimmed = representativeName.trim();
  const repNameInvalid =
    claimantType === 'REPRESENTATIVE' &&
    (repNameTrimmed.length < 3 || !/^[a-zA-Z\s.'-]+$/.test(repNameTrimmed));

  const isRequestValid =
    quantity >= 1 &&
    quantity <= 5 &&
    (claimantType === 'SELF' || (!repNameInvalid && authorizationConsent));

  const handleDownloadQrPng = (ticket) => {
    const svgEl = document.getElementById(`qr-svg-${ticket.id}`);
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 820;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Pure white background for maximum scanner contrast
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle border
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

      // Header
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('KUHA · QR CLAIM TICKET', canvas.width / 2, 78);

      ctx.fillStyle = '#4F46E5';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(ticket.id, canvas.width / 2, 118);

      ctx.fillStyle = '#334155';
      ctx.font = '600 18px sans-serif';
      ctx.fillText(ticket.documentType.slice(0, 44), canvas.width / 2, 154);

      // Draw crisp QR code
      const qrSize = 360;
      ctx.drawImage(img, (canvas.width - qrSize) / 2, 190, qrSize, qrSize);

      // 6-Digit PIN
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('6-DIGIT KIOSK PIN', canvas.width / 2, 605);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 46px monospace';
      ctx.fillText(ticket.pin, canvas.width / 2, 658);

      // Metadata footer
      ctx.fillStyle = '#475569';
      ctx.font = '500 16px sans-serif';
      const claimantText =
        ticket.claimantType === 'REPRESENTATIVE'
          ? `Authorized Rep: ${ticket.representativeName}`
          : `Student: ${ticket.studentName} (${ticket.studentId})`;
      ctx.fillText(claimantText, canvas.width / 2, 715);
      ctx.fillText(
        `Expires: ${new Date(ticket.expiresAt).toLocaleDateString()} · Status: ${ticket.status}`,
        canvas.width / 2,
        748
      );

      URL.revokeObjectURL(url);

      const link = document.createElement('a');
      link.download = `QR-Ticket-${ticket.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = url;
  };

  const studentTickets = useMemo(() => {
    const filtered =
      walletFilter === 'ACTIVE'
        ? myTickets.filter((t) => t.status === TICKET_STATUS.ACTIVE)
        : myTickets;
    return filtered;
  }, [myTickets, walletFilter]);

  const handleOpenCheckout = (e) => {
    e.preventDefault();
    setFormError('');
    if (claimantType === 'REPRESENTATIVE') {
      setRepTouched(true);
      if (repNameTrimmed.length < 3) {
        setFormError('Representative full name must be at least 3 characters.');
        return;
      }
      if (!/^[a-zA-Z\s.'-]+$/.test(repNameTrimmed)) {
        setFormError('Representative name should only contain letters and spaces.');
        return;
      }
      if (!authorizationConsent) {
        setFormError('You must accept the Digital Authorization Consent to continue.');
        return;
      }
    }
    setCheckoutOpen(true);
  };

  const handleConfirmPayment = async () => {
    setIsProcessingPay(true);
    try {
      await createDocumentRequest({
        studentId: user?.studentId || '2022-04189',
        studentName: user?.name || 'Juan Dela Cruz',
        program: user?.program || 'BS Computer Science',
        documentType: selectedDoc.name,
        quantity,
        unitPrice: selectedDoc.unitPrice,
        claimantType,
        representativeName,
        authorizationConsent,
        paymentMethod,
      });
      setCheckoutOpen(false);
      setRepresentativeName('');
      setAuthorizationConsent(false);
      setRepTouched(false);
      setClaimantType('SELF');
      setQuantity(1);
      setActiveTab('wallet');
      setWalletFilter('ALL');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setIsProcessingPay(false);
    }
  };

  const handleCopy = async (ticket) => {
    const text = `Ticket: ${ticket.id} | PIN: ${ticket.pin} | Document: ${ticket.documentType}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback
    }
    setCopiedId(ticket.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <>
      <SidebarLayout
        sidebarHeader={
          <div className="border-b border-slate-100 pb-4">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
              <WifiOff className="h-3 w-3" />
              Offline Wallet Ready
            </span>
            <h1 className="mt-2 truncate text-sm font-extrabold text-slate-900">
              {user?.name || 'Juan Dela Cruz'}
            </h1>
            <p className="font-mono-code truncate text-[11px] text-slate-500">
              {user?.studentId}
            </p>
            <p className="truncate text-[11px] text-slate-400">{user?.program}</p>
          </div>
        }
        sidebarNav={
          <nav className="flex flex-col gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-xs font-bold cursor-pointer transition ${
                activeTab === 'wallet'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Wallet className="h-4 w-4" />
                My Ticket Wallet
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono-code text-[10px] font-extrabold ${
                  activeTab === 'wallet'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {ticketStats.active}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('request')}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-bold cursor-pointer transition ${
                activeTab === 'request'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              New Request
            </button>
          </nav>
        }
        sidebarFooter={
          <div className="space-y-2">
            <SoftButton onClick={refreshData} className="w-full py-2 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Refresh
            </SoftButton>
            <SoftButton variant="danger" onClick={handleLogout} className="w-full py-2 text-xs">
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </SoftButton>
          </div>
        }
        mobileHeader={
          <div className="flex items-center justify-between gap-3 p-3.5">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <WifiOff className="h-3 w-3" />
                Offline Wallet Ready
              </span>
              <h1 className="mt-0.5 truncate text-sm font-extrabold text-slate-900">
                {user?.name || 'Juan Dela Cruz'}
              </h1>
              <p className="font-mono-code truncate text-[11px] text-slate-500">
                {user?.studentId} · {user?.program}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={refreshData}
                title="Refresh tickets"
                className="soft-btn flex h-9 w-9 items-center justify-center rounded-lg text-slate-500"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="soft-btn flex h-9 w-9 items-center justify-center rounded-lg text-rose-500"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        }
        mobileFooter={
          <nav className="no-print fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] backdrop-blur-sm">
            <div className="mx-auto flex max-w-md items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-extrabold cursor-pointer transition ${
                  activeTab === 'wallet'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Wallet className="h-4 w-4" />
                <span>My Wallet</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono-code text-[10px] ${
                    activeTab === 'wallet'
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {ticketStats.active}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('request')}
                className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-extrabold cursor-pointer transition ${
                  activeTab === 'request'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <PlusCircle className="h-4 w-4" />
                <span>New Request</span>
              </button>
            </div>
          </nav>
        }
      >
        <FailoverBanner health={health} />

        {/* Tab 1: Offline Ticket Wallet */}
        {activeTab === 'wallet' && (
          <section className="space-y-6">
            {/* Top Desktop Grid: Solid Featured Ticket Card + Stats Row */}
            <div className="grid gap-4 lg:grid-cols-12">
              {featuredTicket && (
                <div className="rounded-xl border border-slate-900 bg-slate-900 p-5 text-white lg:col-span-7">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                      {featuredTicket.status === TICKET_STATUS.ACTIVE
                        ? 'Current Active Ticket'
                        : 'Most Recent Ticket'}
                    </span>
                    <p className="font-mono-code mt-2 text-xs font-bold text-indigo-300">
                      {featuredTicket.id}
                    </p>
                    <h2 className="mt-0.5 truncate text-sm font-extrabold text-white">
                      {featuredTicket.documentType}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedTicket(featuredTicket)}
                    title="Expand QR full screen"
                    className="shrink-0 rounded-lg bg-white p-1.5 cursor-pointer transition hover:opacity-90"
                  >
                    <QRCodeSVG
                      value={buildQrTicketUrl(featuredTicket)}
                      size={68}
                      level="M"
                    />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-white/15 pt-3.5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      6-Digit Kiosk PIN
                    </p>
                    <p className="font-mono-code mt-0.5 text-xl font-extrabold tracking-widest text-white sm:text-2xl">
                      {featuredTicket.pin}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setExpandedTicket(featuredTicket)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-slate-900 cursor-pointer hover:bg-slate-100"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      Expand
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadQrPng(featuredTicket)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer hover:bg-white/20"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PNG
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Stats Card Row */}
            <div
              className={`grid grid-cols-3 gap-3 ${
                featuredTicket ? 'lg:col-span-5' : 'lg:col-span-12'
              }`}
            >
              <div className="soft-card-sm flex flex-col justify-center p-4 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Active
                </p>
                <p className="font-mono-code mt-1.5 text-2xl font-extrabold text-emerald-700">
                  {ticketStats.active}
                </p>
              </div>
              <div className="soft-card-sm flex flex-col justify-center p-4 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Claimed
                </p>
                <p className="font-mono-code mt-1.5 text-2xl font-extrabold text-slate-900">
                  {ticketStats.claimed}
                </p>
              </div>
              <div className="soft-card-sm flex flex-col justify-center p-4 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Locked / Exp
                </p>
                <p className="font-mono-code mt-1.5 text-2xl font-extrabold text-rose-600">
                  {ticketStats.attention}
                </p>
              </div>
            </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <h2 className="text-sm font-extrabold tracking-wide uppercase text-slate-600">
                All Tickets ({studentTickets.length})
              </h2>
              <div className="soft-inset flex gap-1 rounded-xl p-1">
                {['ALL', 'ACTIVE'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setWalletFilter(f)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer transition ${
                      walletFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {studentTickets.length === 0 ? (
              <SoftCard className="p-8 text-center">
                <p className="text-sm font-bold text-slate-700">No QR Claim Tickets yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;New Request&rdquo; to request an official registrar document.
                </p>
                <SoftButton
                  variant="primary"
                  onClick={() => setActiveTab('request')}
                  className="mt-4 px-5 py-2.5 text-xs"
                >
                  <PlusCircle className="h-4 w-4" />
                  Create Document Request
                </SoftButton>
              </SoftCard>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {studentTickets.map((ticket) => (
                  <SoftCard key={ticket.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono-code text-xs font-bold text-indigo-600">
                      {ticket.id}
                    </p>
                    <h3 className="mt-0.5 text-sm font-extrabold text-slate-800">
                      {ticket.documentType}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Qty: {ticket.quantity} · Paid ₱{ticket.totalAmount} ({ticket.paymentMethod})
                    </p>
                  </div>
                  <TicketStatusBadge status={ticket.status} />
                </div>

                {/* Claimant Chip */}
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="soft-pill inline-flex items-center gap-1 bg-white/60 px-2.5 py-1 font-semibold text-slate-700">
                    {ticket.claimantType === 'REPRESENTATIVE' ? (
                      <>
                        <Users className="h-3.5 w-3.5 text-amber-600" />
                        Rep: {ticket.representativeName}
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
                        Self-Claim
                      </>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                    <CalendarClock className="h-3.5 w-3.5" />
                    Exp: {new Date(ticket.expiresAt).toLocaleDateString()}
                  </span>
                </div>

                {/* QR + 6-Digit PIN Display */}
                <SoftInset className="mt-4 flex flex-col items-center gap-3 p-4 text-center sm:flex-row sm:items-center sm:gap-4 sm:text-left">
                  <button
                    type="button"
                    onClick={() => setExpandedTicket(ticket)}
                    title="Click to expand QR full screen"
                    className={`group relative shrink-0 rounded-xl border border-slate-200 bg-white p-2 cursor-pointer transition hover:border-slate-400 ${
                      ticket.status !== TICKET_STATUS.ACTIVE ? 'opacity-40 grayscale' : ''
                    }`}
                  >
                    <QRCodeSVG
                      id={`qr-svg-${ticket.id}`}
                      value={buildQrTicketUrl(ticket)}
                      size={88}
                      level="M"
                    />
                    <span className="absolute right-1 bottom-1 rounded bg-slate-900/80 p-1 text-white opacity-85 group-hover:opacity-100">
                      <Maximize2 className="h-3 w-3" />
                    </span>
                  </button>
                  <div className="min-w-0 w-full flex-1">
                    <p className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
                      6-Digit Kiosk PIN
                    </p>
                    <p className="font-mono-code mt-0.5 text-xl font-extrabold tracking-widest text-slate-800 sm:text-2xl">
                      {ticket.pin}
                    </p>
                    <p className="mt-1 flex items-center justify-center gap-1 truncate font-mono-code text-[10px] text-slate-400 sm:justify-start">
                      <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                      SHA-256: {ticket.sha256Hash.slice(0, 18)}…
                    </p>
                  </div>
                </SoftInset>

                {ticket.status === TICKET_STATUS.LOCKED && (
                  <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    Locked after 3 wrong PINs. Present valid ID at Station 2 (Registrar Counter) to unlock.
                  </p>
                )}

                <div className="mt-3 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="contents sm:flex sm:items-center sm:gap-2">
                    <SoftButton
                      onClick={() => setExpandedTicket(ticket)}
                      className="min-h-[38px] px-2.5 py-2 text-xs sm:px-3"
                    >
                      <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Expand</span>
                    </SoftButton>
                    <SoftButton
                      onClick={() => handleDownloadQrPng(ticket)}
                      className="min-h-[38px] px-2.5 py-2 text-xs sm:px-3"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" />
                      <span>PNG</span>
                    </SoftButton>
                  </div>
                  <SoftButton
                    onClick={() => handleCopy(ticket)}
                    className="min-h-[38px] px-2.5 py-2 text-xs sm:px-3"
                  >
                    {copiedId === ticket.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                        <span>Copy</span>
                      </>
                    )}
                  </SoftButton>
                </div>
              </SoftCard>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tab 2: New Document Request Form */}
        {activeTab === 'request' && (
          <SoftCard className="p-6">
            <div className="mb-5 flex items-center gap-2 border-b border-slate-100 pb-4">
              <FileText className="h-5 w-5 text-slate-800" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Request Registrar Document
                </h2>
                <p className="text-xs text-slate-500">
                  Pay online to get an instant single-use QR + 6-digit PIN
                </p>
              </div>
            </div>

            <form onSubmit={handleOpenCheckout} className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Document Type
                </label>
                <div className="space-y-2.5">
                  {DOCUMENT_CATALOG.map((doc) => {
                    const selected = doc.id === selectedDocId;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDocId(doc.id)}
                        className={`flex w-full items-center justify-between rounded-xl p-4 text-left transition cursor-pointer ${
                          selected
                            ? 'soft-inset ring-2 ring-slate-900/20'
                            : 'soft-btn'
                        }`}
                      >
                        <div>
                          <p className="text-xs font-extrabold text-slate-800">
                            {doc.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {doc.processingNote}
                          </p>
                        </div>
                        <span className="font-mono-code ml-3 shrink-0 text-sm font-extrabold text-slate-900">
                          ₱{doc.unitPrice}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-4 lg:col-span-5">
              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Quantity
                </label>
                <SoftInset className="flex items-center justify-between p-2.5">
                  <SoftButton
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                    className="h-9 w-9 p-0 text-base font-extrabold"
                  >
                    −
                  </SoftButton>
                  <div className="text-center">
                    <span className="font-mono-code text-base font-extrabold text-slate-800">
                      {quantity} {quantity === 1 ? 'Copy' : 'Copies'}
                    </span>
                    <p className="text-[10px] text-slate-400">Max 5 copies per request</p>
                  </div>
                  <SoftButton
                    onClick={() => setQuantity((q) => Math.min(5, q + 1))}
                    disabled={quantity >= 5}
                    className="h-9 w-9 p-0 text-base font-extrabold"
                  >
                    +
                  </SoftButton>
                </SoftInset>
              </div>

              {hasDuplicateActiveDoc && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    You already have an <strong>ACTIVE</strong> ticket for{' '}
                    <strong>{selectedDoc.shortName}</strong>. You can still submit if you
                    need extra copies.
                  </span>
                </div>
              )}

              <div>
                <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                  3. Claimant Option (Kiosk-Driven)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setClaimantType('SELF')}
                    className={`flex items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold cursor-pointer ${
                      claimantType === 'SELF'
                        ? 'soft-inset text-indigo-700 ring-2 ring-indigo-500/40'
                        : 'soft-btn text-slate-600'
                    }`}
                  >
                    <UserCheck className="h-4 w-4" />
                    Self-Claim
                  </button>
                  <button
                    type="button"
                    onClick={() => setClaimantType('REPRESENTATIVE')}
                    className={`flex items-center justify-center gap-2 rounded-2xl py-3 text-xs font-bold cursor-pointer ${
                      claimantType === 'REPRESENTATIVE'
                        ? 'soft-inset text-amber-700 ring-2 ring-amber-500/40'
                        : 'soft-btn text-slate-600'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    Representative
                  </button>
                </div>
              </div>

              {claimantType === 'REPRESENTATIVE' && (
                <SoftInset className="space-y-3 p-4">
                  <div>
                    <label
                      htmlFor="rep-name"
                      className="mb-1 block text-xs font-bold text-slate-600"
                    >
                      Representative’s Full Name
                    </label>
                    <input
                      id="rep-name"
                      type="text"
                      value={representativeName}
                      onBlur={() => setRepTouched(true)}
                      onChange={(e) => setRepresentativeName(e.target.value)}
                      placeholder="e.g., Maria Dela Cruz"
                      className={`soft-input w-full px-3.5 py-2.5 text-sm text-slate-800 ${
                        repTouched && repNameInvalid ? 'border-rose-400' : ''
                      }`}
                    />
                    {repTouched && repNameInvalid && (
                      <p className="mt-1 text-[11px] font-semibold text-rose-600">
                        Enter a valid full name (at least 3 letters, no numbers/symbols).
                      </p>
                    )}
                  </div>
                  <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={authorizationConsent}
                      onChange={(e) => setAuthorizationConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
                    />
                    <span>
                      <strong>Digital Authorization Consent:</strong> I authorize the named
                      representative to claim and print my document using this QR Claim Ticket
                      and 6-digit PIN.
                    </span>
                  </label>
                </SoftInset>
              )}

              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {formError}
                </div>
              )}

              <SoftInset className="flex items-center justify-between p-4">
                <span className="text-xs font-bold text-slate-500">Total Fee</span>
                <span className="font-mono-code text-xl font-extrabold text-indigo-700">
                  ₱{totalAmount}
                </span>
              </SoftInset>

              <SoftButton
                type="submit"
                variant="primary"
                disabled={!isRequestValid}
                className="w-full py-3.5"
              >
                <CreditCard className="h-4 w-4" />
                Proceed to Instant Checkout
              </SoftButton>
              </div>
            </form>
          </SoftCard>
        )}
      </SidebarLayout>

      {/* Full-Screen QR Expand Overlay (High-Contrast for Kiosk Camera) */}
      {expandedTicket && (
        <div className="no-print fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-white px-5 py-8">
          <button
            type="button"
            onClick={() => setExpandedTicket(null)}
            className="soft-btn fixed top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full text-slate-700"
            aria-label="Close full screen QR"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="my-auto flex w-full max-w-sm flex-col items-center text-center">
            <TicketStatusBadge status={expandedTicket.status} />
            <p className="font-mono-code mt-3 text-sm font-extrabold text-indigo-700">
              {expandedTicket.id}
            </p>
            <h3 className="mt-1 text-base font-extrabold text-slate-900">
              {expandedTicket.documentType}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {expandedTicket.claimantType === 'REPRESENTATIVE'
                ? `Authorized Rep: ${expandedTicket.representativeName}`
                : `${expandedTicket.studentName} · ${expandedTicket.studentId}`}
            </p>

            <div className="mt-5 rounded-2xl border-2 border-slate-200 bg-white p-4">
              <QRCodeSVG
                value={buildQrTicketUrl(expandedTicket)}
                size={220}
                level="M"
                className="h-auto w-[210px] max-w-full sm:w-[250px]"
              />
            </div>

            <div className="mt-5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-[10px] font-bold tracking-wider uppercase text-slate-500">
                6-Digit Kiosk PIN
              </p>
              <p className="font-mono-code mt-0.5 text-3xl font-extrabold tracking-[0.2em] text-slate-900">
                {expandedTicket.pin}
              </p>
            </div>

            <p className="mt-3 text-[11px] text-slate-500">
              Hold this screen up to the Station 1 Express Kiosk camera
            </p>

            <div className="mt-5 flex w-full gap-2.5">
              <SoftButton
                variant="primary"
                onClick={() => handleDownloadQrPng(expandedTicket)}
                className="flex-1 py-3 text-xs"
              >
                <Download className="h-4 w-4" />
                Download PNG
              </SoftButton>
              <SoftButton
                onClick={() => setExpandedTicket(null)}
                className="px-5 py-3 text-xs"
              >
                Close
              </SoftButton>
            </div>
          </div>
        </div>
      )}

      {/* Simulated Payment Modal */}
      <SoftModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title="Simulated Instant Checkout"
        subtitle="Payment auto-accepts request and generates your QR Claim Ticket"
      >
        <div className="space-y-4">
          <SoftInset className="space-y-1 p-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Document</span>
              <span className="font-bold text-slate-800">{selectedDoc.shortName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Quantity</span>
              <span className="font-bold text-slate-800">x{quantity}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Claimant</span>
              <span className="font-bold text-slate-800">
                {claimantType === 'REPRESENTATIVE'
                  ? `Rep (${representativeName})`
                  : 'Self-Claim'}
              </span>
            </div>
            <div className="mt-2 flex justify-between border-t border-slate-300/60 pt-2 text-sm">
              <span className="font-bold text-slate-700">Amount Due</span>
              <span className="font-mono-code font-extrabold text-indigo-700">
                ₱{totalAmount}
              </span>
            </div>
          </SoftInset>

          <div className="space-y-2">
            {PAYMENT_METHODS.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => setPaymentMethod(pm.id)}
                className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left cursor-pointer ${
                  paymentMethod === pm.id
                    ? 'soft-inset ring-2 ring-indigo-500/40'
                    : 'soft-btn'
                }`}
              >
                <div>
                  <p className="text-xs font-extrabold text-slate-800">{pm.label}</p>
                  <p className="text-[11px] text-slate-500">{pm.sub}</p>
                </div>
                <span className="text-xs font-bold text-indigo-600">
                  {paymentMethod === pm.id ? 'Selected' : 'Choose'}
                </span>
              </button>
            ))}
          </div>

          <SoftButton
            variant="primary"
            onClick={handleConfirmPayment}
            disabled={isProcessingPay}
            className="w-full py-3"
          >
            {isProcessingPay ? 'Generating QR Ticket…' : `Pay ₱${totalAmount} via ${paymentMethod}`}
          </SoftButton>
        </div>
      </SoftModal>
    </>
  );
}
