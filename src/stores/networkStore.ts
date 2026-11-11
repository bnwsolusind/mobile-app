import { create } from 'zustand';

interface NetworkState {
  isOnline: boolean;
  wasOffline: boolean;
  lastChecked: number;
  activeApiUrl: string | null;
  apiCandidates: string[];
  onUrlResolved: ((url: string) => void) | null;
  setOnline: (online: boolean) => void;
  setApiContext: (
    activeUrl: string,
    candidates?: string[],
    onResolved?: (url: string) => void
  ) => void;
  checkConnectivity: () => Promise<boolean>;
  startMonitoring: () => () => void;
}

const pingUrl = async (
  targetUrl: string,
  method: 'HEAD' | 'GET',
  timeoutMs: number
): Promise<boolean> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      method,
      signal: controller.signal,
    });
    return Boolean(res && res.status > 0);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
};

let inFlightCheck: Promise<boolean> | null = null;

export const useNetworkStore = create<NetworkState>((set, get) => ({
  isOnline: true,
  wasOffline: false,
  lastChecked: Date.now(),
  activeApiUrl: process.env.EXPO_PUBLIC_API_URL?.trim() || null,
  apiCandidates: [],
  onUrlResolved: null,

  setOnline: (online: boolean) => {
    const current = get().isOnline;
    if (current !== online) {
      set({
        isOnline: online,
        wasOffline: current === false && online === true ? true : get().wasOffline,
        lastChecked: Date.now(),
      });
    } else {
      set({ lastChecked: Date.now() });
    }
  },

  setApiContext: (activeUrl, candidates, onResolved) => {
    const normalized = activeUrl.replace(/\/+$/, '');
    set((state) => ({
      activeApiUrl: normalized,
      apiCandidates: candidates
        ? candidates.map((u) => u.replace(/\/+$/, ''))
        : state.apiCandidates,
      onUrlResolved: onResolved ?? state.onUrlResolved,
    }));
  },

  checkConnectivity: async () => {
    if (inFlightCheck) {
      return inFlightCheck;
    }

    inFlightCheck = (async () => {
      const { activeApiUrl, apiCandidates, onUrlResolved } = get();
      const primary = activeApiUrl || process.env.EXPO_PUBLIC_API_URL?.trim() || null;

      const orderedBases = [
        ...(primary ? [primary.replace(/\/+$/, '')] : []),
        ...apiCandidates.map((u) => u.replace(/\/+$/, '')),
      ].filter((url, idx, self) => Boolean(url) && self.indexOf(url) === idx);

      if (orderedBases.length === 0) {
        const isUp = await pingUrl('https://www.google.com/generate_204', 'HEAD', 3500);
        get().setOnline(isUp);
        return isUp;
      }

      for (let i = 0; i < orderedBases.length; i++) {
        const base = orderedBases[i];
        const timeoutMs = i === 0 ? 3000 : 2000;
        const ok = await pingUrl(`${base}/mobile/config`, 'GET', timeoutMs);
        if (ok) {
          if (base !== activeApiUrl) {
            set({ activeApiUrl: base });
            onUrlResolved?.(base);
          }
          get().setOnline(true);
          return true;
        }
      }

      get().setOnline(false);
      return false;
    })();

    try {
      return await inFlightCheck;
    } finally {
      inFlightCheck = null;
    }
  },

  startMonitoring: () => {
    void get().checkConnectivity();

    let isSubscribed = true;
    const interval = setInterval(() => {
      if (isSubscribed) {
        void get().checkConnectivity();
      }
    }, 6000);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  },
}));

export default useNetworkStore;
