/**
 * Room lighting service (12 Dec, docs/31-room-lighting.md): an isolated,
 * server-side production enhancement. It watches committed show states
 * (never blocks or alters them), drives the two Govee zones, and always knows
 * how to put the room back.
 *
 *  - Baseline: the room as the Host set it, captured per zone (devStatus)
 *    immediately before the first effect of a show session (or on Recapture),
 *    persisted so a restart mid-show still restores correctly. A zone whose
 *    state couldn't be read is NEVER touched. Never captured mid-effect.
 *  - One owner at a time: a new effect replaces the current one unless the
 *    current one has a higher priority; every timer carries a generation, so a
 *    stale reset can't clobber a newer look. Disable / reset / mode switch
 *    cancel everything and restore.
 *  - Fire and forget: commands go out through the transport's per-device outbox;
 *    nothing here is awaited by gameplay. Missing devices = silent no-ops.
 */
import fs from 'node:fs';
import type { ShowState } from '../../src/shared/types';
import type { DeviceState, Look, Transport } from './govee';
import { ALL_ZONES, C, PRIORITY, alarmEffect, answerEffect, buzzEffect, contestantIntro, headmasterEffect, hostIntro, identifyEffect, personRGB, roundEffect, scene, triggers, type Effect, type SceneCtx, type Zone, type ZoneLook } from './cues';

export interface LightingStatus {
  /** Lighting is configured for this server (off in tests). */
  configured: boolean;
  enabled: boolean;
  /** Only the zones configured on this server. */
  zones: Partial<Record<Zone, { found: boolean; captured: boolean; ip: string | null }>>;
  /** The kitchen and table devices are swapped (Host's identify check). */
  swapped: boolean;
  capturedAt: number | null;
  active: string | null;
  note: string | null;
}

interface Saved {
  enabled: boolean;
  swapped?: boolean;
  baseline: Partial<Record<Zone, DeviceState>>;
  baselineKey: string | null;
  capturedAt: number | null;
}

export class Lighting {
  private saved: Saved;
  private active: { name: string; priority: number; gen: number } | null = null;
  private gen = 0;
  private timers: NodeJS.Timeout[] = [];
  private buzz: { cid: string; gameIndex: number } | null = null;
  private sceneKey: string | null = null;
  private believedOn: Partial<Record<Zone, boolean>> = {};
  private capturing: Promise<boolean> | null = null;
  private note: string | null = null;
  private sessionKey: string | null = null;

