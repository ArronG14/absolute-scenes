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
import { C, PRIORITY, alarmEffect, answerEffect, buzzEffect, contestantIntro, headmasterEffect, hostIntro, personRGB, scene, triggers, type Effect, type SceneCtx, type Zone, type ZoneLook } from './cues';

export interface LightingStatus {
  /** Lighting is configured for this server (off in tests). */
  configured: boolean;
  enabled: boolean;
  zones: Record<Zone, { found: boolean; captured: boolean }>;
  capturedAt: number | null;
  active: string | null;
  note: string | null;
}

interface Saved {
  enabled: boolean;
  baseline: Partial<Record<Zone, DeviceState>>;
  baselineKey: string | null;
  capturedAt: number | null;
}

const ZONES: Zone[] = ['bars', 'downs'];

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
    private ids: Record<Zone, string>,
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
    for (const z of ZONES) if (saved.baseline[z]) this.believedOn[z] = saved.baseline[z]!.onOff === 1;
  }

  private persist() {
    try {
      fs.writeFileSync(this.file, JSON.stringify(this.saved, null, 2));
    } catch (e) {
      this.log(`could not save lighting state: ${(e as Error).message}`);
    }
  }

  status(): LightingStatus {
    const found = new Set((this.t?.devices() ?? []).filter((d) => d.lastSeen > 0).map((d) => d.id));
    return {
      configured: !!this.t,
      enabled: this.saved.enabled,
      zones: Object.fromEntries(ZONES.map((z) => [z, { found: found.has(this.ids[z]), captured: !!this.saved.baseline[z] }])) as LightingStatus['zones'],
      capturedAt: this.saved.capturedAt,
      active: this.active?.name ?? null,
      note:
        this.t?.ready === false
          ? 'The lighting network port is busy — lights unavailable'
          : this.t && !found.has(this.ids.bars) && !found.has(this.ids.downs)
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
      const read = async (z: Zone) => (await this.t!.status(this.ids[z])) ?? (await this.t!.status(this.ids[z], 1200));
      const [bars, downs] = await Promise.all([read('bars'), read('downs')]);
      const baseline: Partial<Record<Zone, DeviceState>> = {};
      if (bars) baseline.bars = bars;
      if (downs) baseline.downs = downs;
      this.capturing = null;
      if (!bars && !downs) {
        this.note = 'Couldn’t read the lights’ current state — automated lighting stays off until they answer (try Recapture)';
        this.log(this.note);
        this.onChange();
        return false;
      }
      this.saved.baseline = baseline;
      this.saved.baselineKey = this.sessionKey;
      this.saved.capturedAt = this.now();
      for (const z of ZONES) if (baseline[z]) this.believedOn[z] = baseline[z]!.onOff === 1;
      this.note = !bars || !downs ? `Only the ${bars ? 'light bars' : 'downlights'} answered — the other zone is left alone` : null;
      this.persist();
      this.log(`baseline captured: ${JSON.stringify(baseline)}`);
      this.onChange();
      return true;
    })();
    return this.capturing;
  }

  private hasBaseline() {
    return this.saved.baselineKey === this.sessionKey && ZONES.some((z) => this.saved.baseline[z]);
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
    this.t.apply(this.ids[z], l, !!this.believedOn[z]);
    this.believedOn[z] = l.on !== false;
  }

  private restoreNow() {
    if (!this.t) return;
    for (const z of ZONES) {
      this.t.flush(this.ids[z]);
      this.send(z, 'base');
    }
  }

  private cancel() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.active = null;
    this.gen++;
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
      for (const st of steps) {
        const due = e.startAt + st.at - now;
        if (due <= 0) {
          if (st.bars) past.bars = st.bars;
          if (st.downs) past.downs = st.downs;
          continue;
        }
        this.timers.push(
          setTimeout(() => {
            if (this.gen !== gen) return;
            if (st.bars) this.send('bars', st.bars);
            if (st.downs) this.send('downs', st.downs);
          }, due),
        );
      }
      for (const z of ZONES) if (past[z]) this.send(z, past[z]!);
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
    if (this.hasBaseline()) go();
    else void this.capture().then((ok) => (ok ? go() : this.gen === gen && (this.active = null)));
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
      if (tr.kind === 'alarm') this.play(alarmEffect(now));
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
    if (!ZONES.some((z) => this.saved.baseline[z])) return 'No default lighting has been captured yet';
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
    if (!seen.has(this.ids.bars) || !seen.has(this.ids.downs)) {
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
