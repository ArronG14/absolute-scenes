/**
 * Decides, from the TV's view, which music bed should be playing right now
 * (one at a time, crossfaded, never retriggered), applies the host's mix,
 * and honours STOP ALL. One-off stings are played by the scenes themselves
 * through useShowCue (timestamped, recent-only → reconnects never replay).
 */
import { useEffect, useRef, useState } from 'react';
import type { TvView } from '../../shared/types';
import { playCue, releaseStop, setBed, setMediaBed, setMix, stopAll } from '../audio/showAudio';
import { isRecent } from '../design/motion';
import { mediaUrl } from '../media/clips';
import { useServerNow, type ShowClient } from '../net/client';
import { NIN } from '../../shared/finale';
import { getFinaleStage, subscribeFinaleStage } from './finale/narration';
import { getCeremonyStage, subscribeCeremonyStage } from './ceremonyStage';

interface BedChoice {
  key: string;
  name: string;
  offset?: number;
  gain?: number;
  media?: string;
}

const sec = (now: number, at: number | null | undefined) => (at ? Math.max(0, (now - at) / 1000) : 0);

export function chooseBed(view: TvView, now: number): BedChoice | null {
  const o = view.social?.overlay;
  const p = view.production;
  if (o) {
    if (o.kind === 'intermission') return view.social.overlay && p ? { key: 'intermission', name: 'intermissionLoop' } : null;
    if (o.kind === 'var' && !o.data.decision) return { key: `var-${o.id}`, name: 'varLoop' };
    // Correction 01: a contextual VAR review (report, bounty, claim, meeting) gets the same VAR music until the verdict.
    const contextualVar = (o.kind === 'accusation' && o.data.varAt && !o.data.verdict) || ((o.kind === 'missionClaim' || o.kind === 'emergency') && o.data.stage === 'var' && !o.data.verdict);
    if (contextualVar) return { key: `var-${o.id}`, name: 'varLoop' };
    if (o.kind === 'breakingNews') return { key: `news-${o.id}`, name: 'newsLoop', gain: 0.6 };
    if (o.kind === 'leaderboard') return { key: `lb-${o.id}`, name: 'leaderboardRace', offset: sec(now, o.shownAt) };
    if (o.kind === 'shotTime') return { key: `shot-${o.id}`, name: 'creditsMusic', offset: 2.5 };
    if (o.kind === 'pause' || o.kind === 'technical') return null;
  }
  switch (view.phase) {
    case 'lobby':
      return { key: 'lobby', name: 'lobbyLoop' };
    case 'trailer':
      return null;
    case 'hostEntrance':
      // The live host welcome: a warm bed, low enough to talk over.
      return { key: 'welcomeBed', name: 'introBed', gain: 0.35 };
    case 'contestantIntros':
      return ceremonyBed(view);
    case 'headmaster':
      return { key: 'introBed', name: 'introBed', gain: 0.75 };
    case 'actTitle': {
      const t = sec(now, p.phaseAt);
      return t < 7.5 ? { key: `act-${p.phaseAt}`, name: 'actTitle', offset: t } : { key: 'introBed', name: 'introBed', gain: 0.6 };
    }
    case 'wheel':
      return { key: 'wheel', name: view.social.chaos?.wheel?.stage === 'spinning' ? 'suspenseLoop' : 'demoBed', gain: 0.7 };
    case 'gameIntro':
    case 'houseRulesIntro':
      return { key: 'demoBed', name: 'demoBed', gain: 0.75 };
    case 'game': {
      // Phase 3.1 Back Chat: escalating tension under the casino's 20 seconds (silence for recordings).
      const g = view.game as { turn?: { stage: string; betting?: { closedAt: number | null } | null } } | null;
      if (view.lineup[view.gameIndex]?.id === 'back-chat' && g?.turn?.stage === 'betting' && g.turn.betting?.closedAt === null) return { key: 'bc-casino', name: 'suspenseLoop', gain: 0.55 };
      // Perfect Timing: a bed only while targets are chosen (never during a reaction test or a stopwatch — no rhythm to count along to).
      if (view.lineup[view.gameIndex]?.id === 'perfect-timing' && (view.game as { stage?: string } | null)?.stage === 'choosing') return { key: 'pt-choosing', name: 'suspenseLoop', gain: 0.45 };
      return null; // the game's own sounds and music
    }
    case 'roundEnd': {
      const r = view.social.round;
      if (!r || r.stage === 'holding') return { key: 'suspense', name: 'suspenseLoop' };
      if (r.stage === 'draw') return null;
      const at = Math.max(r.revealAt ?? 0, p.roundReplayAt ?? 0);
      const t = sec(now, at);
      return t < 9.5 ? { key: `victory-${at}`, name: 'victory', offset: t } : { key: 'introBed', name: 'introBed', gain: 0.55 };
    }
    case 'transition':
      // 12 Dec: after the last game, the End of Games screen sets up the awards (a ceremonial bed, not the lobby loop).
      if (!view.lineup[view.gameIndex]) return { key: 'end-of-games', name: 'awardsLoop', gain: 0.55 };
      return { key: 'lobby', name: 'lobbyLoop', gain: 0.8 };
    case 'awards':
      return { key: 'awards', name: 'awardsLoop' };
    case 'declassified':
      return { key: 'declassified', name: 'suspenseLoop', gain: 0.7 };
    case 'practice':
      return { key: 'introBed', name: 'introBed', gain: 0.5 };
    case 'finale': {
      const f = p.finale;
      if (!f) return null;
      if (f.step === 'retro') {
        // Night in Numbers: the retrospective score, entered part-way so its climax lands on the last chapter;
        // then a low suspense bed while the wall holds for the Host.
        const t = sec(now, f.startedAt);
        const total = NIN.total(f.retro.length) / 1000;
        if (t >= total) return { key: 'nin-hold', name: 'podiumSuspense', gain: 0.45 };
        return { key: `retro-${f.startedAt}`, name: 'retroMusic', offset: Math.max(0, 80 - total) + t };
      }
      if (f.step === 'standings') return { key: 'standings', name: 'awardsLoop', gain: 0.8 };
      // 12 Dec: the narrated steps follow the recording (published by the scene): silence in the lead-in, a bed
      // under the announcer (ducked by the voice), a stronger one as the delivery escalates, NOTHING on the hush
      // before the name, the celebration on the name, then a bed for the held composition.
      const st = getFinaleStage();
      const step = f.step === 'podium' ? 'intro' : f.step;
      const prefix = step === 'champion' ? 'champ' : step;
      if (!st || st.key !== `${prefix}-${f.at}`) return null;
      const k = st.key;
      const beds: Record<string, Partial<Record<string, BedChoice | null>>> = {
        intro: { build: { key: `${k}-b`, name: 'ceremonyDrone', gain: 0.95 }, escalate: { key: `${k}-e`, name: 'ceremonyBuild4' }, hold: { key: 'finale-hold', name: 'podiumSuspense', gain: 0.6 } },
        third: { build: { key: `${k}-b`, name: 'ceremonyBuild2' }, escalate: { key: `${k}-e`, name: 'ceremonyBuild4' }, reveal: { key: `${k}-r`, name: 'ceremonyCelebrate' }, hold: { key: 'contenders', name: 'podiumSuspense', gain: 0.7 } },
        champion: { build: { key: `${k}-b`, name: 'ceremonyBuild3' }, escalate: { key: `${k}-e`, name: 'ceremonyBuild5' }, reveal: { key: `${k}-r`, name: 'championCrescendo' }, hold: { key: 'champion-hold', name: 'awardsLoop', gain: 0.9 } },
      };
      return beds[step]?.[st.stage] ?? null;
    }
    case 'credits':
      return { key: 'credits', name: 'creditsMusic' };
  }
  return null;
}

