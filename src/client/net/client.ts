/**
 * Real-time connection to the show server.
 * - Auto-reconnects with backoff, and immediately when the phone wakes,
 *   the tab becomes visible or the network comes back.
 * - A watchdog forces a reconnect if the server goes quiet (dead Wi-Fi often
 *   leaves sockets half-open without a close event).
 * - Re-sends the stored device token on every connect so identity and the
 *   current state are restored without user action.
 * - Estimates the server clock offset so countdowns/reveals line up.
 */
import { setHostMonogram } from '../components/Portrait';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { ClientMessage, ServerMessage, ShowAction } from '../../shared/protocol';
import type { AnyView, Role } from '../../shared/types';

export type ConnStatus = 'connecting' | 'open' | 'reconnecting';

export interface ClientSnapshot {
  status: ConnStatus;
  role: Role | null;
  view: AnyView | null;
  error: string | null;
  rtt: number | null;
  offset: number;
}

type ActResult = { ok: true } | { ok: false; reason: string };

const storage = {
  get(key: string) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(key);
      else localStorage.setItem(key, v);
    } catch {
      /* private mode: identity survives reconnects but not reloads */
    }
  },
};

export class ShowClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<() => void>();
  private pending = new Map<string, (r: ActResult) => void>();
  private retry = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastMessageAt = 0;
  private samples: { rtt: number; offset: number }[] = [];
  private memToken: string | null = null;
  /** Separate contestant token for the rehearsal session (never mixed with the live one). */
  private memRehearsalToken: string | null = null;
  private stopped = false;
  private seq = 0;
  snap: ClientSnapshot = { status: 'connecting', role: null, view: null, error: null, rtt: null, offset: 0 };

  constructor(
    private page: string,
    private tokenKey: string,
  ) {
    this.memToken = storage.get(tokenKey);
    this.memRehearsalToken = storage.get(`${tokenKey}.rehearsal`);
  }

  get token() {
    return this.memToken;
  }

  /** Phase 3.1: the token that identifies this device in the active mode (for HTTP requests like Back Chat audio). */
  tokenFor(mode: 'live' | 'rehearsal' | undefined) {
    return mode === 'rehearsal' && this.memRehearsalToken ? this.memRehearsalToken : this.memToken;
  }

  private setToken(t: string | null, mode: 'live' | 'rehearsal' = 'live') {
    if (mode === 'rehearsal') {
      this.memRehearsalToken = t;
      storage.set(`${this.tokenKey}.rehearsal`, t);
    } else {
      this.memToken = t;
      storage.set(this.tokenKey, t);
    }
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snap;

  private update(patch: Partial<ClientSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l());
  }

  start() {
    this.stopped = false;
    this.connect();
    document.addEventListener('visibilitychange', this.onWake);
    window.addEventListener('online', this.onWake);
    window.addEventListener('pageshow', this.onWake);
    window.addEventListener('focus', this.onWake);
  }

  stop() {
    this.stopped = true;
    document.removeEventListener('visibilitychange', this.onWake);
    window.removeEventListener('online', this.onWake);
    window.removeEventListener('pageshow', this.onWake);
    window.removeEventListener('focus', this.onWake);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.ws?.close();
  }

  /** Phone unlocked / tab visible / network back: reconnect now rather than waiting for backoff. */
  private onWake = () => {
    if (document.visibilityState === 'hidden') return;
    const stale = Date.now() - this.lastMessageAt > 4000;
    if (!this.ws || this.ws.readyState > WebSocket.OPEN || (this.ws.readyState === WebSocket.OPEN && stale)) {
      this.forceReconnect();
    }
  };

  private forceReconnect() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retry = 0;
    const old = this.ws;
    this.ws = null;
    if (old) {
      old.onclose = null;
      old.close();
    }
    this.connect();
  }

  private connect() {
    if (this.stopped) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.ws = ws;
    this.update({ status: this.snap.view ? 'reconnecting' : 'connecting' });

    const reconnecting = !!this.snap.view;
    ws.onopen = () => {
      if (reconnecting) void reloadIfStale();
      this.retry = 0;
      this.lastMessageAt = Date.now();
      this.send({ t: 'hello', token: this.memToken, rehearsalToken: this.memRehearsalToken, page: this.page });
      this.ping();
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        // Watchdog: no traffic for 7s means the socket is effectively dead.
        if (Date.now() - this.lastMessageAt > 7000) {
          this.forceReconnect();
          return;
        }
        this.ping();
      }, 2000);
    };

    ws.onmessage = (ev) => {
      this.lastMessageAt = Date.now();
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      this.onMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pending.forEach((resolve) => resolve({ ok: false, reason: 'Connection lost – try again' }));
      this.pending.clear();
      this.update({ status: 'reconnecting' });
      const delay = Math.min(4000, 250 * 2 ** this.retry++);
      this.retryTimer = setTimeout(() => this.connect(), delay);
    };
  }

  private send(msg: ClientMessage): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  private ping() {
    this.send({ t: 'ping', c: Date.now(), rtt: this.snap.rtt });
  }

  private onMessage(msg: ServerMessage) {
    switch (msg.t) {
      case 'pong': {
        const now = Date.now();
        const rtt = now - msg.c;
        const offset = msg.s + rtt / 2 - now;
        this.samples = [...this.samples.slice(-9), { rtt, offset }];
        const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
        this.update({ rtt, offset: best.offset });
        return;
      }
      case 'welcome':
        // A stored token the server no longer recognises (e.g. new session): forget it.
        if (msg.clear) this.setToken(null, msg.clear);
        this.update({ role: msg.role, status: 'open' });
        return;
      case 'token':
        this.setToken(msg.token, msg.role === 'player' && msg.mode === 'rehearsal' ? 'rehearsal' : 'live');
        this.update({ role: msg.role, error: null });
        return;
      case 'state':
        setHostMonogram((msg.view as { social?: { hostInitials?: string } }).social?.hostInitials);
        this.update({ view: msg.view, role: msg.view.role, status: 'open' });
        return;
      case 'error':
        this.update({ error: msg.reason });
        return;
      case 'ack':
      case 'nack': {
        const resolve = this.pending.get(msg.id);
        if (!resolve) return;
        this.pending.delete(msg.id);
        resolve(msg.t === 'ack' ? { ok: true } : { ok: false, reason: msg.reason });
        return;
      }
    }
  }

  act(action: ShowAction): Promise<ActResult> {
    const id = `${Date.now().toString(36)}-${++this.seq}`;
    return new Promise((resolve) => {
      if (!this.send({ t: 'act', id, action })) {
        resolve({ ok: false, reason: 'Reconnecting… try again in a moment' });
        return;
      }
      this.pending.set(id, resolve);
      setTimeout(() => {
        if (this.pending.delete(id)) resolve({ ok: false, reason: 'No response from server' });
      }, 6000);
    });
  }

  game(action: { type: string; [k: string]: unknown }) {
    return this.act({ type: 'game', action });
  }

  /** TV only: report which music files decoded (host readiness check). */
  reportMedia(reports: { src: string; ok: boolean; durationSec: number | null; error: string | null }[]) {
    return this.send({ t: 'media', reports });
  }

  auth(pin: string, as: 'host' | 'tv') {
    this.update({ error: null });
    return this.send({ t: 'auth', pin, as });
  }

  /** Claim a roster identity (Phase 2 §1.1); the profile is submitted afterwards. */
  join(sessionId: string, rosterId: string) {
    this.update({ error: null });
    return this.send({ t: 'join', sessionId, rosterId });
  }

  /** Upload this contestant's (already resized) portrait over HTTP. Returns the stored path. */
  async uploadPortrait(blob: Blob, mode: 'live' | 'rehearsal', asHost = false): Promise<{ ok: true; path: string } | { ok: false; reason: string }> {
    // The Host's token is the same in both modes; a contestant has one per mode.
    const token = mode === 'rehearsal' && !asHost ? this.memRehearsalToken : this.memToken;
    try {
      const res = await fetch('/api/portrait', { method: 'POST', headers: { 'x-qb-token': token ?? '', 'content-type': 'image/jpeg' }, body: blob });
      const json = (await res.json()) as { ok: boolean; path?: string; reason?: string };
      return json.ok && json.path ? { ok: true, path: json.path } : { ok: false, reason: json.reason ?? 'Upload failed' };
    } catch {
      return { ok: false, reason: 'Upload failed — check the Wi-Fi and try again' };
    }
  }

  claim(sessionId: string, contestantId: string) {
    this.update({ error: null });
    return this.send({ t: 'claim', sessionId, contestantId });
  }

  clearError() {
    this.update({ error: null });
  }

  /** Server time estimate. */
  now() {
    return Date.now() + this.snap.offset;
  }
}

