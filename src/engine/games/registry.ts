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
import { createSpecialistRound, SPEC_ID } from './specialistRound/engine';
import { validateSpecContent, type SpecContent, type SpecQuestion } from './specialistRound/content';
import { createBlindBet, BB_ID } from './blindBet/engine';
import { validateBbContent, type BbContent } from './blindBet/content';

/** All content the implemented games need, loaded from /content at startup. */
export interface GameContentBundle {
  bigFatQuiz: BfqContent;
  bullshitOrBritain: BobContent;
  outOfOrder: OooContent;
  shotInTheDark: SitdContent;
  theConnection: ConnContent;
  specialistRound: SpecContent;
  blindBet: BbContent;
}

export interface RegistryOptions {
  /** Live-show guest (Arsenal) bank imported privately into data/private; null → dummy. */
  getPrivateGuestBank?: () => SpecQuestion[] | null;
}

function check(name: string, errors: string[]) {
  if (errors.length) throw new Error(`${name} content is invalid:\n- ${errors.join('\n- ')}`);
}

/** Register implemented games here. Ids must match SHOW_CONFIG.lineup. */
export function createRegistry(content: GameContentBundle, opts: RegistryOptions = {}): GameRegistry {
  check('Game 01', validateBfqContent(content.bigFatQuiz));
  check('Game 02', validateBobContent(content.bullshitOrBritain));
  check('Game 03', validateOooContent(content.outOfOrder));
  check('Game 04', validateSitdContent(content.shotInTheDark));
  check('Game 05', validateConnContent(content.theConnection));
  check('Game 07', validateSpecContent(content.specialistRound));
  check('Game 08', validateBbContent(content.blindBet));
  return {
    [BFQ_ID]: createBigFatQuiz(content.bigFatQuiz),
    [BOB_ID]: createBullshitOrBritain(content.bullshitOrBritain),
    [OOO_ID]: createOutOfOrder(content.outOfOrder),
    [SITD_ID]: createShotInTheDark(content.shotInTheDark),
    [CONN_ID]: createTheConnection(content.theConnection),
    [SPEC_ID]: createSpecialistRound(content.specialistRound, opts.getPrivateGuestBank),
    [BB_ID]: createBlindBet(content.blindBet),
  };
}
