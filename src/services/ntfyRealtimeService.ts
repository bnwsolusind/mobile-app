import { API_BASE_URL } from './api';
import { mobileApiService } from './mobileApiService';
import { notificationService } from './notificationService';

interface NtfyConfig {
  enabled: boolean;
  base_url: string;
  topic: string;
  token?: string | null;
}

class NtfyRealtimeService {
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private config: NtfyConfig | null = null;

  private resolveWsUrl(baseUrl: string, topic: string): string {
    const apiOrigin = API_BASE_URL.replace(/\/api(\/v1)?\/?$/i, '');
    let httpUrl = baseUrl.replace(/\/+$/, '');
    if (httpUrl.includes('127.0.0.1') || httpUrl.includes('localhost')) {
      try {
        const apiHostMatch = apiOrigin.match(/^(https?:\/\/[^/:]+)/i);
        const portMatch = httpUrl.match(/:(\d+)$/);
        if (apiHostMatch) {
          httpUrl = `${apiHostMatch[1]}${portMatch ? `:${portMatch[1]}` : ''}`;
        }
      } catch {}
    }
    const wsOrigin = httpUrl.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return `${wsOrigin}/${encodeURIComponent(topic)}/ws`;
  }

  public async start(): Promise<void> {
    this.stopped = false;
    try {
      const res: any = await mobileApiService.getNtfySubscription();
      const cfg: NtfyConfig | undefined = res?.data;
      if (!cfg?.enabled || !cfg.base_url || !cfg.topic) {
        return;
      }
      this.config = cfg;
      this.connect();
    } catch {
      // Ntfy subscription optional
    }
  }

  private connect(): void {
    if (this.stopped || !this.config) return;
    this.closeSocketOnly();

    const wsUrl = this.resolveWsUrl(this.config.base_url, this.config.topic);
    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data || '{}'));
          if (data?.event !== 'message') return;
          const title = String(data.title || 'Notifikasi Baru');
          const body = String(data.message || '');
          if (!body) return;
          void notificationService.notifyNewMessage({
            title,
            body,
            type: 'chat',
          });
        } catch {}
      };

      ws.onclose = () => {
        this.ws = null;
        if (!this.stopped) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose will schedule reconnect
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.stopped) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 10000);
  }

  private closeSocketOnly(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
  }

  public stop(): void {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.closeSocketOnly();
  }
}

export const ntfyRealtimeService = new NtfyRealtimeService();

