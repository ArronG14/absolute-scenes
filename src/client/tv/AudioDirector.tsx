/**
 * Decides, from the TV's view, which music bed should be playing right now
 * (one at a time, crossfaded, never retriggered), applies the host's mix,
 * and honours STOP ALL. One-off stings are played by the scenes themselves
 * through useShowCue (timestamped, recent-only → reconnects never replay).
 */
import { useEffect, useRef } from 'react';
import type { TvView } from '../../shared/types';
import { playCue, releaseStop, setBed, setMediaBed, setMix, stopAll } from '../audio/showAudio';
import { isRecent } from '../design/motion';
import { mediaUrl } from '../media/clips';
import { useServerNow, type ShowClient } from '../net/client';
import { RETRO } from './finaleTiming';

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
    case 'hostEntrance': {
      const t = sec(now, p.hostEntranceAt);
      return t < 13.5 ? { key: `entrance-${p.hostEntranceAt}`, name: 'entrance', offset: t } : { key: 'introBed', name: 'introBed', gain: 0.7 };
    }
    case 'contestantIntros':
    case 'headmaster':
      return { key: 'introBed', name: 'introBed', gain: 0.75 };
    case 'actTitle': {
      const t = sec(now, p.phaseAt);
      return t < 7.5 ? { key: `act-${p.phaseAt}`, name: 'actTitle', offset: t } : { key: 'introBed', name: 'introBed', gain: 0.6 };
    }
    case 'gameIntro':
    case 'houseRulesIntro':
      return { key: 'demoBed', name: 'demoBed', gain: 0.75 };
    case 'game':
      return null; // the game's own sounds and music
    case 'roundEnd': {
      const r = view.social.round;
      if (!r || r.stage === 'holding') return { key: 'suspense', name: 'suspenseLoop' };
      if (r.stage === 'draw') return null;
      const at = Math.max(r.revealAt ?? 0, p.roundReplayAt ?? 0);
      const t = sec(now, at);
      return t < 9.5 ? { key: `victory-${at}`, name: 'victory', offset: t } : { key: 'introBed', name: 'introBed', gain: 0.55 };
    }
    case 'transition':
      return { key: 'lobby', name: 'lobbyLoop', gain: 0.8 };
    case 'awards':
      return { key: 'awards', name: 'awardsLoop' };
    case 'finale': {
      const f = p.finale;
      if (!f) return null;
      if (f.step === 'retro') {
        const t = sec(now, f.startedAt);
        const total = RETRO.total(f.retro.length) / 1000;
        if (t >= total) return null; // blackout → silence → trailer
        // Start part-way in so the music's climax lands on "AND IT ALL COMES DOWN TO THIS".
        return { key: `retro-${f.startedAt}`, name: 'retroMusic', offset: Math.max(0, RETRO.musicClimax - total) + t };
      }
      if (f.step === 'podium' || f.step === 'third') return { key: 'podium', name: 'podiumSuspense' };
      if (f.step === 'champion') return { key: `champ-${f.at}`, name: 'championCrescendo', offset: sec(now, f.at) };
      return { key: 'standings', name: 'awardsLoop', gain: 0.8 };
    }
    case 'credits':
      return { key: 'credits', name: 'creditsMusic' };
  }
  return null;
}

export function TvAudioDirector({ view, client }: { view: TvView; client: ShowClient }) {
  const now = useServerNow(client, 500);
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
