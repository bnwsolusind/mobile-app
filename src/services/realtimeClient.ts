import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { api } from './api';

type RealtimeListener = (event: { module?: string; payload?: any; timestamp?: string }) => void;

const listeners = new Set<RealtimeListener>();
let echoInstance: any = null;
let activeSignature = '';

if (typeof globalThis !== 'undefined') {
  (globalThis as any).Pusher = Pusher;
}

export function subscribeRealtime(listener: RealtimeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function disconnectMobileRealtime() {
  if (echoInstance) {
    try {
      echoInstance.disconnect();
    } catch {
      // ignore disconnect errors
    }
    echoInstance = null;
    activeSignature = '';
  }
}

export async function initMobileRealtime(user: { id?: string | number; unit_id?: string | number } | null, token: string | null) {
  if (!user?.id || !token) {
    disconnectMobileRealtime();
    return null;
  }

  try {
    const { data: cfg } = await api.get('/realtime/config');
    if (!cfg?.enabled || !cfg?.key) {
      disconnectMobileRealtime();
      return null;
    }

    const baseUrl = String(api.defaults.baseURL || '').replace(/\/+$/, '');
    if (!baseUrl) return null;

    const authEndpoint = `${baseUrl}/broadcasting/auth`;
    const signature = `${user.id}:${user.unit_id || ''}:${cfg.key}:${cfg.ws_host}:${cfg.ws_port}:${token.slice(-12)}`;
    if (echoInstance && activeSignature === signature) {
      return echoInstance;
    }

    disconnectMobileRealtime();

    const forceTLS = cfg.scheme === 'https';
    let fallbackHost = 'localhost';
    try {
      fallbackHost = new URL(baseUrl).hostname || 'localhost';
    } catch {
      // ignore URL parse error
    }

    const wsHost = cfg.ws_host && cfg.ws_host !== 'localhost' ? cfg.ws_host : fallbackHost;

    echoInstance = new Echo({
      broadcaster: 'reverb',
      key: cfg.key,
      wsHost,
      wsPort: Number(cfg.ws_port || 8080),
      wssPort: Number(cfg.ws_port || 443),
      forceTLS,
      enabledTransports: forceTLS ? ['ws', 'wss'] : ['ws'],
      authEndpoint,
      auth: {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      },
    });

    const handleEvent = (event: any) => {
      listeners.forEach((fn) => {
        try {
          fn(event);
        } catch {
          // isolate listener errors
        }
      });
    };

    echoInstance.private(`user.${user.id}`).listen('.school.updated', handleEvent);
    if (user.unit_id) {
      echoInstance.private(`unit.${user.unit_id}`).listen('.school.updated', handleEvent);
    }

    activeSignature = signature;
    return echoInstance;
  } catch {
    return null;
  }
}
