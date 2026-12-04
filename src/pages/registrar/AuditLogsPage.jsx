import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSystem } from '../../context/SystemContext.jsx';
import { SoftCard, SoftInset } from '../../components/soft/SoftUI.jsx';

const AUDIT_FILTERS = [
  'ALL',
  'REQUEST_CREATED',
  'DOCUMENT_PRINTED',
  'CLAIMED_BY_REP',
  'PIN_FAILED',
  'TICKET_LOCKED',
  'TICKET_UNLOCKED',
  'WALKIN_ISSUED',
  'NODE_FAILOVER',
];

export default function AuditLogsPage() {
  const { auditLogs } = useSystem();
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const filteredLogs = useMemo(() => {
    return auditLogs
      .filter((l) => (filter === 'ALL' ? true : l.eventType === filter))
      .filter((l) => {
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
          l.eventType.toLowerCase().includes(q) ||
          l.actor.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q) ||
          (l.ticketId || '').toLowerCase().includes(q)
        );
      });
  }, [auditLogs, filter, query]);

  return (
    <div className="space-y-5">
      <div>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
          Security &amp; Compliance
        </span>
        <h1 className="text-xl font-extrabold text-slate-900">
          Immutable Audit Logs ({filteredLogs.length})
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Timestamped record of every request, PIN attempt, print burn, unlock override, and node failover.
        </p>
      </div>

      <SoftCard className="p-5">
        <div className="mb-4 flex flex-col gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logs by Ticket ID, actor, or details…"
              className="soft-input w-full py-2.5 pr-4 pl-10 text-xs text-slate-800"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {AUDIT_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold cursor-pointer transition ${
                  filter === f ? 'bg-slate-900 text-white' : 'soft-btn text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredLogs.length === 0 ? (
            <SoftInset className="p-6 text-center text-xs text-slate-500">
              No audit log entries match your current filter.
            </SoftInset>
          ) : (
            filteredLogs.map((log) => (
              <SoftInset
                key={log.id}
                className="flex flex-wrap items-start justify-between gap-2 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code rounded bg-slate-200 px-2 py-0.5 text-[10px] font-extrabold text-slate-800">
                      {log.eventType}
                    </span>
                    {log.ticketId && (
                      <span className="font-mono-code text-[11px] font-bold text-indigo-700">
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
                  <p>{new Date(log.timestamp).toLocaleString()}</p>
                  <p>{log.nodeId}</p>
                </div>
              </SoftInset>
            ))
          )}
        </div>
      </SoftCard>
    </div>
  );
}