export function useShowClient(page: string, tokenKey: string) {
  const client = useMemo(() => new ShowClient(page, tokenKey), [page, tokenKey]);
  useEffect(() => {
    client.start();
    return () => client.stop();
  }, [client]);
  const snap = useSyncExternalStore(client.subscribe, client.getSnapshot);
  return { client, ...snap };
}

/** Re-renders every animation frame (or `intervalMs`) with the estimated server time. */
export function useServerNow(client: ShowClient, intervalMs = 0): number {
  const ref = useRef(client.now());
  const subscribe = useMemo(
    () => (cb: () => void) => {
      let raf = 0;
      let timer: ReturnType<typeof setInterval> | null = null;
      const step = () => {
        ref.current = client.now();
        cb();
        if (!intervalMs) raf = requestAnimationFrame(step);
      };
      if (intervalMs) timer = setInterval(step, intervalMs);
      else raf = requestAnimationFrame(step);
      return () => {
        cancelAnimationFrame(raf);
        if (timer) clearInterval(timer);
      };
    },
    [client, intervalMs],
  );
  return useSyncExternalStore(subscribe, () => ref.current);
}

/**
 * After a reconnect (e.g. the server restarted with a new build), a page still running the previous client
 * bundle reloads itself, so a TV or phone left open never misses new screens. State is server-side, so a
 * reload resumes exactly where it was. No-op in development (no hashed bundle) or if the check fails.
 */
async function reloadIfStale() {
  const mine = /\/assets\/(index-[\w-]+\.js)/.exec([...document.scripts].map((x) => x.src).join(' '))?.[1];
  if (!mine) return;
  try {
    const r = await fetch('/api/build', { cache: 'no-store' });
    const { build } = (await r.json()) as { build: string | null };
    if (build && build !== mine) location.reload();
  } catch {
    /* offline or older server: keep running */
  }
}
