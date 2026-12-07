import type { GameRegistry } from './types';
import { createBigFatQuiz, BFQ_ID } from './bigFatQuiz/engine';
import { validateBfqContent, type BfqContent } from './bigFatQuiz/content';

/** All content the implemented games need, loaded from /content at startup. */
export interface GameContentBundle {
  bigFatQuiz: BfqContent;
}

/** Register implemented games here. Ids must match SHOW_CONFIG.lineup. */
export function createRegistry(content: GameContentBundle): GameRegistry {
  const errors = validateBfqContent(content.bigFatQuiz);
  if (errors.length) throw new Error(`Game 01 content is invalid:\n- ${errors.join('\n- ')}`);
  return {
    [BFQ_ID]: createBigFatQuiz(content.bigFatQuiz),
  };
}
