/**
 * Govee LAN transport (12 Dec, docs/31-room-lighting.md). Adapted from the
 * standalone diagnostic that was physically verified on the two show devices
 * (govee-lan-test/server.mjs): the official LAN protocol, no cloud, no keys,
 * no packages. Discovery: multicast `scan` to 239.255.255.250:4001, replies on
 * UDP 4002. Control: `devStatus` / `turn` / `brightness` / `colorwc` to the
 * device on UDP 4003 — fire and forget (never awaited by the show).
 *
 * Rapid consecutive datagrams to ONE controller can be ignored, so each device
 * has a tiny outbox: one packet per GAP_MS, and a newer command of the same
 * kind replaces a queued older one (the latest look always wins, no backlog).
 */
import dgram from 'node:dgram';
import os from 'node:os';

export interface RGB {
  r: number;
  g: number;
  b: number;
}
/** A whole-device state as `devStatus` reports it (and as we restore it). */
export interface DeviceState {
  onOff: 0 | 1;
  brightness: number;
  color: RGB;
  colorTemInKelvin: number;
}
/** What an effect asks of one device. Colour XOR kelvin. */
export interface Look {
  on?: boolean;
  bri?: number;
  rgb?: RGB;
  kelvin?: number;
}
export interface Device {
  id: string;
  sku: string;
  ip: string;
  lastSeen: number;
}

const SCAN_PORT = 4001;
const REPLY_PORT = 4002;
const CMD_PORT = 4003;
const MULTICAST = '239.255.255.250';
const GAP_MS = 120;

