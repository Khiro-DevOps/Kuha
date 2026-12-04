import { useMemo } from 'react';
import { Play, CheckCircle2, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSystem } from '../../context/SystemContext.jsx';
import { SoftButton, SoftCard, SoftInset } from '../../components/soft/SoftUI.jsx';

export default function Station2QueuePage() {
  const { user } = useAuth();
  const { walkInQueue, callNextWalkIn, completeWalkIn } = useSystem();

  const serving = useMemo(
    () => walkInQueue.find((w) => w.status === 'SERVING') || null,
    [walkInQueue]
  );
  const waiting = useMemo(
    () => walkInQueue.filter((w) => w.status === 'WAITING'),
    [walkInQueue]
  );
  const completed = useMemo(
    () => walkInQueue.filter((w) => w.status === 'COMPLETED'),
    [walkInQueue]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Station 2 · Registrar Counter
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">Walk-In Queue Management</h1>
        </div>
        <SoftButton
          variant="primary"
          onClick={() => callNextWalkIn(user?.name)}
          disabled={waiting.length === 0}
          className="px-4 py-2.5 text-xs"
        >
          <Play className="h-4 w-4" />
          Call Next Walk-In ({waiting.length} waiting)
        </SoftButton>
      </div>

      {/* Now Serving Solid Card */}
      <div className="rounded-xl border border-slate-900 bg-slate-900 p-6 text-white">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Now Serving at Station 2
        </p>
        {serving ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono-code text-4xl font-extrabold tracking-wider">
                {serving.queueNumber}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Issued: {new Date(serving.createdAt).toLocaleTimeString()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => completeWalkIn(serving.id, user?.name)}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 cursor-pointer hover:bg-slate-100"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Mark Service Completed
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-300">
            Counter idle. Click &ldquo;Call Next Walk-In&rdquo; to summon the next number.
          </p>
        )}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Waiting List */}
        <SoftCard className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <Users className="h-4 w-4 text-slate-500" />
            Waiting Queue ({waiting.length})
          </h2>
          {waiting.length === 0 ? (
            <SoftInset className="p-6 text-center text-xs text-slate-500">
              No walk-ins currently waiting.
            </SoftInset>
          ) : (
            <div className="space-y-2.5">
              {waiting.map((item, idx) => (
                <SoftInset
                  key={item.id}
                  className="flex items-center justify-between p-3.5"
                >
                  <div>
                    <p className="font-mono-code text-base font-extrabold text-slate-900">
                      {item.queueNumber}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Position #{idx + 1} · {new Date(item.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
                    WAITING
                  </span>
                </SoftInset>
              ))}
            </div>
          )}
        </SoftCard>

        {/* Completed History */}
        <SoftCard className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Completed Today ({completed.length})
          </h2>
          {completed.length === 0 ? (
            <SoftInset className="p-6 text-center text-xs text-slate-500">
              Completed walk-in numbers will appear here.
            </SoftInset>
          ) : (
            <div className="space-y-2.5">
              {completed.map((item) => (
                <SoftInset
                  key={item.id}
                  className="flex items-center justify-between p-3.5"
                >
                  <span className="font-mono-code text-sm font-bold text-slate-600">
                    {item.queueNumber}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-700">
                    COMPLETED
                  </span>
                </SoftInset>
              ))}
            </div>
          )}
        </SoftCard>
      </div>
    </div>
  );
}
