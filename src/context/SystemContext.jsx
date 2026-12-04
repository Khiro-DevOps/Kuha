import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialMockState } from '../data/mockData.js';
import { MockLocalRepository } from '../services/dataRepository.js';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { supabaseRepository } from '../services/supabaseRepository.js';
import { executeWithFailover, NODE_IDS } from '../services/failoverClient.js';
import {
  createTicket,
  evaluateTicketScan,
  unlockAndResetPin,
  verifyPinAndClaim,
} from '../services/ticketMachine.js';

const localRepository = new MockLocalRepository(createInitialMockState);
const SystemContext = createContext(null);

const EMPTY_STATE = {
  tickets: [],
  walkInQueue: [],
  auditLogs: [],
  walkInCounter: 0,
};

function makeAuditEntry({ eventType, actor, ticketId = null, details, nodeId }) {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    eventType,
    actor,
    ticketId,
    details,
    nodeId,
    timestamp: new Date().toISOString(),
  };
}

export function SystemProvider({ children }) {
  const [state, setState] = useState(() =>
    isSupabaseConfigured ? EMPTY_STATE : localRepository.loadState()
  );
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const [simulatePrimaryCrash, setSimulatePrimaryCrash] = useState(false);
  const [health, setHealth] = useState({
    activeNode: NODE_IDS.PRIMARY,
    failoverActive: false,
    lastLatencyMs: 24,
    lastCheckedAt: new Date().toISOString(),
  });

  // Sync from Supabase Realtime (Phase 2) or Local BroadcastChannel (Phase 1 fallback)
  useEffect(() => {
    if (isSupabaseConfigured) {
      let active = true;
      const syncFromSupabase = async () => {
        try {
          const fresh = await supabaseRepository.fetchAllState();
          if (active && fresh) {
            setState(fresh);
          }
        } catch {
          // Keep current state if transient network error occurs
        }
      };

      syncFromSupabase();
      const unsubscribe = supabaseRepository.subscribeRealtime(syncFromSupabase);
      return () => {
        active = false;
        unsubscribe();
      };
    }

    return localRepository.subscribe((syncedState) => {
      setState(syncedState);
    });
  }, []);

  const runResilientMutation = useCallback(
    async (operationName, mutator) => {
      let failoverAudit = null;

      const result = await executeWithFailover({
        operationName,
        simulatePrimaryCrash,
        timeoutMs: 1500,
        onFailover: ({ reason, fallbackNode }) => {
          failoverAudit = makeAuditEntry({
            eventType: 'NODE_FAILOVER',
            actor: 'Resilience Layer',
            details: `Primary failed (${reason}) → rerouted to ${fallbackNode} with zero downtime.`,
            nodeId: fallbackNode,
          });
        },
        primaryFn: async () => mutator(NODE_IDS.PRIMARY),
        backupFn: async () => mutator(NODE_IDS.BACKUP),
      });

      setHealth({
        activeNode: result.activeNode,
        failoverActive: result.failoverActive,
        lastLatencyMs: result.latencyMs,
        lastCheckedAt: new Date().toISOString(),
      });

      if (failoverAudit) {
        if (isSupabaseConfigured) {
          await supabaseRepository.insertAuditLog(failoverAudit).catch(() => {});
        }
        setState((prev) => {
          const updated = {
            ...prev,
            auditLogs: [failoverAudit, ...prev.auditLogs],
          };
          if (!isSupabaseConfigured) {
            localRepository.saveState(updated);
          }
          return updated;
        });
      }

      return result;
    },
    [simulatePrimaryCrash]
  );

  const createDocumentRequest = useCallback(
    async (payload) => {
      const response = await runResilientMutation('create_document_request', async (nodeId) => {
        const newTicket = await createTicket(payload);
        const logEntry = makeAuditEntry({
          eventType: 'REQUEST_CREATED',
          actor: `${newTicket.studentName} (${newTicket.studentId})`,
          ticketId: newTicket.id,
          details:
            newTicket.claimantType === 'REPRESENTATIVE'
              ? `${newTicket.documentType} (x${newTicket.quantity}) paid via ${newTicket.paymentMethod} — Rep: ${newTicket.representativeName}.`
              : `${newTicket.documentType} (x${newTicket.quantity}) paid via ${newTicket.paymentMethod} — Self-Claim ticket issued.`,
          nodeId,
        });

        if (isSupabaseConfigured) {
          await supabaseRepository.insertTicket(newTicket);
          await supabaseRepository.insertAuditLog(logEntry);
        }

        setState((prev) => {
          const next = {
            ...prev,
            tickets: [newTicket, ...prev.tickets],
            auditLogs: [logEntry, ...prev.auditLogs],
          };
          if (!isSupabaseConfigured) {
            localRepository.saveState(next);
          }
          return next;
        });

        return newTicket;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const lookupTicketForKiosk = useCallback(
    (ticketId) => {
      const cleanId = String(ticketId || '').trim().toUpperCase();
      const ticket = state.tickets.find((t) => t.id.toUpperCase() === cleanId);
      const evaluation = evaluateTicketScan(ticket);
      return { ticket, evaluation };
    },
    [state.tickets]
  );

  const attemptKioskPinVerification = useCallback(
    async (ticketId, enteredPin, actorName = 'Express Kiosk #01') => {
      const response = await runResilientMutation('verify_kiosk_pin', async (nodeId) => {
        const current = isSupabaseConfigured ? stateRef.current : localRepository.loadState();
        const target = current.tickets.find(
          (t) => t.id.toUpperCase() === String(ticketId || '').trim().toUpperCase()
        );

        const outcome = verifyPinAndClaim(target, enteredPin);
        if (!target) return outcome;

        const logEntry = outcome.eventType
          ? makeAuditEntry({
              eventType: outcome.eventType,
              actor: actorName,
              ticketId: target.id,
              details: outcome.message,
              nodeId,
            })
          : null;

        if (isSupabaseConfigured) {
          await supabaseRepository.updateTicket(outcome.ticket);
          if (logEntry) {
            await supabaseRepository.insertAuditLog(logEntry);
          }
        }

        const nextTickets = current.tickets.map((t) =>
          t.id === target.id ? outcome.ticket : t
        );
        const nextLogs = logEntry ? [logEntry, ...current.auditLogs] : current.auditLogs;

        const nextState = {
          ...current,
          tickets: nextTickets,
          auditLogs: nextLogs,
        };
        if (!isSupabaseConfigured) {
          localRepository.saveState(nextState);
        }
        setState(nextState);
        return outcome;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const issueWalkInNumber = useCallback(
    async (actorName = 'Express Kiosk #01') => {
      const response = await runResilientMutation('issue_walkin_number', async (nodeId) => {
        const current = isSupabaseConfigured ? stateRef.current : localRepository.loadState();
        const nextNum = (current.walkInCounter || current.walkInQueue.length) + 1;
        const queueNumber = `WLK-${String(nextNum).padStart(3, '0')}`;
        const item = {
          id: `wlk-${Date.now()}`,
          queueNumber,
          status: 'WAITING',
          createdAt: new Date().toISOString(),
          servedAt: null,
        };

        const logEntry = makeAuditEntry({
          eventType: 'WALKIN_ISSUED',
          actor: actorName,
          details: `Issued Station 2 Walk-In queue slip ${queueNumber}.`,
          nodeId,
        });

        if (isSupabaseConfigured) {
          await supabaseRepository.insertWalkIn(item);
          await supabaseRepository.insertAuditLog(logEntry);
        }

        const nextState = {
          ...current,
          walkInCounter: nextNum,
          walkInQueue: [...current.walkInQueue, item],
          auditLogs: [logEntry, ...current.auditLogs],
        };
        if (!isSupabaseConfigured) {
          localRepository.saveState(nextState);
        }
        setState(nextState);
        return item;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const callNextWalkIn = useCallback(
    async (actorName = 'Ms. Elena Santos') => {
      const response = await runResilientMutation('call_next_walkin', async (nodeId) => {
        const current = isSupabaseConfigured ? stateRef.current : localRepository.loadState();
        const nextWaiting = current.walkInQueue.find((w) => w.status === 'WAITING');
        if (!nextWaiting) return null;

        const prevServing = current.walkInQueue.find((w) => w.status === 'SERVING');
        const servedAt = new Date().toISOString();

        const logEntry = makeAuditEntry({
          eventType: 'WALKIN_CALLED',
          actor: actorName,
          details: `Station 2 called ${nextWaiting.queueNumber} to Registrar Counter.`,
          nodeId,
        });

        if (isSupabaseConfigured) {
          if (prevServing) {
            await supabaseRepository.updateWalkInStatus(prevServing.id, 'COMPLETED');
          }
          await supabaseRepository.updateWalkInStatus(nextWaiting.id, 'SERVING', servedAt);
          await supabaseRepository.insertAuditLog(logEntry);
        }

        const nextQueue = current.walkInQueue.map((item) => {
          if (item.status === 'SERVING') {
            return { ...item, status: 'COMPLETED' };
          }
          if (item.id === nextWaiting.id) {
            return { ...item, status: 'SERVING', servedAt };
          }
          return item;
        });

        const nextState = {
          ...current,
          walkInQueue: nextQueue,
          auditLogs: [logEntry, ...current.auditLogs],
        };
        if (!isSupabaseConfigured) {
          localRepository.saveState(nextState);
        }
        setState(nextState);
        return nextWaiting;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const completeWalkIn = useCallback(
    async (queueId, actorName = 'Ms. Elena Santos') => {
      const response = await runResilientMutation('complete_walkin', async (nodeId) => {
        const current = isSupabaseConfigured ? stateRef.current : localRepository.loadState();
        const target = current.walkInQueue.find((w) => w.id === queueId);
        if (!target) return null;

        const logEntry = makeAuditEntry({
          eventType: 'WALKIN_COMPLETED',
          actor: actorName,
          details: `Completed Station 2 service for ${target.queueNumber}.`,
          nodeId,
        });

        if (isSupabaseConfigured) {
          await supabaseRepository.updateWalkInStatus(queueId, 'COMPLETED');
          await supabaseRepository.insertAuditLog(logEntry);
        }

        const nextQueue = current.walkInQueue.map((item) =>
          item.id === queueId ? { ...item, status: 'COMPLETED' } : item
        );

        const nextState = {
          ...current,
          walkInQueue: nextQueue,
          auditLogs: [logEntry, ...current.auditLogs],
        };
        if (!isSupabaseConfigured) {
          localRepository.saveState(nextState);
        }
        setState(nextState);
        return target;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const unlockLockedTicket = useCallback(
    async (ticketId, actorName = 'Ms. Elena Santos') => {
      const response = await runResilientMutation('unlock_ticket', async (nodeId) => {
        const current = isSupabaseConfigured ? stateRef.current : localRepository.loadState();
        const target = current.tickets.find((t) => t.id === ticketId);
        if (!target) return null;

        const unlocked = unlockAndResetPin(target);
        const logEntry = makeAuditEntry({
          eventType: 'TICKET_UNLOCKED',
          actor: actorName,
          ticketId: unlocked.id,
          details: `Physical ID verified at Station 2. Ticket unlocked & PIN reset to ${unlocked.pin}.`,
          nodeId,
        });

        if (isSupabaseConfigured) {
          await supabaseRepository.updateTicket(unlocked);
          await supabaseRepository.insertAuditLog(logEntry);
        }

        const nextTickets = current.tickets.map((t) =>
          t.id === ticketId ? unlocked : t
        );

        const nextState = {
          ...current,
          tickets: nextTickets,
          auditLogs: [logEntry, ...current.auditLogs],
        };
        if (!isSupabaseConfigured) {
          localRepository.saveState(nextState);
        }
        setState(nextState);
        return unlocked;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const togglePrimaryCrash = useCallback((nextCrashState) => {
    setSimulatePrimaryCrash(nextCrashState);
    if (!nextCrashState) {
      setHealth({
        activeNode: NODE_IDS.PRIMARY,
        failoverActive: false,
        lastLatencyMs: 21,
        lastCheckedAt: new Date().toISOString(),
      });
    } else {
      setHealth({
        activeNode: NODE_IDS.BACKUP,
        failoverActive: true,
        lastLatencyMs: 38,
        lastCheckedAt: new Date().toISOString(),
      });
    }
  }, []);

  const resetDemoData = useCallback(async () => {
    if (isSupabaseConfigured) {
      await supabaseRepository.clearOperationalTables();
      setState(EMPTY_STATE);
    } else {
      const fresh = localRepository.resetState();
      setState(fresh);
    }
    setSimulatePrimaryCrash(false);
    setHealth({
      activeNode: NODE_IDS.PRIMARY,
      failoverActive: false,
      lastLatencyMs: 19,
      lastCheckedAt: new Date().toISOString(),
    });
  }, []);

  const value = useMemo(
    () => ({
      tickets: state.tickets,
      walkInQueue: state.walkInQueue,
      auditLogs: state.auditLogs,
      health,
      simulatePrimaryCrash,
      togglePrimaryCrash,
      createDocumentRequest,
      lookupTicketForKiosk,
      attemptKioskPinVerification,
      issueWalkInNumber,
      callNextWalkIn,
      completeWalkIn,
      unlockLockedTicket,
      resetDemoData,
    }),
    [
      state,
      health,
      simulatePrimaryCrash,
      togglePrimaryCrash,
      createDocumentRequest,
      lookupTicketForKiosk,
      attemptKioskPinVerification,
      issueWalkInNumber,
      callNextWalkIn,
      completeWalkIn,
      unlockLockedTicket,
      resetDemoData,
    ]
  );

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>;
}

export function useSystem() {
  const ctx = useContext(SystemContext);
  if (!ctx) {
    throw new Error('useSystem must be used inside <SystemProvider>.');
  }
  return ctx;
}