const validIp = (ip: unknown): ip is string => typeof ip === 'string' && /^(\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split('.').every((x) => Number(x) <= 255);
const packet = (cmd: string, data: unknown) => Buffer.from(JSON.stringify({ msg: { cmd, data } }));
const localAddresses = () =>
  Object.values(os.networkInterfaces())
    .flat()
    .filter((x): x is os.NetworkInterfaceInfo => !!x && x.family === 'IPv4' && !x.internal)
    .map((x) => x.address);

type Kind = 'colorwc' | 'brightness' | 'turn';
interface Outbox {
  queue: { kind: Kind; data: unknown }[];
  lastSent: number;
  timer: NodeJS.Timeout | null;
}

export interface Transport {
  readonly ready: boolean;
  devices(): Device[];
  scan(waitMs?: number): Promise<number>;
  status(id: string, timeoutMs?: number): Promise<DeviceState | null>;
  apply(id: string, look: Look, assumeOn?: boolean): void;
  /** Drop every queued (not yet sent) packet — used by disable / reset before a restore. */
  flush(id?: string): void;
  close(): void;
}

export class GoveeLan implements Transport {
  private socket: dgram.Socket | null = null;
  private known = new Map<string, Device>();
  private waiters = new Map<string, (s: DeviceState | null) => void>();
  private boxes = new Map<string, Outbox>();
  ready = false;

  /** `fallback` = configured devices (id → ip) used until (or if) discovery finds them. */
  constructor(fallback: { id: string; sku: string; ip: string }[], private log: (m: string) => void = () => {}) {
    for (const f of fallback) if (validIp(f.ip)) this.known.set(f.id, { ...f, lastSeen: 0 });
  }

  async start(): Promise<boolean> {
    const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    s.on('message', (buf, rinfo) => this.onMessage(buf, rinfo));
    s.on('error', (e) => this.log(`UDP error: ${e.message}`));
    try {
      await new Promise<void>((resolve, reject) => {
        s.once('error', reject);
        s.bind(REPLY_PORT, '0.0.0.0', () => {
          s.off('error', reject);
          resolve();
        });
      });
    } catch (e) {
      this.log(`cannot listen on UDP ${REPLY_PORT} (${(e as Error).message}) — room lighting unavailable`);
      s.close();
      return false;
    }
    this.socket = s;
    this.ready = true;
    return true;
  }

  private onMessage(buf: Buffer, rinfo: dgram.RemoteInfo) {
    let msg: { cmd?: string; data?: Record<string, unknown> } | undefined;
    try {
      msg = JSON.parse(buf.toString()).msg;
    } catch {
      return;
    }
    if (!msg?.data) return;
    if (msg.cmd === 'scan') {
      const d = msg.data;
      if (!validIp(d.ip) || typeof d.device !== 'string' || typeof d.sku !== 'string' || d.ip !== rinfo.address) return;
      this.known.set(d.device, { id: d.device, sku: d.sku, ip: d.ip, lastSeen: Date.now() });
    } else if (msg.cmd === 'devStatus') {
      const dev = [...this.known.values()].find((x) => x.ip === rinfo.address);
      if (!dev) return;
      dev.lastSeen = Date.now();
      const d = msg.data as Partial<DeviceState>;
      const st: DeviceState | null =
        (d.onOff === 0 || d.onOff === 1) && typeof d.brightness === 'number' && d.color && typeof d.color.r === 'number'
          ? { onOff: d.onOff, brightness: d.brightness, color: { r: d.color.r, g: d.color.g, b: d.color.b }, colorTemInKelvin: Number(d.colorTemInKelvin ?? 0) }
          : null;
      const w = this.waiters.get(dev.id);
      if (w) {
        this.waiters.delete(dev.id);
        w(st);
      }
    }
  }

  devices() {
    return [...this.known.values()];
  }

  async scan(waitMs = 1500): Promise<number> {
    if (!this.socket) return 0;
    const req = packet('scan', { account_topic: 'reserve' });
    await Promise.all(
      localAddresses().map(
        (ip) =>
          new Promise<void>((resolve) => {
            const out = dgram.createSocket('udp4');
            out.once('error', () => {
              out.close();
              resolve();
            });
            out.bind(0, ip, () => {
              try {
                out.setMulticastInterface(ip);
                out.setMulticastTTL(2);
              } catch {
                out.close();
                resolve();
                return;
              }
              out.send(req, SCAN_PORT, MULTICAST, () => {
                out.close();
                resolve();
              });
            });
          }),
      ),
    );
    await new Promise((r) => setTimeout(r, waitMs));
    return [...this.known.values()].filter((d) => d.lastSeen > Date.now() - waitMs - 500).length;
  }

  status(id: string, timeoutMs = 900): Promise<DeviceState | null> {
    const dev = this.known.get(id);
    if (!dev || !this.socket) return Promise.resolve(null);
    return new Promise((resolve) => {
      const t = setTimeout(() => {
        if (this.waiters.get(id) === done) this.waiters.delete(id);
        resolve(null);
      }, timeoutMs);
      const done = (s: DeviceState | null) => {
        clearTimeout(t);
        resolve(s);
      };
      this.waiters.set(id, done);
      this.socket!.send(packet('devStatus', {}), CMD_PORT, dev.ip, (e) => e && this.log(`status send failed: ${e.message}`));
    });
  }

  apply(id: string, look: Look, assumeOn = true) {
    const parts: { kind: Kind; data: unknown }[] = [];
    const colour = look.rgb ? { kind: 'colorwc' as const, data: { color: look.rgb, colorTemInKelvin: 0 } } : look.kelvin ? { kind: 'colorwc' as const, data: { color: { r: 0, g: 0, b: 0 }, colorTemInKelvin: look.kelvin } } : null;
    const bri = typeof look.bri === 'number' ? { kind: 'brightness' as const, data: { value: Math.max(1, Math.min(100, Math.round(look.bri))) } } : null;
    const turn = look.on === undefined ? null : { kind: 'turn' as const, data: { value: look.on ? 1 : 0 } };
    // Switching ON a device that was off: power first so the colour lands visibly; switching OFF: last.
    if (turn && look.on && !assumeOn) parts.push(turn);
    if (colour) parts.push(colour);
    if (bri) parts.push(bri);
    if (turn && !(look.on && !assumeOn)) parts.push(turn);
    for (const p of parts) this.enqueue(id, p);
  }

  private enqueue(id: string, p: { kind: Kind; data: unknown }) {
    const box = this.boxes.get(id) ?? { queue: [], lastSent: 0, timer: null };
    this.boxes.set(id, box);
    const i = box.queue.findIndex((q) => q.kind === p.kind);
    if (i >= 0) box.queue[i] = p; // coalesce: the newest wins, keeping its place
    else box.queue.push(p);
    this.pump(id, box);
  }

  private pump(id: string, box: Outbox) {
    if (box.timer) return;
    const wait = Math.max(0, box.lastSent + GAP_MS - Date.now());
    const go = () => {
      box.timer = null;
      const next = box.queue.shift();
      const dev = this.known.get(id);
      if (!next || !dev || !this.socket) return;
      box.lastSent = Date.now();
      this.socket.send(packet(next.kind, next.data), CMD_PORT, dev.ip, (e) => e && this.log(`send failed: ${e.message}`));
      if (box.queue.length) this.pump(id, box);
    };
    if (wait === 0) go();
    else box.timer = setTimeout(go, wait);
  }

  flush(id?: string) {
    for (const [k, box] of this.boxes) {
      if (id && k !== id) continue;
      box.queue = [];
      if (box.timer) clearTimeout(box.timer);
      box.timer = null;
    }
  }

  close() {
    this.flush();
    this.socket?.close();
    this.socket = null;
    this.ready = false;
  }
}
