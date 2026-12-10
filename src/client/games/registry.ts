import type { ComponentType, ReactNode } from 'react';
import type { ShowClient } from '../net/client';
import type { HostView, PlayerView, TvView } from '../../shared/types';
import { BfqTv } from './bigFatQuiz/BfqTv';
import { BfqHost } from './bigFatQuiz/BfqHost';
import { BfqPlay } from './bigFatQuiz/BfqPlay';
import { BobIntro, BobTv } from './bullshitOrBritain/BobTv';
import { BobHost } from './bullshitOrBritain/BobHost';
import { BobPlay } from './bullshitOrBritain/BobPlay';
import { OooIntro, OooTv } from './outOfOrder/OooTv';
import { OooHost } from './outOfOrder/OooHost';
import { OooPlay } from './outOfOrder/OooPlay';
import { SitdIntro, SitdTv } from './shotInTheDark/SitdTv';
import { SitdHost } from './shotInTheDark/SitdHost';
import { SitdPlay } from './shotInTheDark/SitdPlay';
import { ConnIntro, ConnTv } from './theConnection/ConnTv';
import { ConnHost } from './theConnection/ConnHost';
import { ConnPlay } from './theConnection/ConnPlay';
import { SpecIntro, SpecTv } from './specialistRound/SpecTv';
import { SpecHost } from './specialistRound/SpecHost';
import { SpecPlay } from './specialistRound/SpecPlay';
import { BbIntro, BbTv } from './blindBet/BbTv';
import { NttIntro, NttTv } from './nameThatTune/NttTv';
import { NttHost } from './nameThatTune/NttHost';
import { NttPlay } from './nameThatTune/NttPlay';
import { FtlIntro, FtlTv } from './finishThatLyric/FtlTv';
import { FtlHost } from './finishThatLyric/FtlHost';
import { FtlPlay } from './finishThatLyric/FtlPlay';
import { BbHost } from './blindBet/BbHost';
import { BbPlay } from './blindBet/BbPlay';
import { BcIntro, BcTv } from './backChat/BcTv';
import { BcHost } from './backChat/BcHost';
import { BcPlay } from './backChat/BcPlay';
import { PtIntro, PtTv } from './perfectTiming/PtTv';
import { PtHost } from './perfectTiming/PtHost';
import { PtPlay } from './perfectTiming/PtPlay';
import { OlIntro, OlTv } from './outlasted/OlTv';
import { OlHost } from './outlasted/OlHost';
import { OlPlay } from './outlasted/OlPlay';

/**
 * Client-side game modules: each implemented game supplies its own TV, host
 * and contestant presentation. Keyed by lineup id (see src/config/show.ts).
 */
export interface ClientGameModule {
  Tv: ComponentType<{ view: TvView; client: ShowClient }>;
  Host: ComponentType<{ view: HostView; client: ShowClient; children?: ReactNode; undo?: ReactNode }>;
  /** Optional themed game introduction for the TV (falls back to the generic intro). */
  /** `number` is the display code ("1", "6A"); pad with padCode() for "01" / "06A". */
  Intro?: ComponentType<{ number: string; title: string }>;
  /** True when Intro is a full native rules screen (the host explains it, then taps Start game). */
  rulesScreen?: boolean;
  Play: ComponentType<{ view: PlayerView; client: ShowClient }>;
}

export const CLIENT_GAMES: Record<string, ClientGameModule> = {
  'big-fat-quiz': { Tv: BfqTv, Host: BfqHost, Play: BfqPlay },
  'bullshit-or-britain': { Tv: BobTv, Host: BobHost, Play: BobPlay, Intro: BobIntro },
  'out-of-order': { Tv: OooTv, Host: OooHost, Play: OooPlay, Intro: OooIntro },
  'shot-in-the-dark': { Tv: SitdTv, Host: SitdHost, Play: SitdPlay, Intro: SitdIntro },
  'the-connection': { Tv: ConnTv, Host: ConnHost, Play: ConnPlay, Intro: ConnIntro },
  'specialist-round': { Tv: SpecTv, Host: SpecHost, Play: SpecPlay, Intro: SpecIntro },
  'name-that-tune': { Tv: NttTv, Host: NttHost, Play: NttPlay, Intro: NttIntro, rulesScreen: true },
  'finish-that-lyric': { Tv: FtlTv, Host: FtlHost, Play: FtlPlay, Intro: FtlIntro, rulesScreen: true },
  'blind-bet': { Tv: BbTv, Host: BbHost, Play: BbPlay, Intro: BbIntro, rulesScreen: true },
  'back-chat': { Tv: BcTv, Host: BcHost, Play: BcPlay, Intro: BcIntro, rulesScreen: true },
  outlasted: { Tv: OlTv, Host: OlHost, Play: OlPlay, Intro: OlIntro, rulesScreen: true },
  'perfect-timing': { Tv: PtTv, Host: PtHost, Play: PtPlay, Intro: PtIntro, rulesScreen: true },
};
