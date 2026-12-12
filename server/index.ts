/**
 * Questionable Behaviour show server.
 * One authoritative process on the show laptop: serves the web app, holds
 * the game state, processes every action serially (which is what makes the
 * buzzer atomic), persists atomically, and sends each device a view filtered
 * for its role.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

import { ActionError } from '../src/engine/errors';
import { createRegistry } from '../src/engine/games/registry';
import {
  buildView,
  claimSeat,
  createShowState,
  hostAction,
  join,
  playerAction,
  tick,
  tvAction,
  type EngineEnv,
} from '../src/engine/show';
import { seedSims, simActions } from '../src/engine/sims';
import { immunityWarnings, loadProductionCopy, showMediaStatus } from './content';
import { validateMissions } from '../src/engine/missions';
import { handlePortraitUpload, resolvePortraitFile } from './portraits';
import type { ClientMessage, ServerMessage } from '../src/shared/protocol';
import type { DeviceInfo, Role, ShowMode, ShowState } from '../src/shared/types';
import { loadAllContent, loadWholeShow } from './content';
import { importPrivateGuestBank, loadPrivateGuestBank, privateGuestBankStatus } from './privateBank';
import { MEDIA_MIME, mediaStatus, recordTvReports, resolveMediaFile } from './media';
import { lanAddresses } from './network';
import { readJsonWithFallback, writeJsonAtomic } from './persist';
import { MAX_UPLOAD_BYTES, clearClips, clipPath, deleteClip, ensureSimFixtures, loadFamily, readBody, storeRecording } from './backchat';
import { ensureTls } from './tls';
import { canHear, type BcClipKind, type BcState } from '../src/engine/games/backChat/engine';
import { SHOW_CONFIG } from '../src/config/show';
import { needsSecureContext } from '../src/engine/lineup';
import { GoveeLan } from './lighting/govee';
import { Lighting } from './lighting/service';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = path.resolve(ROOT, process.env.QB_DATA_DIR ?? 'data');
const STATE_FILES: Record<ShowMode, string> = {
  live: path.join(DATA_DIR, 'show-state.json'),
  rehearsal: path.join(DATA_DIR, 'rehearsal-state.json'),
};
const MODE_FILE = path.join(DATA_DIR, 'mode.json');
const AUTH_FILE = path.join(DATA_DIR, 'auth.json');
// QB_DIST_DIR: serve a frozen copy of the client build (a manual rehearsal while test runs rebuild dist/).
const DIST_DIR = process.env.QB_DIST_DIR ? path.resolve(ROOT, process.env.QB_DIST_DIR) : path.join(ROOT, 'dist');
const MEDIA_DIR = path.join(ROOT, 'media');
const TEST_TIMINGS = process.env.QB_TEST_TIMINGS === '1';
/** Owner show media (trailers, narrations). Tests point this at their own folder so real files never slow them down. */
const SHOW_MEDIA_DIR = process.env.QB_SHOW_MEDIA_DIR ? path.resolve(ROOT, process.env.QB_SHOW_MEDIA_DIR) : path.join(MEDIA_DIR, 'show');
/** /media/show/… is served from SHOW_MEDIA_DIR; everything else from media/. */
const mediaFile = (urlPath: string) => (urlPath.startsWith('/media/show/') ? resolveMediaFile(SHOW_MEDIA_DIR, urlPath.replace(/^\/media\/show\//, '/media/')) : resolveMediaFile(MEDIA_DIR, urlPath));

// ---------- Content & engine ----------

const content = loadAllContent(ROOT, TEST_TIMINGS);
const PER_TURN = content.specialistRound.settings.questionsPerTurn;
const modules = createRegistry(content, {
  getPrivateGuestBank: () => loadPrivateGuestBank(DATA_DIR, PER_TURN),
  // Back Chat's secret family names: only from the git-ignored private file, only on the live show.
  getBackChatFamily: () => loadFamily(DATA_DIR, content.backChat),
});
if (!loadFamily(DATA_DIR, content.backChat)) console.warn('[back chat] data/private/back-chat-family.json is missing or invalid — the live show would use stand-in names');
const HTTPS_PORT = Number(process.env.QB_HTTPS_PORT ?? PORT + 443);
const HTTPS_ON = process.env.QB_HTTPS !== '0';
const MEDIA_REFS = Object.entries(modules).flatMap(([gameId, m]) => (m.media?.() ?? []).map((r) => ({ gameId, ...r })));
const WHOLE = loadWholeShow(ROOT, TEST_TIMINGS);
// Production amendment (10 Dec 2026): with Back Chat off nothing enabled needs a secure page on the phones,
// so the join QR stays on plain http (no certificates). The HTTPS server still runs for re-enabling it.
const SECURE_JOIN = needsSecureContext(WHOLE);
const COPY = loadProductionCopy(ROOT);
const IMMUNITY_WARNINGS = immunityWarnings(content, WHOLE);
// Phase 3.3: the twelve production missions must be intact before the show can allocate them.
{
  const errs = validateMissions();
  if (errs.length) throw new Error(`content/show/missions.json: ${errs.join('; ')}`);
}
for (const w of IMMUNITY_WARNINGS) console.warn(`[immunity] ${w}`);
const randomToken = () => crypto.randomBytes(24).toString('base64url');
const randomCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.randomBytes(5), (b) => alphabet[b % alphabet.length]).join('');
};
// eslint-disable-next-line prefer-const
let mode: ShowMode = 'live';
const env = (): EngineEnv => ({
  now: Date.now(),
  modules,
  token: randomToken,
  code: randomCode,
  rehearsal: mode === 'rehearsal',
  testMode: TEST_TIMINGS,
  // Phase 3.3: the surprise memory challenge fires by itself in the show; browser tests opt in (QB_MEMORY_AUTO=1).
  memoryAuto: !TEST_TIMINGS || process.env.QB_MEMORY_AUTO === '1',
  whole: WHOLE,
  copy: COPY,
  random: () => crypto.randomInt(0, 1_000_000) / 1_000_000,
  // 12 Dec: which finale narrations are on the laptop (missing ones get the short native fallback hold).
  finaleAudio: Object.fromEntries(showMediaStatus(MEDIA_DIR, WHOLE, SHOW_MEDIA_DIR).filter((m) => m.slot.startsWith('finale-')).map((m) => [m.slot, m.exists])),
});

// ---------- Persistence ----------

interface AuthStore {
  pin: string;
  tokens: Record<string, 'host' | 'tv'>;
}

const isShowState = (v: unknown): v is ShowState =>
  !!v && typeof v === 'object' && (v as ShowState).schema === 1 && Array.isArray((v as ShowState).contestants);
const isAuth = (v: unknown): v is AuthStore =>
  !!v && typeof v === 'object' && typeof (v as AuthStore).pin === 'string';

/**
 * Two fully independent show states: the live show and an isolated rehearsal
 * (own session code, contestants, tokens and scores). Exactly one is active;
 * `state` always refers to it. Rehearsal can only be entered while the live
 * show is still in its lobby.
 */
const isMode = (v: unknown): v is { mode: ShowMode } => !!v && ((v as { mode: string }).mode === 'live' || (v as { mode: string }).mode === 'rehearsal');
mode = readJsonWithFallback(MODE_FILE, isMode)?.mode ?? 'live';
const states: Record<ShowMode, ShowState> = {
  live: readJsonWithFallback(STATE_FILES.live, isShowState) ?? createShowState(env()),
  rehearsal: readJsonWithFallback(STATE_FILES.rehearsal, isShowState) ?? createShowState(env()),
};
let state: ShowState = states[mode];

// ---------- Room lighting (12 Dec, docs/31-room-lighting.md) ----------
// An isolated enhancement: it watches committed states and never blocks or changes them. Off in tests unless asked.
const LIGHTING_ON = !!WHOLE.lighting && process.env.QB_LIGHTING !== '0' && (!TEST_TIMINGS || process.env.QB_LIGHTING === '1');
let mediaCache: { at: number; map: Record<string, boolean> } = { at: 0, map: {} };
const mediaPresence = () => {
  if (Date.now() - mediaCache.at > 10_000) mediaCache = { at: Date.now(), map: Object.fromEntries(showMediaStatus(MEDIA_DIR, WHOLE, SHOW_MEDIA_DIR).map((m) => [m.slot, m.exists])) };
  return mediaCache.map;
};
const lightLog = (m: string) => console.log(`[lighting] ${m}`);
const LIGHT_ZONES = Object.entries(WHOLE.lighting ?? {}).filter(([k, v]) => ['bars', 'downs', 'kitchen', 'table'].includes(k) && v && typeof v === 'object') as [string, { device: string; sku: string; ip: string }][];
const goveeLan = LIGHTING_ON ? new GoveeLan(LIGHT_ZONES.map(([, v]) => ({ id: v.device, sku: v.sku, ip: v.ip })), lightLog) : null;
const lighting = new Lighting(
  goveeLan,
  Object.fromEntries(LIGHT_ZONES.map(([k, v]) => [k, v.device])),
  path.join(DATA_DIR, 'lighting.json'),
  () => ({ whole: WHOLE, media: mediaPresence() }),
  () => lightingChanged(),
  lightLog,
);
let lightingChanged = () => {};
if (goveeLan)
  void goveeLan.start().then(async (ok) => {
    lightingChanged();
    if (!ok) return;
    const found = await goveeLan.scan();
    lightLog(`discovery: ${found} device(s) answered`);
    lighting.observe(null, state);
    lightingChanged();
    // Re-discover only while a zone is missing (never per lighting event).
    setInterval(() => {
      const ids = goveeLan.devices().filter((d) => d.lastSeen > Date.now() - 10 * 60_000).map((d) => d.id);
      if (LIGHT_ZONES.some(([, v]) => !ids.includes(v.device))) void goveeLan.scan().then(() => lightingChanged());
    }, 90_000);
  });
const auth: AuthStore = readJsonWithFallback(AUTH_FILE, isAuth) ?? {
  pin: String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'),
  tokens: {},
};
if (process.env.HOST_PIN && process.env.HOST_PIN !== auth.pin) {
  auth.pin = process.env.HOST_PIN;
  auth.tokens = {}; // PIN changed: sign every device out
}
writeJsonAtomic(AUTH_FILE, auth);
writeJsonAtomic(STATE_FILES.live, states.live);
writeJsonAtomic(STATE_FILES.rehearsal, states.rehearsal);
writeJsonAtomic(MODE_FILE, { mode });

// ---------- Connections ----------

interface Conn {
  id: string;
  ws: WebSocket;
  role: Role;
  contestantId?: string;
  page: string;
  label: string;
  ip: string;
  /** Tokens presented in hello: live/auth token and the separate rehearsal player token. */
  tokens: { live: string; rehearsal: string };
  latencyMs: number | null;
  connectedAt: number;
  alive: boolean;
}

const conns = new Set<Conn>();
const authFailures = new Map<string, { count: number; until: number }>();

function send(c: Conn, msg: ServerMessage) {
  if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
}

function connectedContestants(): Set<string> {
  const s = new Set<string>();
  for (const c of conns) if (c.role === 'player' && c.contestantId) s.add(c.contestantId);
  // Phase 2.2: simulated rehearsal seats are always "connected".
  for (const c of state.contestants) if (c.sim) s.add(c.id);
  return s;
}

function devices(): DeviceInfo[] {
  return [...conns].map((c) => ({
    id: c.id,
    role: c.role,
    label: c.contestantId
      ? (state.contestants.find((x) => x.id === c.contestantId)?.actualName ?? c.label) // never the secret nickname
      : c.label,
    latencyMs: c.latencyMs,
    connectedAt: c.connectedAt,
  }));
}

function viewerFor(c: Conn) {
  if (c.role === 'host') return { role: 'host' as const };
  if (c.role === 'tv') return { role: 'tv' as const };
  if (c.role === 'player' && c.contestantId) return { role: 'player' as const, contestantId: c.contestantId };
  return { role: 'guest' as const };
}

function sendState(c: Conn, e = env()) {
  const extras = {
    mode,
    privateGuestBank: privateGuestBankStatus(DATA_DIR, PER_TURN),
    media: c.role === 'host' ? mediaStatus(MEDIA_DIR, MEDIA_REFS) : undefined,
    showMedia: c.role === 'host' || c.role === 'tv' ? showMediaStatus(MEDIA_DIR, WHOLE, SHOW_MEDIA_DIR) : undefined,
    immunityWarnings: c.role === 'host' ? IMMUNITY_WARNINGS : undefined,
    lighting: c.role === 'host' && LIGHTING_ON ? lighting.status() : null,
    connected: connectedContestants(),
    devices: devices(),
    lanAddresses: lanAddresses(),
    httpsPort: tlsReady && SECURE_JOIN ? HTTPS_PORT : null,
  };
  send(c, { t: 'state', view: buildView(state, viewerFor(c), e, extras) });
}

function broadcast(filter?: (c: Conn) => boolean) {
  const e = env();
  for (const c of conns) if (!filter || filter(c)) sendState(c, e);
}

/** Back Chat recordings are temporary: once Game 09 isn't running (finished, jumped away, reset, new session) they go. */
const BC_INDEX = SHOW_CONFIG.lineup.findIndex((g) => g.id === 'back-chat');
const backChatState = (s: ShowState) => (s.phase === 'game' && s.gameIndex === BC_INDEX ? (s.game as BcState | null) : null);
const bcClipsHeld: Record<ShowMode, boolean> = { live: true, rehearsal: true };
function cleanBackChatClips() {
  const g = backChatState(state);
  if (g) {
    bcClipsHeld[mode] = true;
    return;
  }
  if (!bcClipsHeld[mode]) return;
  bcClipsHeld[mode] = false;
  clearClips(DATA_DIR, mode);
}

function setState(next: ShowState, silent = false, privateTo?: string) {
  const prev = state;
  state = next;
  try {
    lighting.observe(prev, next);
  } catch (e) {
    console.error('[lighting] observe failed (show unaffected)', e);
  }
  states[mode] = next;
  cleanBackChatClips();
  writeJsonAtomic(STATE_FILES[mode], state);
  // Silent changes (e.g. typing drafts) only matter to the host's "typing…" indicator.
  // Private changes (e.g. a Blind Bet lock) reach the host and the acting contestant only.
  if (privateTo) broadcast((c) => c.role === 'host' || (c.role === 'player' && c.contestantId === privateTo));
  else broadcast(silent ? (c) => c.role === 'host' : undefined);
}

/**
 * Works out a connection's role for the active mode. Host/TV tokens work in
 * both modes; contestant tokens belong to one mode's state only. Returns the
 * mode whose stored token the client should forget (it was presented but is
 * no longer valid), or null.
 */
function resolveRole(c: Conn): ShowMode | null {
  const authRole = c.tokens.live ? auth.tokens[c.tokens.live] : undefined;
  c.contestantId = undefined;
  if (authRole) {
    c.role = authRole;
    return null;
  }
  const token = c.tokens[mode];
  const contestant = token ? state.contestants.find((x) => x.token === token) : undefined;
  if (contestant) {
    c.role = 'player';
    c.contestantId = contestant.id;
    return null;
  }
  c.role = 'guest';
  return token ? mode : null;
}

/** Switch the active state. Rehearsal can't be entered once the live show has started. */
function switchMode(next: ShowMode) {
  if (next === mode) throw new ActionError(next === 'rehearsal' ? 'Already in rehearsal mode' : 'Already on the live show');
  if (next === 'rehearsal' && states.live.phase !== 'lobby') {
    throw new ActionError('Rehearsal mode is locked once the live show has started');
  }
  states[mode] = state;
  mode = next;
  state = states[mode];
  writeJsonAtomic(MODE_FILE, { mode });
  console.log(`[mode] now ${mode.toUpperCase()}`);
  // Re-resolve every device for the new mode without forcing reconnects.
  for (const c of conns) resolveRole(c);
  lighting.observe(null, state); // a different show: cancel, restore the room
  broadcast();
}

function deviceLabel(page: string, ua: string): string {
  const device = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Macintosh/.test(ua)
          ? 'Mac'
          : 'Browser';
  return `${page} · ${device}`;
}

/** Room lighting host controls (never touch show state). */
async function handleLighting(a: { type: string; enabled?: unknown; kind?: unknown; contestantId?: unknown }): Promise<string | null> {
  if (!LIGHTING_ON) return 'Room lighting isn’t configured on this server';
  switch (a.type) {
    case 'lighting.set':
      return lighting.setEnabled(a.enabled === true);
    case 'lighting.restore':
      return lighting.restoreDefaults();
    case 'lighting.recapture':
      return lighting.recapture();
    case 'lighting.identify':
      return lighting.identify(String((a as { zone?: unknown }).zone ?? '') as 'bars');
    case 'lighting.swap':
      return lighting.swapKitchenTable();
    case 'lighting.test': {
      if (mode !== 'rehearsal' && state.phase !== 'lobby') return 'Light tests are for rehearsal (or the lobby before the show)';
      const c = state.contestants.find((x) => x.id === a.contestantId);
      return lighting.test(String(a.kind ?? ''), a.kind === 'hostIntro' ? 'host' : (c?.colour ?? 'violet'));
    }
  }
  return 'Unknown lighting action';
}

// ---------- Message handling ----------

function handle(c: Conn, msg: ClientMessage) {
  switch (msg.t) {
    case 'media':
      // The TV reports which music files its browser could decode (host readiness check).
      if (c.role !== 'tv') return;
      recordTvReports(msg.reports);
      broadcast((x) => x.role === 'host');
      return;

    case 'ping':
      if (typeof msg.rtt === 'number') c.latencyMs = Math.round(msg.rtt);
      send(c, { t: 'pong', c: msg.c, s: Date.now() });
      return;

    case 'hello': {
      c.page = String(msg.page ?? '').slice(0, 20);
      c.label = deviceLabel(c.page, c.label);
      c.tokens = { live: String(msg.token ?? ''), rehearsal: String(msg.rehearsalToken ?? '') };
      const clear = resolveRole(c);
      send(c, { t: 'welcome', role: c.role, contestantId: c.contestantId, mode, clear });
      broadcast(); // connection status changed
      return;
    }

    case 'auth': {
      const now = Date.now();
      const f = authFailures.get(c.ip);
      if (f && f.until > now) {
        send(c, { t: 'error', reason: 'Too many attempts. Wait a minute and try again.', code: 'rate-limited' });
        return;
      }
      const ok =
        typeof msg.pin === 'string' &&
        msg.pin.length === auth.pin.length &&
        crypto.timingSafeEqual(Buffer.from(msg.pin), Buffer.from(auth.pin));
      if (!ok) {
        const count = (f?.count ?? 0) + 1;
        authFailures.set(c.ip, { count, until: count >= 5 ? now + 60_000 : 0 });
        send(c, { t: 'error', reason: 'Wrong PIN', code: 'bad-pin' });
        return;
      }
      authFailures.delete(c.ip);
      const role = msg.as === 'tv' ? 'tv' : 'host';
      const token = randomToken();
      auth.tokens[token] = role;
      writeJsonAtomic(AUTH_FILE, auth);
      c.role = role;
      c.contestantId = undefined;
      c.tokens.live = token;
      send(c, { t: 'token', token, role });
      broadcast();
      return;
    }

    case 'join':
    case 'claim': {
      if (c.role !== 'guest') {
        send(c, { t: 'error', reason: 'This device is already in the show' });
        return;
      }
      try {
        const e = env();
        const result =
          msg.t === 'join'
            ? join(state, { sessionId: msg.sessionId, rosterId: String(msg.rosterId ?? '') }, e)
            : claimSeat(state, { sessionId: msg.sessionId, contestantId: msg.contestantId }, e);
        // A claimed seat invalidates any old device still connected with that identity.
        for (const other of conns) {
          if (other.contestantId === result.contestant.id) {
            other.role = 'guest';
            other.contestantId = undefined;
          }
        }
        c.role = 'player';
        c.contestantId = result.contestant.id;
        c.tokens[mode] = result.contestant.token;
        send(c, { t: 'token', token: result.contestant.token, role: 'player', contestantId: result.contestant.id, mode });
        setState(result.state);
      } catch (err) {
        send(c, { t: 'error', reason: err instanceof ActionError ? err.message : 'Could not join' });
        if (!(err instanceof ActionError)) console.error(err);
      }
      return;
    }

    case 'act': {
      const id = String(msg.id ?? '');
      try {
        let outcome;
        if (c.role === 'host' && (msg.action?.type === 'show.enterRehearsal' || msg.action?.type === 'show.exitRehearsal')) {
          switchMode(msg.action.type === 'show.enterRehearsal' ? 'rehearsal' : 'live');
          send(c, { t: 'ack', id });
          return;
        }
        if (c.role === 'host' && typeof msg.action?.type === 'string' && msg.action.type.startsWith('lighting.')) {
          void handleLighting(msg.action as { type: string; enabled?: unknown; kind?: unknown; contestantId?: unknown }).then((err) => {
            if (err) send(c, { t: 'nack', id, reason: err });
            else send(c, { t: 'ack', id });
            broadcast((x) => x.role === 'host');
          });
          return;
        }
        if (c.role === 'host' && msg.action?.type === 'admin.importGuestBank') {
          const errors = importPrivateGuestBank(DATA_DIR, String(msg.action.text ?? ''), PER_TURN);
          if (errors.length) throw new ActionError(`Not imported:\n• ${errors.slice(0, 12).join('\n• ')}${errors.length > 12 ? `\n…and ${errors.length - 12} more` : ''}`);
          console.log('[private bank] guest bank imported');
          send(c, { t: 'ack', id });
          broadcast((x) => x.role === 'host');
          return;
        }
        if (c.role === 'host' && msg.action?.type === 'game' && (msg.action.action as { type?: unknown })?.type === 'recorded') throw new ActionError('Not allowed');
        if (c.role === 'host') outcome = hostAction(state, msg.action, env());
        else if (c.role === 'tv' && (msg.action?.type === 'tv.mediaEnded' || msg.action?.type === 'tv.introCue')) outcome = tvAction(state, msg.action, env());
        else if (c.role === 'player' && c.contestantId && msg.action?.type === 'profile') {
          // A portrait must be a file this server stored for this contestant.
          const a = msg.action.action as { type: string; portrait?: unknown };
          if (a?.type === 'submit' && typeof a.portrait === 'string' && a.portrait && !resolvePortraitFile(DATA_DIR, a.portrait)) throw new ActionError('That photo did not upload — try again');
          outcome = playerAction(state, c.contestantId, msg.action.action as { type: string }, env(), 'profile');
        } else if (c.role === 'player' && c.contestantId && (msg.action?.type === 'game' || msg.action?.type === 'social' || msg.action?.type === 'ceremony')) {
          // Back Chat recordings only arrive through the audio upload (which checks and stores the file).
          if (msg.action.type === 'game' && ['recorded', 'submitImitation'].includes(String((msg.action.action as { type?: unknown })?.type))) throw new ActionError('Not allowed');
          outcome = playerAction(state, c.contestantId, msg.action.action, env(), msg.action.type);
        }
        else throw new ActionError('Not allowed');
        send(c, { t: 'ack', id });
        setState(outcome.state, outcome.silent, outcome.privateTo);
      } catch (err) {
        if (!(err instanceof ActionError)) console.error('[action] unexpected error', err);
        send(c, { t: 'nack', id, reason: err instanceof ActionError ? err.message : 'Server error' });
        // Re-sync the sender so a stale UI corrects itself.
        sendState(c);
      }
      return;
    }
  }
}

// ---------- HTTP (static app + health) ----------

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

/** Role of an HTTP request's token for the active mode (host/TV auth token, or a contestant token). */
function roleOfToken(token: string): { role: 'host' } | { role: 'tv' } | { role: 'player'; contestantId: string } | null {
  if (!token) return null;
  const authRole = auth.tokens[token];
  if (authRole === 'host' || authRole === 'tv') return { role: authRole };
  const who = state.contestants.find((x) => x.token === token);
  return who ? { role: 'player', contestantId: who.id } : null;
}

const jsonReply = (res: http.ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

/** Phase 3.1 Back Chat: a champion recording or an imitation, as 16-bit PCM WAV. */
async function backChatUpload(req: http.IncomingMessage, res: http.ServerResponse, url: URL) {
  const who = roleOfToken(String(req.headers['x-qb-token'] ?? ''));
  if (!who || who.role === 'tv') return jsonReply(res, 403, { error: 'Not allowed' });
  const kind = url.searchParams.get('kind');
  const turn = Number(url.searchParams.get('turn'));
  if ((kind !== 'champion' && kind !== 'imitation') || !Number.isInteger(turn)) return jsonReply(res, 400, { error: 'Bad request' });
  if (who.role === 'host' && kind !== 'champion') return jsonReply(res, 403, { error: 'Not allowed' });
  if (!backChatState(state)) return jsonReply(res, 409, { error: 'Back Chat isn’t running' });
  let stored: { clipId: string; durationMs: number } | null = null;
  try {
    const body = await readBody(req, MAX_UPLOAD_BYTES);
    stored = storeRecording(DATA_DIR, mode, body);
    const gameAction = { type: kind === 'champion' ? 'recorded' : 'submitImitation', turn, clipId: stored.clipId, durationMs: stored.durationMs };
    const outcome = who.role === 'host' ? hostAction(state, { type: 'game', action: gameAction }, env()) : playerAction(state, who.contestantId, gameAction, env(), 'game');
    setState(outcome.state, outcome.silent, outcome.privateTo);
    jsonReply(res, 200, { ok: true, clipId: stored.clipId, durationMs: stored.durationMs });
  } catch (err) {
    if (stored) deleteClip(DATA_DIR, mode, stored.clipId);
    const message = err instanceof ActionError || err instanceof Error ? err.message : 'Upload failed';
    if (!(err instanceof ActionError) && !(err instanceof Error)) console.error('[back chat] upload error', err);
    jsonReply(res, 422, { error: message });
  }
}

/** Phase 3.1 Back Chat: one recording, only for a device the game currently lets hear it. */
function backChatAudio(req: http.IncomingMessage, res: http.ServerResponse, url: URL) {
  const who = roleOfToken(String(req.headers['x-qb-token'] ?? url.searchParams.get('t') ?? ''));
  const clipId = String(url.searchParams.get('clip') ?? '');
  const kind = String(url.searchParams.get('kind') ?? '') as BcClipKind;
  if (!who || !['original', 'originalRev', 'imitation', 'imitationRev'].includes(kind)) return jsonReply(res, 403, { error: 'Not allowed' });
  if (!canHear(backChatState(state), who, clipId, kind)) return jsonReply(res, 403, { error: 'Not allowed' });
  const file = clipPath(DATA_DIR, MEDIA_DIR, mode, clipId, kind.endsWith('Rev'));
  if (!file) return jsonReply(res, 404, { error: 'Not found' });
  res.writeHead(200, { 'content-type': 'audio/wav', 'cache-control': 'private, no-store', 'content-length': fs.statSync(file).size });
  fs.createReadStream(file).pipe(res);
}

function app(req: http.IncomingMessage, res: http.ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/api/backchat/upload' && req.method === 'POST') {
    void backChatUpload(req, res, url);
    return;
  }
  if (url.pathname === '/api/backchat/audio') {
    backChatAudio(req, res, url);
    return;
  }
  if (url.pathname === '/ca' || url.pathname === '/ca.crt') {
    // The show laptop's own certificate authority, for trusting HTTPS on the iPhones/iPad (microphones).
    if (!tls) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('HTTPS is off');
      return;
    }
    res.writeHead(200, { 'content-type': 'application/x-x509-ca-cert', 'content-disposition': 'attachment; filename="bfqoty26-show-laptop.crt"', 'cache-control': 'no-store' });
    res.end(fs.readFileSync(tls.caPath));
    return;
  }
  if (url.pathname === '/api/build') {
    // The client bundle currently on disk: a page still running an older one reloads itself on reconnect.
    let build: string | null = null;
    try {
      build = /\/assets\/(index-[\w-]+\.js)/.exec(fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8'))?.[1] ?? null;
    } catch {
      /* no build (dev server) */
    }
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ build }));
    return;
  }
  if (url.pathname === '/api/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, serverNow: Date.now(), lan: lanAddresses(), port: PORT, httpsPort: tlsReady ? HTTPS_PORT : null, secure: !!(req.socket as { encrypted?: boolean }).encrypted }));
    return;
  }
  if (url.pathname === '/api/portrait' && req.method === 'POST') {
    // Contestant portrait upload (Phase 2 §1.1): local only, validated, never streamed anywhere else.
    const token = String(req.headers['x-qb-token'] ?? '');
    const who = roleOfToken(token);
    // Final amendment §1: the Host uploads his own photo (any time — it's his only profile input).
    if (who?.role === 'host') handlePortraitUpload(req, res, { dataDir: DATA_DIR, mode, contestantId: 'host', lobby: true });
    else handlePortraitUpload(req, res, { dataDir: DATA_DIR, mode, contestantId: who?.role === 'player' ? who.contestantId : null, lobby: state.phase === 'lobby' });
    return;
  }
  if (url.pathname.startsWith('/portraits/')) {
    const file = resolvePortraitFile(DATA_DIR, url.pathname);
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'content-length': fs.statSync(file).size });
    fs.createReadStream(file).pipe(res);
    return;
  }
  if (url.pathname.startsWith('/media/')) {
    // Local music for Games 06A/06B (placeholders committed; real recordings git-ignored).
    const file = mediaFile(url.pathname);
    if (!file) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
      return;
    }
    // Range requests: browsers (Safari especially) need them to play and seek video/audio.
    const size = fs.statSync(file).size;
    const type = MEDIA_MIME[path.extname(file).toLowerCase()];
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
    if (range && (range[1] || range[2])) {
      let start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      let end = range[1] && range[2] ? Number(range[2]) : size - 1;
      end = Math.min(end, size - 1);
      if (start > end || start >= size) {
        res.writeHead(416, { 'content-range': `bytes */${size}` });
        res.end();
        return;
      }
      start = Math.max(0, start);
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1, 'cache-control': 'no-cache' });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'content-length': size });
    fs.createReadStream(file).pipe(res);
    return;
  }
  if (!fs.existsSync(DIST_DIR)) {
    res.writeHead(503, { 'content-type': 'text/plain' });
    res.end('App not built. Run `npm run build`, or use `npm run dev` and open the Vite URL.');
    return;
  }
  const safe = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(DIST_DIR, safe);
  if (!file.startsWith(DIST_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST_DIR, 'index.html'); // SPA fallback for /tv, /host, /play, /check
  }
  const ext = path.extname(file);
  res.writeHead(200, {
    'content-type': MIME[ext] ?? 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=31536000, immutable',
  });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(app);
