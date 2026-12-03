import { create } from 'zustand';

interface SimulationClockState {
  enabled: boolean;
  paused: boolean;
  speed: number;
  baseSimMs: number | null;
  baseRealMs: number | null;
  pausedSimMs: number | null;
  lastIso: string | null;
  isLoading: boolean;
  hasSyncedOnce: boolean;
  syncFromHeaders: (headers: any) => void;
  syncFromPayload: (data: any) => void;
  fetchClockStatus: () => Promise<void>;
  reset: () => void;
}

let inFlightClockFetch: Promise<void> | null = null;

export const useSimulationClockStore = create<SimulationClockState>((set, get) => ({
  enabled: false,
  paused: false,
  speed: 1,
  baseSimMs: null,
  baseRealMs: null,
  pausedSimMs: null,
  lastIso: null,
  isLoading: false,
  hasSyncedOnce: false,

  syncFromHeaders: (headers) => {
    if (!headers) return;
    const raw =
      typeof headers.get === 'function'
        ? headers.get('x-simulation-clock')
        : headers['x-simulation-clock'] || headers['X-Simulation-Clock'];

    if (!raw || typeof raw !== 'string') return;

    if (raw === 'off') {
      set({
        enabled: false,
        paused: false,
        speed: 1,
        baseSimMs: null,
        baseRealMs: null,
        pausedSimMs: null,
        lastIso: null,
        isLoading: false,
        hasSyncedOnce: true,
      });
      return;
    }

    const parsedMs = Date.parse(raw);
    if (Number.isNaN(parsedMs)) return;

    const rawSpeed =
      typeof headers.get === 'function'
        ? headers.get('x-simulation-clock-speed')
        : headers['x-simulation-clock-speed'] || headers['X-Simulation-Clock-Speed'];
    const rawPaused =
      typeof headers.get === 'function'
        ? headers.get('x-simulation-clock-paused')
        : headers['x-simulation-clock-paused'] || headers['X-Simulation-Clock-Paused'];

    const speed = Math.max(0.1, Number(rawSpeed) || 1);
    const paused = rawPaused === '1' || rawPaused === 'true';

    set({
      enabled: true,
      paused,
      speed,
      baseSimMs: parsedMs,
      baseRealMs: Date.now(),
      pausedSimMs: paused ? parsedMs : null,
      lastIso: raw,
      isLoading: false,
      hasSyncedOnce: true,
    });
  },

  syncFromPayload: (data) => {
    if (!data || typeof data !== 'object') return;
    if (!data.enabled) {
      set({
        enabled: false,
        paused: false,
        speed: 1,
        baseSimMs: null,
        baseRealMs: null,
        pausedSimMs: null,
        lastIso: null,
        isLoading: false,
        hasSyncedOnce: true,
      });
      return;
    }

    const parsedMs = Date.parse(data.sim_now);
    if (Number.isNaN(parsedMs)) return;

    const speed = Math.max(0.1, Number(data.speed) || 1);
    const paused = Boolean(data.paused);

    set({
      enabled: true,
      paused,
      speed,
      baseSimMs: parsedMs,
      baseRealMs: Date.now(),
      pausedSimMs: paused ? parsedMs : null,
      lastIso: data.sim_now,
      isLoading: false,
      hasSyncedOnce: true,
    });
  },

  fetchClockStatus: async () => {
    if (inFlightClockFetch) {
      return inFlightClockFetch;
    }

    const { getActiveBaseUrl, isLocalApiUrl } = require('../services/api');
    if (!isLocalApiUrl(getActiveBaseUrl())) {
      set({ enabled: false, isLoading: false, hasSyncedOnce: true });
      return;
    }

    const { useAuthStore } = require('./authStore');
    const token = useAuthStore.getState().token;
    if (!token) {
      return;
    }

    set({ isLoading: true });
    inFlightClockFetch = (async () => {
      try {
        const { api } = require('../services/api');
        const res = await api.get('/simulation/clock', {
          timeout: 4000,
          skipGlobalErrorToast: true,
        } as any);
        if (res?.data?.data) {
          get().syncFromPayload(res.data.data);
        } else {
          set({ isLoading: false, hasSyncedOnce: true });
        }
      } catch {
        // Jangan mengarang waktu simulasi saat backend tidak tersedia
        set({ isLoading: false });
      } finally {
        inFlightClockFetch = null;
      }
    })();

    return inFlightClockFetch;
  },

  reset: () =>
    set({
      enabled: false,
      paused: false,
      speed: 1,
      baseSimMs: null,
      baseRealMs: null,
      pausedSimMs: null,
      lastIso: null,
      isLoading: false,
    }),
}));

export function getSimNow(): Date {
  const { enabled, paused, speed, baseSimMs, baseRealMs, pausedSimMs } =
    useSimulationClockStore.getState();
  if (!enabled || baseSimMs === null) {
    return new Date();
  }
  if (paused && pausedSimMs !== null) {
    return new Date(pausedSimMs);
  }
  const elapsedMs = Math.max(0, Date.now() - (baseRealMs ?? Date.now()));
  return new Date(baseSimMs + elapsedMs * speed);
}
