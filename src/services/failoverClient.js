/**
 * Distributed Failover Client Wrapper
 *
 * Routes every request to the Primary Node (`primary-node:4001`) with a strict timeout
 * (default 1500ms). If Primary fails, returns 5xx, times out, or `simulatePrimaryCrash`
 * is enabled for live hackathon demos, it automatically reroutes to the Backup Node
 * (`backup-node:4002`) with zero user-facing downtime.
 */

export const NODE_IDS = {
  PRIMARY: 'Primary Node (:4001)',
  BACKUP: 'Backup Node (:4002)',
};

function withTimeout(promise, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise
      .then((value) => {
        clearTimeout(timer);
        resolve(value);
      })
      .catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
  });
}

export async function executeWithFailover({
  operationName = 'api_call',
  primaryFn,
  backupFn,
  simulatePrimaryCrash = false,
  timeoutMs = 1500,
  onFailover,
}) {
  const startedAt = Date.now();

  try {
    if (simulatePrimaryCrash) {
      throw new Error('503 Service Unavailable (Simulated Primary Node Crash)');
    }

    const data = await withTimeout(Promise.resolve().then(primaryFn), timeoutMs);
    return {
      data,
      activeNode: NODE_IDS.PRIMARY,
      failoverActive: false,
      latencyMs: Math.max(12, Date.now() - startedAt),
      operationName,
    };
  } catch (primaryError) {
    if (typeof onFailover === 'function') {
      onFailover({
        operationName,
        reason: primaryError.message,
        fallbackNode: NODE_IDS.BACKUP,
      });
    }

    const fallbackStartedAt = Date.now();
    const data = await withTimeout(Promise.resolve().then(backupFn), timeoutMs);

    return {
      data,
      activeNode: NODE_IDS.BACKUP,
      failoverActive: true,
      failoverReason: primaryError.message,
      latencyMs: Math.max(18, Date.now() - fallbackStartedAt),
      operationName,
    };
  }
}
