import { useMemo, useState } from 'react';
import { LockOpen, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSystem } from '../../context/SystemContext.jsx';
import { TICKET_STATUS } from '../../services/ticketMachine.js';
import { SoftButton, SoftCard, SoftInset } from '../../components/soft/SoftUI.jsx';

export default function LockedTicketsPage() {
  const { user } = useAuth();
  const { tickets, unlockLockedTicket } = useSystem();
  const [unlockedResult, setUnlockedResult] = useState(null);

  const lockedTickets = useMemo(
    () => tickets.filter((t) => t.status === TICKET_STATUS.LOCKED),
    [tickets]
  );

  const handleUnlock = async (ticketId) => {
    const unlocked = await unlockLockedTicket(ticketId, user?.name || 'Ms. Elena Santos');
    if (unlocked) {
      setUnlockedResult(unlocked);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-600">
          Station 2 · Security Override Desk
        </span>
        <h1 className="text-xl font-extrabold text-slate-900">
          Locked Tickets ({lockedTickets.length})
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Tickets locked after 3 incorrect PIN attempts at Station 1. Verify the student&apos;s physical
          ID before unlocking and issuing a fresh 6-digit PIN.
        </p>
      </div>

      {unlockedResult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-extrabold">
                Ticket {unlockedResult.id} Unlocked &amp; Restored to ACTIVE
              </p>
              <p className="mt-0.5">
                New 6-Digit Kiosk PIN:{' '}
                <strong className="font-mono-code text-sm">{unlockedResult.pin}</strong>
              </p>
            </div>
          </div>
          <SoftButton onClick={() => setUnlockedResult(null)} className="px-3 py-1.5 text-xs">
            Dismiss
          </SoftButton>
        </div>
      )}

      <SoftCard className="p-5">
        {lockedTickets.length === 0 ? (
          <SoftInset className="flex flex-col items-center py-10 text-center text-xs text-slate-500">
            <ShieldCheck className="mb-2 h-7 w-7 text-emerald-500" />
            <p className="font-bold text-slate-700">No locked tickets pending review</p>
            <p className="mt-0.5">
              Any ticket that fails 3 PIN attempts at the Kiosk will appear here immediately.
            </p>
          </SoftInset>
        ) : (
          <div className="space-y-3">
            {lockedTickets.map((t) => (
              <SoftInset
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code text-sm font-extrabold text-rose-700">
                      {t.id}
                    </span>
                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                      {t.failedAttempts}/3 FAILED PINS
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-extrabold text-slate-900">
                    {t.studentName} ({t.studentId})
                  </p>
                  <p className="text-xs text-slate-500">
                    {t.documentType} (x{t.quantity}) ·{' '}
                    {t.claimantType === 'REPRESENTATIVE'
                      ? `Rep: ${t.representativeName}`
                      : 'Self-Claim'}
                  </p>
                </div>

                <SoftButton
                  variant="primary"
                  onClick={() => handleUnlock(t.id)}
                  className="px-4 py-2.5 text-xs"
                >
                  <LockOpen className="h-4 w-4" />
                  Verify ID &amp; Unlock / Reset PIN
                </SoftButton>
              </SoftInset>
            ))}
          </div>
        )}
      </SoftCard>
    </div>
  );
}