// Phase 3.1: the same app over HTTPS (microphones need a secure page on phones).
const tls = HTTPS_ON ? ensureTls(DATA_DIR, lanAddresses()) : null;
const secureServer = tls ? https.createServer({ key: tls.key, cert: tls.cert }, app) : null;
let tlsReady = false;
ensureSimFixtures(MEDIA_DIR);

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 128 * 1024 });
const wssSecure = secureServer ? new WebSocketServer({ server: secureServer, path: '/ws', maxPayload: 128 * 1024 }) : null;

function onConnection(ws: WebSocket, req: http.IncomingMessage) {
  const c: Conn = {
    id: crypto.randomBytes(4).toString('hex'),
    ws,
    role: 'guest',
    page: '?',
    label: String(req.headers['user-agent'] ?? ''),
    ip: req.socket.remoteAddress ?? '?',
    latencyMs: null,
    connectedAt: Date.now(),
    alive: true,
    tokens: { live: '', rehearsal: '' },
  };
  conns.add(c);
  ws.on('pong', () => (c.alive = true));
  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof (msg as { t?: unknown }).t !== 'string') return;
    handle(c, msg);
  });
  ws.on('close', () => {
    conns.delete(c);
    broadcast();
  });
}
wss.on('connection', onConnection);
wssSecure?.on('connection', onConnection);

