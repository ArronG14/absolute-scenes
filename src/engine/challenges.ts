/**
 * Director's Cut — Night in Numbers "unique questions and challenges played".
 * Reads the running game's state and returns the stable ids of the question /
 * challenge instances that have genuinely been REACHED (asked, played or
 * started). The show engine records them once each (`production.challenges`),
 * so replays, extra guesses, steals and repeated audio never inflate the count,
 * and unreached bank entries, demos and disabled rounds never appear.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export function reachedChallenges(gameId: string, g: any): string[] {
  if (!g) return [];
  const one = (id: unknown) => (typeof id === 'string' && id ? [`${gameId}:${id}`] : []);
  switch (gameId) {
    case 'big-fat-quiz':
    case 'shot-in-the-dark':
    case 'the-connection':
      return one(g.run?.qid);
    case 'bullshit-or-britain':
      return one(g.run?.hid);
    case 'out-of-order':
      return one(g.run?.sid);
    case 'name-that-tune': {
      const r = g.round;
      return r && (r.maxRevealed > 0 || r.result) ? one(r.trackId) : [];
    }
    case 'finish-that-lyric': {
      const r = g.round;
      return r && r.playback ? one(r.challengeId) : [];
    }
    case 'blind-bet': {
      const r = g.round;
      return r && r.phase && r.phase !== 'preview' ? one(r.categoryId) : [];
    }
    case 'specialist-round': {
      const out: string[] = [];
      for (const t of Object.values(g.turns ?? {}) as any[]) {
        if (!t || t.status === 'preview') continue;
        for (const h of t.history ?? []) out.push(...one(`${t.pid}:${h.qid}`));
        const cur = t.status === 'active' ? t.questions?.[t.index] : null;
        if (cur) out.push(...one(`${t.pid}:${cur.id}`));
      }
      return out;
    }
    case 'outlasted':
      // Every category / 50-50 opened (each round of play is its own challenge; Sudden Death pairs can repeat).
      return g.round ? one(`r${g.round.n}:${g.round.categoryId}`) : [];
    case 'perfect-timing': {
      // The reaction test (once, however many reruns) and each stopwatch challenge opened.
      const out: string[] = [];
      if ((g.attempts ?? []).length) out.push(...one('fastest-finger'));
      for (const c of g.challenges ?? []) out.push(...one(`challenge${c.n}`));
      return out;
    }
    case 'back-chat': {
      const out: string[] = [];
      for (const h of g.history ?? []) if (h.correct !== null) out.push(...one(`turn${h.index}`));
      if (g.turn?.verdict) out.push(...one(`turn${g.turn.index}`));
      return out;
    }
    default:
      return [];
  }
}
