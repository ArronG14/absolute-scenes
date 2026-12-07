import type { ComponentType, ReactNode } from 'react';
import type { ShowClient } from '../net/client';
import type { HostView, PlayerView, TvView } from '../../shared/types';
import { BfqTv } from './bigFatQuiz/BfqTv';
import { BfqHost } from './bigFatQuiz/BfqHost';
import { BfqPlay } from './bigFatQuiz/BfqPlay';

/**
 * Client-side game modules: each implemented game supplies its own TV, host
 * and contestant presentation. Keyed by lineup id (see src/config/show.ts).
 */
export interface ClientGameModule {
  Tv: ComponentType<{ view: TvView; client: ShowClient }>;
  Host: ComponentType<{ view: HostView; client: ShowClient; children?: ReactNode }>;
  Play: ComponentType<{ view: PlayerView; client: ShowClient }>;
}

export const CLIENT_GAMES: Record<string, ClientGameModule> = {
  'big-fat-quiz': { Tv: BfqTv, Host: BfqHost, Play: BfqPlay },
};
