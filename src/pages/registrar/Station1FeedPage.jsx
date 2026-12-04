import { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { useSystem } from '../../context/SystemContext.jsx';
import { TICKET_STATUS } from '../../services/ticketMachine.js';
import { SoftCard, SoftInset, TicketStatusBadge } from '../../components/soft/SoftUI.jsx';

export default function Station1FeedPage() {
  const { tickets } = useSystem();
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const printedTickets = useMemo(() => {
    return tickets
      .filter(
        (t) =>
          t.status === TICKET_STATUS.CLAIMED ||
          t.status === TICKET_STATUS.CLAIMED_BY_REP
      )
      .filter((t) => (filter === 'ALL' ? true : t.status === filter))
      .filter((t) => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
          t.id.toLowerCase().includes(q) ||
          t.studentName.toLowerCase().includes(q) ||
          t.documentType.toLowerCase().includes(q) ||
          (t.representativeName || '').toLowerCase().includes(q)
        );
      });
  }, [tickets, filter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Station 1 · Express Appointment Kiosk
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">
            Express Kiosk Print Feed ({printedTickets.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['ALL', TICKET_STATUS.CLAIMED, TICKET_STATUS.CLAIMED_BY_REP].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                filter === f
                  ? 'bg-slate-900 text-white'
                  : 'soft-btn text-slate-600'
              }`}
            >
              {f === 'ALL' ? 'All Prints' : f === TICKET_STATUS.CLAIMED ? 'Self-Claim' : 'By Rep'}
            </button>
          ))}
        </div>
      </div>

      <SoftCard className="p-5">
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Ticket ID, student name, representative, or document…"
            className="soft-input w-full py-2.5 pr-4 pl-10 text-xs text-slate-800"
          />
        </div>

        {printedTickets.length === 0 ? (
          <SoftInset className="flex flex-col items-center py-10 text-center text-xs text-slate-500">
            <Printer className="mb-2 h-6 w-6 text-slate-400" />
            No printed documents match your filter yet.
          </SoftInset>
        ) : (
          <div className="space-y-3">
            {printedTickets.map((t) => (
              <SoftInset
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code text-xs font-extrabold text-indigo-700">
                      {t.id}
                    </span>
                    <TicketStatusBadge status={t.status} />
                  </div>
                  <p className="mt-1.5 text-sm font-extrabold text-slate-900">
                    {t.documentType} (x{t.quantity})
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t.studentName} ({t.studentId}) ·{' '}
                    {t.claimantType === 'REPRESENTATIVE'
                      ? `Claimed by Rep: ${t.representativeName}`
                      : 'Self-Claimed'}
                  </p>
                </div>
                <div className="text-right font-mono-code text-[11px] text-slate-400">
                  <p>{t.claimedAt ? new Date(t.claimedAt).toLocaleString() : 'Burned'}</p>
                  <p className="mt-0.5 text-[10px]">SHA-256: {t.sha256Hash.slice(0, 14)}…</p>
                </div>
              </SoftInset>
            ))}
          </div>
        )}
      </SoftCard>
    </div>
  );
}