/**
 * Phase 2.1 ceremony music, following the narration's playback position
 * (published by the ceremony scene): silence in the blackout, a restrained
 * drone under the narration, the build-ups, the celebration from the name's
 * end, then a very quiet bed so the live speech is audible.
 */
function ceremonyBed(view: TvView): BedChoice | null {
  const c = view.production.ceremony;
  const st = getCeremonyStage();
  if (!c || c.step === 'hostReady') return null;
  const live = c.step === 'live' || c.step === 'hold';
  if (live || !st || st.instance !== c.instance) return live ? { key: `speech-${c.instance}`, name: 'introBed', gain: c.step === 'hold' ? 0.22 : 0.12 } : null;
  const k = `cer-${c.instance}`;
  switch (st.stage) {
    case 'blackout':
      return null;
    case 'narration':
      return { key: `${k}-drone`, name: 'ceremonyDrone', gain: 0.8 };
    case 'spotlights':
    case 'reveal':
      return { key: `${k}-build5`, name: 'ceremonyBuild5' };
    case 'celebrate':
      return st.host ? { key: `${k}-triumph`, name: 'hostTriumph' } : { key: `${k}-celebrate`, name: 'ceremonyCelebrate' };
    case 'speech':
      return { key: `speech-${c.instance}`, name: 'introBed', gain: st.host ? 0.22 : 0.12 };
  }
  if (st.stage.startsWith('build')) return { key: `${k}-${st.stage}`, name: `ceremony${st.stage[0].toUpperCase()}${st.stage.slice(1)}` };
  return null;
}

export function TvAudioDirector({ view, client }: { view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 500);
  // Re-evaluate immediately when the ceremony moves to a new musical stage (not just every 500 ms).
  const [, bump] = useState(0);
  useEffect(() => subscribeCeremonyStage(() => bump((n) => n + 1)), []);
  useEffect(() => subscribeFinaleStage(() => bump((n) => n + 1)), []);
  const a = view.social?.audio;
  useEffect(() => {
    if (a) setMix({ master: a.master ?? 0.9, music: a.music, sfx: a.sfx, muted: !!a.muted });
  }, [a?.master, a?.music, a?.sfx, a?.muted]); // eslint-disable-line react-hooks/exhaustive-deps
  const stopSeq = useRef(a?.stopSeq ?? 0);
  useEffect(() => {
    if (!a || a.stopSeq === stopSeq.current) return;
    stopSeq.current = a.stopSeq;
    stopAll();
  }, [a?.stopSeq]); // eslint-disable-line react-hooks/exhaustive-deps
  const choice = chooseBed(view, now);
  const key = choice?.key ?? null;
  const lastKey = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (key === lastKey.current) return;
    if (lastKey.current !== undefined) releaseStop();
    lastKey.current = key;
    if (choice?.media) setMediaBed(key, mediaUrl(choice.media));
    else setBed(key, choice?.name ?? null, { offset: choice?.offset, gain: choice?.gain });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** One-off sting for a timestamped event (recent only, once per timestamp — reconnects never replay it). */
export function useShowCue(name: string | null, at: number | null | undefined, serverNow: number, delayMs = 0, windowMs = 4000) {
  const played = useRef<number | null>(null);
  useEffect(() => {
    if (!name || !at || played.current === at || !isRecent(at, serverNow, windowMs)) return;
    const wait = Math.max(0, delayMs - (serverNow - at));
    const t = setTimeout(() => {
      played.current = at;
      playCue(name, { duck: true });
    }, wait);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, name]);
}