// Heartbeat: drop connections that stopped answering (phone locked, Wi-Fi gone).
setInterval(() => {
  for (const c of conns) {
    if (!c.alive) {
      c.ws.terminate();
      continue;
    }
    c.alive = false;
    c.ws.ping();
  }
}, 5000);

// Server-side deadlines: close timed-out submissions even if no device is connected.
setInterval(() => {
  const next = tick(state, env());
  if (next) setState(next);
}, 100);

// Phase 2.2 quick rehearsal: simulated contestants fill empty seats and answer
// through the ordinary player actions (rehearsal state only — never the live show).
setInterval(() => {
  if (mode !== 'rehearsal') return;
  const e = env();
  const seeded = structuredClone(state);
  if (seedSims(seeded, e)) {
    seeded.rev += 1;
    setState(seeded);
  }
  for (const a of simActions(state, e)) {
    try {
      const out = playerAction(state, a.contestantId, a.action, env(), a.channel);
      setState(out.state, out.silent, out.privateTo);
    } catch {
      /* refused (moment passed, already answered…) — a real phone would simply see the new state */
    }
  }
}, 250);

lightingChanged = () => broadcast((c) => c.role === 'host');

// Keep the host's device list (latency) fresh.
setInterval(() => broadcast((c) => c.role === 'host'), 3000);

