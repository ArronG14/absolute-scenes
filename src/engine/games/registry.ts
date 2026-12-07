import type { GameRegistry } from './types';
import { createBigFatQuiz, BFQ_ID } from './bigFatQuiz/engine';
import { validateBfqContent, type BfqContent } from './bigFatQuiz/content';
import { createBullshitOrBritain, BOB_ID } from './bullshitOrBritain/engine';
import { validateBobContent, type BobContent } from './bullshitOrBritain/content';
import { createOutOfOrder, OOO_ID } from './outOfOrder/engine';
import { validateOooContent, type OooContent } from './outOfOrder/content';
import { createShotInTheDark, SITD_ID } from './shotInTheDark/engine';
import { validateSitdContent, type SitdContent } from './shotInTheDark/content';
import { createTheConnection, CONN_ID } from './theConnection/engine';
import { validateConnContent, type ConnContent } from './theConnection/content';

/** All content the implemented games need, loaded from /content at startup. */
export interface GameContentBundle {
  bigFatQuiz: BfqContent;
  bullshitOrBritain: BobContent;
  outOfOrder: OooContent;
  shotInTheDark: SitdContent;
  theConnection: ConnContent;
}

function check(name: string, errors: string[]) {
  if (errors.length) throw new Error(`${name} content is invalid:\n- ${errors.join('\n- ')}`);
}

/** Register implemented games here. Ids must match SHOW_CONFIG.lineup. */
export function createRegistry(content: GameContentBundle): GameRegistry {
  check('Game 01', validateBfqContent(content.bigFatQuiz));
  check('Game 02', validateBobContent(content.bullshitOrBritain));
  check('Game 03', validateOooContent(content.outOfOrder));
  check('Game 04', validateSitdContent(content.shotInTheDark));
  check('Game 05', validateConnContent(content.theConnection));
  return {
    [BFQ_ID]: createBigFatQuiz(content.bigFatQuiz),
    [BOB_ID]: createBullshitOrBritain(content.bullshitOrBritain),
    [OOO_ID]: createOutOfOrder(content.outOfOrder),
    [SITD_ID]: createShotInTheDark(content.shotInTheDark),
    [CONN_ID]: createTheConnection(content.theConnection),
  };
}
