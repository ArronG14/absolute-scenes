/**
 * Phase 3.3 — "Were You Paying Attention?" questions (server only: the answers never ship to a phone or TV
 * bundle). The props they ask about are drawn from src/shared/memoryBank.ts.
 */
import type { MemoryDetail } from '../shared/missions';
import { GAMES } from '../shared/memoryBank';

/** Fixed answer positions (varied so the right answer isn't always in the same place). */
const SLOT = [2, 0, 3, 1, 1, 3, 0, 2, 3, 0, 2, 1];
let slotI = 0;
function options(correct: string, wrong: string[]): { options: [string, string, string, string]; answer: number } {
  const at = SLOT[slotI++ % SLOT.length];
  const o = [...wrong];
  o.splice(at, 0, correct);
  return { options: o as [string, string, string, string], answer: at };
}

export const MEMORY_DETAILS: MemoryDetail[] = [
  { id: 'opening-frame', round: 'opening', scene: 'opening:welcome', question: 'During the host’s welcome, which animal was in the little picture frame?', ...options('A flamingo', ['A peacock', 'A swan', 'A penguin']) },
  { id: 'opening-chalk', round: 'opening', scene: 'opening:headmaster', question: 'What sum was chalked on the Headmaster Rule’s blackboard?', ...options('7 × 8 = 56', ['6 × 9 = 54', '8 × 8 = 64', '12 × 12 = 144']) },
  { id: 'opening-seal', round: 'opening', scene: 'opening:houseRules', question: 'Which letter was pressed into the wax seal when the House Rules were explained?', ...options('Q', ['B', 'F', 'H']) },
  { id: 'opening-tag', round: 'opening', scene: 'opening:wheel', question: 'What year was printed on the Wheel of Chaos’s little tag?', ...options('1987', ['1966', '2003', '1999']) },
  ...GAMES.flatMap((g): MemoryDetail[] => [
    { id: `${g.id}-sticker`, round: g.id, scene: `title:${g.id}`, question: `On the ${g.title} title screen, what was on the little sticker?`, ...options(g.sticker[1], g.sticker[2]) },
    { id: `${g.id}-note`, round: g.id, scene: `demo:${g.id}`, question: `During the ${g.title} demo, what was scribbled on the sticky note?`, ...options(g.note[0], g.note[1]) },
    { id: `${g.id}-stamp`, round: g.id, scene: `ready:${g.id}`, question: `Which animal was on the stamp on the ${g.title} ready card?`, ...options(g.stamp[1], g.stamp[2]) },
  ]),
];