// ---------- Keep the Mac awake ----------

function preventSleep() {
  if (process.platform !== 'darwin' || process.env.QB_NO_CAFFEINATE === '1') return;
  // -d display, -i idle, -m disk, -s system (on AC power); -w exits when this server exits.
  const child = spawn('caffeinate', ['-dims', '-w', String(process.pid)], { stdio: 'ignore', detached: false });
  child.on('error', () => console.warn('[caffeinate] could not start – set the Mac not to sleep manually'));
  child.on('spawn', () => console.log('☕ caffeinate running: this Mac will not sleep while the server is up'));
}

server.listen(PORT, '0.0.0.0', () => {
  const lan = lanAddresses();
  const devPort = process.env.QB_DEV_PORT;
  const appPort = devPort ?? String(PORT);
  console.log('\n🎬  Questionable Behaviour server running');
  console.log(`   Session code: ${state.sessionId}   (phase: ${state.phase})${mode === 'rehearsal' ? '   ⚠ REHEARSAL MODE' : ''}`);
  console.log(`   Host PIN:     ${auth.pin}`);
  console.log(`   TV:           http://localhost:${appPort}/tv`);
  for (const ip of lan) console.log(`   Host phone:   http://${ip}:${appPort}/host`);
  for (const ip of lan) console.log(`   Network check: http://${ip}:${appPort}/check`);
  if (!lan.length) console.warn('   ⚠️  No LAN address found – connect the laptop to Wi-Fi.');
  if (TEST_TIMINGS) console.log('   ⏱  Test timings enabled');
  console.log('');
  preventSleep();
});

if (secureServer) {
  secureServer.on('error', (e) => console.warn(`[https] port ${HTTPS_PORT} unavailable (${(e as Error).message}) — microphones won't work on phones`));
  secureServer.listen(HTTPS_PORT, '0.0.0.0', () => {
    tlsReady = true;
    const lan = lanAddresses();
    if (SECURE_JOIN) {
      console.log('🔒 HTTPS (needed for Back Chat microphones on iPhones/iPad):');
      for (const ip of lan) console.log(`   Phones & iPad: https://${ip}:${HTTPS_PORT}/   (trust once: http://${ip}:${PORT}/ca)`);
    } else {
      console.log(`🔒 HTTPS available on port ${HTTPS_PORT} but not needed: Back Chat is off, so phones and the iPad join over http (no certificate).`);
    }
    console.log('');
    broadcast();
  });
}

function shutdown() {
  writeJsonAtomic(STATE_FILES[mode], state);
  // Put the room back before exiting (the restore datagrams need a moment to go out).
  void lighting.shutdown().finally(() => {
    goveeLan?.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
// Closing the terminal window (SIGHUP) must also put the room back.
process.on('SIGHUP', shutdown);
