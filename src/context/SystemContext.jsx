import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { isSupabaseConfigured } from '../services/supabaseClient.js';
import { supabaseRepository } from '../services/supabaseRepository.js';
import { executeWithFailover, NODE_IDS } from '../services/failoverClient.js';
import {
  createTicket,
  evaluateTicketScan,
  unlockAndResetPin,
  verifyPinAndClaim,
} from '../services/ticketMachine.js';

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
  const [state, setState] = useState(EMPTY_STATE);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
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

  const refreshData = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    try {
      const fresh = await supabaseRepository.fetchAllState();
      if (fresh) {
        setState(fresh);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return undefined;
    }

    refreshData();
    const unsubscribe = supabaseRepository.subscribeRealtime(refreshData);
    return () => {
      unsubscribe();
    };
  }, [refreshData]);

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
        setState((prev) => ({
          ...prev,
          auditLogs: [failoverAudit, ...prev.auditLogs],
        }));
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

        await supabaseRepository.insertTicket(newTicket);
        await supabaseRepository.insertAuditLog(logEntry);

        setState((prev) => ({
          ...prev,
          tickets: [newTicket, ...prev.tickets],
          auditLogs: [logEntry, ...prev.auditLogs],
        }));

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
        const current = stateRef.current;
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

        await supabaseRepository.updateTicket(outcome.ticket);
        if (logEntry) {
          await supabaseRepository.insertAuditLog(logEntry);
        }

        const nextTickets = current.tickets.map((t) =>
          t.id === target.id ? outcome.ticket : t
        );
        const nextLogs = logEntry ? [logEntry, ...current.auditLogs] : current.auditLogs;

        setState({
          ...current,
          tickets: nextTickets,
          auditLogs: nextLogs,
        });
        return outcome;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const issueWalkInNumber = useCallback(
    async (actorName = 'Express Kiosk #01') => {
      const response = await runResilientMutation('issue_walkin_number', async (nodeId) => {
        const current = stateRef.current;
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

        await supabaseRepository.insertWalkIn(item);
        await supabaseRepository.insertAuditLog(logEntry);

        setState({
          ...current,
          walkInCounter: nextNum,
          walkInQueue: [...current.walkInQueue, item],
          auditLogs: [logEntry, ...current.auditLogs],
        });
        return item;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const callNextWalkIn = useCallback(
    async (actorName = 'Registrar Staff') => {
      const response = await runResilientMutation('call_next_walkin', async (nodeId) => {
        const current = stateRef.current;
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

        if (prevServing) {
          await supabaseRepository.updateWalkInStatus(prevServing.id, 'COMPLETED');
        }
        await supabaseRepository.updateWalkInStatus(nextWaiting.id, 'SERVING', servedAt);
        await supabaseRepository.insertAuditLog(logEntry);

        const nextQueue = current.walkInQueue.map((item) => {
          if (item.status === 'SERVING') {
            return { ...item, status: 'COMPLETED' };
          }
          if (item.id === nextWaiting.id) {
            return { ...item, status: 'SERVING', servedAt };
          }
          return item;
        });

        setState({
          ...current,
          walkInQueue: nextQueue,
          auditLogs: [logEntry, ...current.auditLogs],
        });
        return nextWaiting;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const completeWalkIn = useCallback(
    async (queueId, actorName = 'Registrar Staff') => {
      const response = await runResilientMutation('complete_walkin', async (nodeId) => {
        const current = stateRef.current;
        const target = current.walkInQueue.find((w) => w.id === queueId);
        if (!target) return null;

        const logEntry = makeAuditEntry({
          eventType: 'WALKIN_COMPLETED',
          actor: actorName,
          details: `Completed Station 2 service for ${target.queueNumber}.`,
          nodeId,
        });

        await supabaseRepository.updateWalkInStatus(queueId, 'COMPLETED');
        await supabaseRepository.insertAuditLog(logEntry);

        const nextQueue = current.walkInQueue.map((item) =>
          item.id === queueId ? { ...item, status: 'COMPLETED' } : item
        );

        setState({
          ...current,
          walkInQueue: nextQueue,
          auditLogs: [logEntry, ...current.auditLogs],
        });
        return target;
      });

      return response.data;
    },
    [runResilientMutation]
  );

  const unlockLockedTicket = useCallback(
    async (ticketId, actorName = 'Registrar Staff') => {
      const response = await runResilientMutation('unlock_ticket', async (nodeId) => {
        const current = stateRef.current;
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

        await supabaseRepository.updateTicket(unlocked);
        await supabaseRepository.insertAuditLog(logEntry);

        const nextTickets = current.tickets.map((t) =>
          t.id === ticketId ? unlocked : t
        );

        setState({
          ...current,
          tickets: nextTickets,
          auditLogs: [logEntry, ...current.auditLogs],
        });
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

  const value = useMemo(
    () => ({
      tickets: state.tickets,
      walkInQueue: state.walkInQueue,
      auditLogs: state.auditLogs,
      isLoading,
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
      refreshData,
    }),
    [
      state,
      isLoading,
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
      refreshData,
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
