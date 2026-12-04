/**
 * Data Repository Layer
 *
 * Phase 1: MockLocalRepository (localStorage + BroadcastChannel cross-tab live sync)
 * Phase 2: Drop-in replacement with SupabaseRepository using `supabaseClient.js`
 */

const STORAGE_KEY = 'registrar_express_state_v1';
const CHANNEL_NAME = 'registrar_express_sync_v1';

export class MockLocalRepository {
  constructor(seedFactory) {
    this.seedFactory = seedFactory;
    this.channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(CHANNEL_NAME)
        : null;
  }

  loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch {
      // Fallback to fresh seed if storage is unavailable or corrupted
    }
    const seeded = this.seedFactory();
    this.saveState(seeded, false);
    return seeded;
  }

  saveState(nextState, broadcast = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      if (broadcast && this.channel) {
        this.channel.postMessage({ type: 'STATE_UPDATED', payload: nextState });
      }
    } catch {
      // Ignore storage quota errors in restricted environments
    }
    return nextState;
  }

  resetState() {
    const seeded = this.seedFactory();
    return this.saveState(seeded, true);
  }

  subscribe(callback) {
    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          callback(JSON.parse(event.newValue));
        } catch {
          // Ignore malformed event
        }
      }
    };

    const handleChannel = (event) => {
      if (event.data?.type === 'STATE_UPDATED' && event.data.payload) {
        callback(event.data.payload);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorage);
    }
    if (this.channel) {
      this.channel.addEventListener('message', handleChannel);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
      if (this.channel) {
        this.channel.removeEventListener('message', handleChannel);
      }
    };
  }
}