  constructor(
    private t: Transport | null,
    private configured: Partial<Record<Zone, string>>,
    private file: string,
    private ctx: () => SceneCtx,
    private onChange: () => void = () => {},
    private log: (m: string) => void = () => {},
    private now: () => number = Date.now,
  ) {
    let saved: Saved = { enabled: true, baseline: {}, baselineKey: null, capturedAt: null };
    try {
      saved = { ...saved, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch {
      /* first run */
    }
    this.saved = saved;
    for (const z of this.zones()) if (saved.baseline[z]) this.believedOn[z] = saved.baseline[z]!.onOff === 1;
  }

  /** The configured zones (bars, downs, kitchen, table — whichever exist). */
  private zones(): Zone[] {
    return ALL_ZONES.filter((z) => this.configured[z]);
  }

  /** Device id for a zone (kitchen/table swapped if the Host's identify check said so). */
  private id(z: Zone): string {
    const zz = this.saved.swapped && (z === 'kitchen' || z === 'table') ? (z === 'kitchen' ? 'table' : 'kitchen') : z;
    return this.configured[zz] ?? '';
  }

  private persist() {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.saved, null, 2));
    } catch (e) {
      this.log(`could not save lighting state: ${(e as Error).message}`);
    }
  }

  status(): LightingStatus {
    const devs = (this.t?.devices() ?? []).filter((d) => d.lastSeen > 0);
    const found = new Set(devs.map((d) => d.id));
    return {
      configured: !!this.t,
      enabled: this.saved.enabled,
      swapped: !!this.saved.swapped,
      zones: Object.fromEntries(this.zones().map((z) => [z, { found: found.has(this.id(z)), captured: !!this.saved.baseline[z], ip: devs.find((d) => d.id === this.id(z))?.ip ?? null }])) as LightingStatus['zones'],
      capturedAt: this.saved.capturedAt,
      active: this.active?.name ?? null,
      note:
        this.t?.ready === false
          ? 'The lighting network port is busy — lights unavailable'
          : this.t && !this.zones().some((z) => found.has(this.id(z)))
            ? 'Lights not found on the network. If the Govee test panel is running, stop it (it takes the lights’ replies), then press Recapture Default Lighting.'
            : this.note,
    };
  }

  // ---------------------------------------------------------------- baseline

  /** Reads both zones (one retry each). A zone that doesn't answer stays uncaptured (and untouched). */
  private capture(): Promise<boolean> {
    if (!this.t?.ready) return Promise.resolve(false);
    if (this.capturing) return this.capturing;
    this.capturing = (async () => {
      const read = async (z: Zone) => (await this.t!.status(this.id(z))) ?? (await this.t!.status(this.id(z), 1200));
      const zs = this.zones();
      const states = await Promise.all(zs.map(read));
      const baseline: Partial<Record<Zone, DeviceState>> = {};
      zs.forEach((z, i) => states[i] && (baseline[z] = states[i]!));
      this.capturing = null;
      const got = Object.keys(baseline) as Zone[];
      if (!got.length) {
        this.note = 'Couldn’t read the lights’ current state — automated lighting stays off until they answer (try Recapture)';
        this.log(this.note);
        this.onChange();
        return false;
      }
      this.saved.baseline = baseline;
      this.saved.baselineKey = this.sessionKey;
      this.saved.capturedAt = this.now();
      for (const z of got) this.believedOn[z] = baseline[z]!.onOff === 1;
      const missing = zs.filter((z) => !baseline[z]);
      this.note = missing.length ? `Not answering (left alone): ${missing.join(', ')}` : null;
      this.persist();
      this.log(`baseline captured: ${JSON.stringify(baseline)}`);
      this.onChange();
      return true;
    })();
    return this.capturing;
  }

  private hasBaseline() {
    return this.saved.baselineKey === this.sessionKey && this.zones().some((z) => this.saved.baseline[z]);
  }

  private baseLook(z: Zone): Look | null {
    const b = this.saved.baseline[z];
    if (!b) return null;
    return { on: b.onOff === 1, bri: b.brightness, ...(b.colorTemInKelvin > 0 ? { kelvin: b.colorTemInKelvin } : { rgb: b.color }) };
  }

  // ---------------------------------------------------------------- output

  private send(z: Zone, look: ZoneLook) {
    if (!this.t?.ready || !this.saved.baseline[z]) return; // never touch a zone we can't restore
    const l = look === 'base' ? this.baseLook(z) : { ...look, on: true };
    if (!l) return;
    this.t.apply(this.id(z), l, !!this.believedOn[z]);
    this.believedOn[z] = l.on !== false;
  }

  private restoreNow() {
    if (!this.t) return;
    for (const z of this.zones()) {
      this.t.flush(this.id(z));
      this.send(z, 'base');
    }
  }

  private cancel() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.active = null;
    this.gen++;
  }

  /**
   * A zone added after the baseline was captured (e.g. kitchen/table): read ONLY those zones — never one we may be
   * controlling right now — and merge them in. Once per session; a zone that doesn't answer stays untouched.
   */
  private missingTried = '';
  private captureMissing() {
    const missing = this.zones().filter((z) => !this.saved.baseline[z]);
    if (!missing.length || !this.t?.ready || this.missingTried === this.sessionKey) return;
    this.missingTried = this.sessionKey ?? '';
    void Promise.all(missing.map(async (z) => [z, (await this.t!.status(this.id(z), 1200)) ?? (await this.t!.status(this.id(z), 1200))] as const)).then((got) => {
      let added = false;
      for (const [z, st] of got) if (st && !this.saved.baseline[z]) ((this.saved.baseline[z] = st), (this.believedOn[z] = st.onOff === 1), (added = true));
      if (added) {
        this.persist();
        this.log(`baseline added for ${got.filter(([, st]) => st).map(([z]) => z).join(', ')}`);
        this.onChange();
      }
    });
  }

  /** Plays an effect unless a higher-priority one owns the room. Returns whether it took ownership. */
  play(e: Effect): boolean {
    if (!this.saved.enabled || !this.t?.ready) return false;
    if (this.active && this.active.priority > e.priority) return false;
    this.cancel();
    const gen = this.gen;
    this.active = { name: e.name, priority: e.priority, gen };
    this.onChange();
    const go = () => {
      if (this.gen !== gen) return;
      const now = this.now();
      const steps = [...e.steps].sort((a, b) => a.at - b.at);
      // Joining late (e.g. after a restart): apply the latest past look per zone at once, schedule the rest.
      const past: Partial<Record<Zone, ZoneLook>> = {};
      const zs = this.zones();
      for (const st of steps) {
        const due = e.startAt + st.at - now;
        if (due <= 0) {
          for (const z of zs) if (st[z]) past[z] = st[z];
          continue;
        }
        this.timers.push(
          setTimeout(() => {
            if (this.gen !== gen) return;
            for (const z of zs) if (st[z]) this.send(z, st[z]!);
          }, due),
        );
      }
      for (const z of zs) if (past[z]) this.send(z, past[z]!);
      const last = steps.length ? e.startAt + steps[steps.length - 1].at : now;
      if (e.end === 'base')
        this.timers.push(
          setTimeout(() => {
            if (this.gen !== gen) return;
            this.restoreNow();
            this.active = null;
            this.onChange();
          }, Math.max(0, last - now) + 50),
        );
    };
    if (this.hasBaseline()) {
      this.captureMissing();
      go();
    } else void this.capture().then((ok) => (ok ? go() : this.gen === gen && (this.active = null)));
    return true;
  }

  /** Ends the current effect if it is `name` (or any scene), restoring the defaults. */
  private release(match: (name: string, priority: number) => boolean) {
    if (!this.active || !match(this.active.name, this.active.priority)) return;
    this.cancel();
    this.restoreNow();
    this.onChange();
  }

  // ---------------------------------------------------------------- the show

  /**
   * Called after every committed change of the active show state. Triggers come only from authoritative
   * transitions (buzz accepted, answer judged, siren/bell presented, presentation changes).
   */
  observe(prev: ShowState | null, next: ShowState) {
    if (!this.t) return;
    const key = `${next.sessionId}`;
    if (this.sessionKey !== key) {
      // A different show session (mode switch, new session, rehearsal reset): restore, forget the old baseline.
      if (this.sessionKey !== null) this.reset();
      this.sessionKey = key;
      if (this.saved.baselineKey !== key) this.saved.baseline = {};
      this.sceneKey = scene(next, this.ctx())?.key ?? null; // never replay what's already on screen
      if (this.hasBaseline() && !this.active) this.captureMissing();
      return;
    }
    if (!prev) return;
    // Rehearsal reset (same session code) / back to the lobby: everything stops, the room goes back to normal.
    if (prev.phase !== 'lobby' && next.phase === 'lobby') {
      this.reset();
      this.sceneKey = null;
      return;
    }
    // Pre-capture as the show leaves the lobby (before the first cinematic look), so nothing waits later.
    if (prev.phase === 'lobby' && next.phase !== 'lobby' && !this.hasBaseline() && this.saved.enabled) void this.capture();
    const now = this.now();
    for (const tr of triggers(prev, next)) {
      if (tr.kind === 'round') {
        const cols = tr.winners.map((id) => personRGB(next.contestants.find((c) => c.id === id)?.colour));
        this.buzz = null;
        this.play(roundEffect(cols, tr.allZero, tr.at));
      } else if (tr.kind === 'alarm') this.play(alarmEffect(now));
      else if (tr.kind === 'headmaster') this.play(headmasterEffect(now));
      else if (tr.kind === 'buzz') {
        const c = next.contestants.find((x) => x.id === tr.cid);
        if (this.play(buzzEffect(personRGB(c?.colour), now))) this.buzz = { cid: tr.cid, gameIndex: tr.gameIndex };
      } else if (tr.kind === 'answer') {
        // Only the judgement of the contestant who holds the buzzer (no lights for rapid-fire rounds).
        if (this.buzz?.cid === tr.cid && this.active?.name === 'buzz') {
          this.buzz = null;
          this.play(answerEffect(tr.correct, now));
        }
      }
    }
    // A buzz held across a change of game / phase is released.
    if (this.buzz && (next.phase !== 'game' || next.gameIndex !== this.buzz.gameIndex)) {
      this.buzz = null;
      this.release((n) => n === 'buzz');
    }
    const sc = scene(next, this.ctx());
    const k = sc?.key ?? null;
    if (k !== this.sceneKey) {
      this.sceneKey = k;
      if (sc) this.play(sc.effect);
      else this.release((_, p) => p === PRIORITY.scene);
    }
  }

  // ---------------------------------------------------------------- host controls

  setEnabled(on: boolean) {
    if (!this.t) return 'Room lighting isn’t configured on this server';
    if (on === this.saved.enabled) return null;
    if (!on) {
      // Immediate: everything pending is cancelled and the room goes back to the defaults.
      this.cancel();
      this.buzz = null;
      this.restoreNow();
    }
    this.saved.enabled = on;
    this.persist();
    this.onChange();
    return null;
  }

  restoreDefaults() {
    if (!this.t) return 'Room lighting isn’t configured on this server';
    if (!this.zones().some((z) => this.saved.baseline[z])) return 'No default lighting has been captured yet';
    this.cancel();
    this.buzz = null;
    this.restoreNow();
    this.onChange();
    return null;
  }

  async recapture(): Promise<string | null> {
    if (!this.t?.ready) return 'The lights aren’t reachable';
    if (this.saved.enabled && this.active) return 'A lighting effect is running — wait for it to finish (or switch effects off) and try again';
    const seen = new Set(this.t.devices().filter((d) => d.lastSeen > 0).map((d) => d.id));
    if (this.zones().some((z) => !seen.has(this.id(z)))) {
      await this.t.scan();
      this.onChange();
    }
    this.saved.baselineKey = null;
    const ok = await this.capture();
    return ok ? null : 'Couldn’t read the lights — the previous defaults are kept off until they answer';
  }

  /** Rehearsal test pad: fire one effect now (same code as the show uses). */
  test(kind: string, colour: string | null): string | null {
    if (!this.t) return 'Room lighting isn’t configured on this server';
    if (!this.saved.enabled) return 'Switch Room Lighting Effects on first';
    const now = this.now();
    const col = personRGB(colour);
    const lead = 2000;
    const e: Effect | null =
      kind === 'buzz' ? buzzEffect(col, now)
      : kind === 'correct' ? answerEffect(true, now)
      : kind === 'incorrect' ? answerEffect(false, now)
      : kind === 'alarm' ? alarmEffect(now)
      : kind === 'headmaster' ? headmasterEffect(now)
      : kind === 'round' ? roundEffect([col], false, now)
      : kind === 'intro' ? { ...contestantIntro('alise', col, now + lead, true), name: 'test:intro' }
      : kind === 'hostIntro' ? { ...hostIntro(now + lead, this.ctx().whole.media?.introCues?.host, true), name: 'test:hostIntro' }
      : null;
    if (!e) return 'Unknown test';
    // Tests end on the defaults (a held cinematic look would otherwise stay).
    const t = e.end === 'hold' ? { ...e, end: 'base' as const, steps: [...e.steps, { at: Math.max(...e.steps.map((x) => x.at)) + 4000, bars: 'base' as const, downs: 'base' as const }] } : e;
    this.play({ ...t, priority: Math.max(t.priority, PRIORITY.test) });
    if (kind === 'buzz') this.buzz = null;
    return null;
  }

  /** Identify one zone: it blinks magenta/white, then returns to exactly what it was (read first if not captured). */
  async identify(z: Zone): Promise<string | null> {
    if (!this.t?.ready) return 'The lights aren’t reachable';
    if (!this.configured[z]) return 'Unknown zone';
    if (this.active && this.active.priority >= PRIORITY.scene) return 'A lighting effect is running — try again in a moment';
    if (!this.saved.baseline[z] || !this.hasBaseline()) {
      const st = await this.t.status(this.id(z), 1200);
      if (!st) return `The ${z} lights didn’t answer`;
      if (!this.hasBaseline()) {
        const ok = await this.capture();
        if (!ok) return 'Couldn’t read the lights';
      }
    }
    const was = this.saved.enabled;
    this.saved.enabled = true; // identify works even with effects switched off (it restores itself)
    this.play(identifyEffect(z, this.now()));
    this.saved.enabled = was;
    return null;
  }

  /** The kitchen and table devices are the other way round: swap them (persisted, baselines follow). */
  swapKitchenTable(): string | null {
    if (!this.configured.kitchen || !this.configured.table) return 'Kitchen and table lights aren’t both configured';
    if (this.active) return 'Wait for the current lighting effect to finish';
    this.saved.swapped = !this.saved.swapped;
    const b = this.saved.baseline;
    [b.kitchen, b.table] = [b.table, b.kitchen];
    [this.believedOn.kitchen, this.believedOn.table] = [this.believedOn.table, this.believedOn.kitchen];
    this.persist();
    this.onChange();
    return null;
  }

  /** Mode switch / new session / rehearsal reset / shutdown: cancel everything and restore the room. */
  reset() {
    this.cancel();
    this.buzz = null;
    this.restoreNow();
    this.onChange();
  }

  shutdown(): Promise<void> {
    this.reset();
    // Give the outboxes time to deliver the restore before the process exits.
    return new Promise((r) => setTimeout(r, 450));
  }
}

export { C };
