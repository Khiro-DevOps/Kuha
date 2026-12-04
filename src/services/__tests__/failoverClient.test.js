import { describe, expect, it, vi } from 'vitest';
import { executeWithFailover, NODE_IDS } from '../failoverClient.js';

describe('failoverClient', () => {
  it('uses Primary Node when healthy', async () => {
    const result = await executeWithFailover({
      operationName: 'health_check',
      primaryFn: async () => 'primary-ok',
      backupFn: async () => 'backup-ok',
    });

    expect(result.data).toBe('primary-ok');
    expect(result.activeNode).toBe(NODE_IDS.PRIMARY);
    expect(result.failoverActive).toBe(false);
  });

  it('automatically fails over to Backup Node when Primary crash is simulated', async () => {
    const onFailover = vi.fn();
    const result = await executeWithFailover({
      operationName: 'claim_ticket',
      simulatePrimaryCrash: true,
      onFailover,
      primaryFn: async () => 'primary-ok',
      backupFn: async () => 'backup-ok',
    });

    expect(result.data).toBe('backup-ok');
    expect(result.activeNode).toBe(NODE_IDS.BACKUP);
    expect(result.failoverActive).toBe(true);
    expect(onFailover).toHaveBeenCalledTimes(1);
  });

  it('automatically fails over when Primary exceeds timeout', async () => {
    const result = await executeWithFailover({
      operationName: 'slow_primary',
      timeoutMs: 40,
      primaryFn: () => new Promise((resolve) => setTimeout(() => resolve('too-late'), 200)),
      backupFn: async () => 'fast-backup',
    });

    expect(result.data).toBe('fast-backup');
    expect(result.activeNode).toBe(NODE_IDS.BACKUP);
    expect(result.failoverActive).toBe(true);
  });
});
