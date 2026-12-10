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
import { createNameThatTune, NTT_ID } from './nameThatTune/engine';
import { validateNttContent, type NttContent } from './nameThatTune/content';
import { createFinishThatLyric, FTL_ID } from './finishThatLyric/engine';
import { validateFtlContent, type FtlContent } from './finishThatLyric/content';
import { validateBbContent, type BbContent } from './blindBet/content';
import { createBackChat, BC_ID } from './backChat/engine';
import { createPerfectTiming, PT_ID } from './perfectTiming/engine';
import { validatePtContent, type PtContent } from './perfectTiming/content';
import { createOutlasted, OL_ID } from './outlasted/engine';
import { validateOlContent, type OlContent } from './outlasted/content';
import { validateBcContent, type BcContent } from './backChat/content';

/** All content the implemented games need, loaded from /content at startup. */
export interface GameContentBundle {
  bigFatQuiz: BfqContent;
  bullshitOrBritain: BobContent;
  outOfOrder: OooContent;
  shotInTheDark: SitdContent;
  theConnection: ConnContent;
  specialistRound: SpecContent;
  blindBet: BbContent;
  nameThatTune: NttContent;
  finishThatLyric: FtlContent;
  backChat: BcContent;
  perfectTiming: PtContent;
  outlasted: OlContent;
}

export interface RegistryOptions {
  /** Live-show guest (Arsenal) bank imported privately into data/private; null → dummy. */
  getPrivateGuestBank?: () => SpecQuestion[] | null;
  /** Back Chat's three secret family names (data/private/back-chat-family.json); null → rehearsal stand-ins. */
  getBackChatFamily?: () => string[] | null;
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
  check('Game 06A', validateNttContent(content.nameThatTune));
  check('Game 06B', validateFtlContent(content.finishThatLyric));
  check('Game 09', validateBcContent(content.backChat));
  check('Perfect Timing', validatePtContent(content.perfectTiming));
  check('Outlasted', validateOlContent(content.outlasted));
  return {
    [BFQ_ID]: createBigFatQuiz(content.bigFatQuiz),
    [BOB_ID]: createBullshitOrBritain(content.bullshitOrBritain),
    [OOO_ID]: createOutOfOrder(content.outOfOrder),
    [SITD_ID]: createShotInTheDark(content.shotInTheDark),
    [CONN_ID]: createTheConnection(content.theConnection),
    [SPEC_ID]: createSpecialistRound(content.specialistRound, opts.getPrivateGuestBank),
    [BB_ID]: createBlindBet(content.blindBet),
    [NTT_ID]: createNameThatTune(content.nameThatTune),
    [FTL_ID]: createFinishThatLyric(content.finishThatLyric),
    [BC_ID]: createBackChat(content.backChat, opts.getBackChatFamily),
    [PT_ID]: createPerfectTiming(content.perfectTiming),
    [OL_ID]: createOutlasted(content.outlasted),
  };
}
