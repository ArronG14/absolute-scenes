/**
 * Phase 3.3 — "Were You Paying Attention?": the planted visual details and their questions.
 *
 * Each detail is drawn on the TV as a small, natural-looking prop on one scene (a sticker on a title
 * card, a sticky note on a demo, a stamp on a ready card, a frame / chalk / wax seal / tag in the
 * opening). The server only lets a question be asked once its scene has genuinely been on the TV for
 * at least MEMORY.seenMs (see engine/memory.ts), so skipped screens never produce a question.
 *
 * Scenes: opening:welcome · opening:headmaster · opening:houseRules · opening:wheel ·
 *         title:<gameId> · demo:<gameId> · ready:<gameId>
 */

/** How a detail is drawn on the TV. */
export interface PlantedProp {
  scene: string;
  kind: 'sticker' | 'note' | 'stamp' | 'frame' | 'chalk' | 'seal' | 'tag';
  /** Emoji object (sticker / stamp / frame), or '' for text-only props. */
  glyph: string;
  /** Short text (sticky note, chalk, seal letter, tag, frame caption). */
  text: string;
}

export type GameProps = { id: string; title: string; sticker: [string, string, string[]]; note: [string, string[]]; stamp: [string, string, string[]] };

// [glyph, object name, three distractors]
export const GAMES: GameProps[] = [
  { id: 'big-fat-quiz', title: 'The Big Fat Quiz', sticker: ['🍩', 'A doughnut', ['A cupcake', 'A pretzel', 'A slice of pizza']], note: ['BINGO', ['JACKPOT', 'HOUSE', 'BULLSEYE']], stamp: ['🐸', 'A frog', ['A toad', 'A lizard', 'A newt']] },
  { id: 'bullshit-or-britain', title: 'Bullshit or Britain', sticker: ['🫖', 'A teapot', ['A teacup', 'A kettle', 'A milk jug']], note: ['WOBBLE', ['WIBBLE', 'WAFFLE', 'BOBBLE']], stamp: ['🦉', 'An owl', ['A robin', 'A pigeon', 'A magpie']] },
  { id: 'out-of-order', title: 'Out of Order', sticker: ['⏰', 'An alarm clock', ['An hourglass', 'A stopwatch', 'A sundial']], note: ['TUESDAY', ['THURSDAY', 'SUNDAY', 'FRIDAY']], stamp: ['🐢', 'A tortoise', ['A snail', 'A hedgehog', 'A sloth']] },
  { id: 'shot-in-the-dark', title: 'A Shot in the Dark', sticker: ['🔦', 'A torch', ['A candle', 'A lantern', 'A light bulb']], note: ['No. 73', ['No. 37', 'No. 77', 'No. 13']], stamp: ['🦇', 'A bat', ['A crow', 'A moth', 'A raven']] },
  { id: 'the-connection', title: 'The Connection', sticker: ['🧩', 'A jigsaw piece', ['A paperclip', 'A magnet', 'A padlock']], note: ['PICKLE', ['PRETZEL', 'PUDDING', 'PEANUT']], stamp: ['🐙', 'An octopus', ['A jellyfish', 'A squid', 'A crab']] },
  { id: 'outlasted', title: 'Outlasted', sticker: ['🧭', 'A compass', ['A map', 'A torch', 'A binocular']], note: ['LAST ONE IN', ['LAST ORDERS', 'FIRST ONE OUT', 'LAST CHANCE']], stamp: ['🦎', 'A gecko', ['A chameleon', 'A frog', 'An iguana']] },
  { id: 'name-that-tune', title: 'Name That Tune', sticker: ['🎺', 'A trumpet', ['A saxophone', 'A trombone', 'A tuba']], note: ['LA LA', ['DOO WOP', 'SHA LA', 'TRA LA']], stamp: ['🦜', 'A parrot', ['A toucan', 'A canary', 'A budgie']] },
  { id: 'finish-that-lyric', title: 'Finish That Lyric', sticker: ['🪕', 'A banjo', ['A ukulele', 'A violin', 'A harp']], note: ['DUET', ['SOLO', 'CHORUS', 'VERSE']], stamp: ['🐝', 'A bee', ['A ladybird', 'A wasp', 'A butterfly']] },
  { id: 'perfect-timing', title: 'Perfect Timing', sticker: ['🍌', 'A banana', ['A carrot', 'A pear', 'A lemon']], note: ['ON THE DOT', ['ON THE NOSE', 'ON THE BALL', 'ON THE MONEY']], stamp: ['🦒', 'A giraffe', ['A zebra', 'A camel', 'A llama']] },
  { id: 'specialist-round', title: 'The Specialist Round', sticker: ['🎓', 'A graduation cap', ['A top hat', 'A crown', 'A bowler hat']], note: ['Q.E.D.', ['R.S.V.P.', 'P.T.O.', 'A.S.A.P.']], stamp: ['🦊', 'A fox', ['A badger', 'A wolf', 'A squirrel']] },
  { id: 'blind-bet', title: 'The Blind Bet', sticker: ['🎲', 'A pair of dice', ['A playing card', 'A poker chip', 'A roulette wheel']], note: ['ALL IN', ['CALL IT', 'FOLD', 'RAISE']], stamp: ['🐊', 'A crocodile', ['A snake', 'A shark', 'A dragon']] },
  { id: 'back-chat', title: 'Back Chat', sticker: ['📼', 'A video cassette', ['A floppy disk', 'A vinyl record', 'A pager']], note: ['ESREVER', ['DRAWKCAB', 'OLLEH', 'EYB']], stamp: ['🦘', 'A kangaroo', ['A koala', 'A wombat', 'A platypus']] },
];

export const PLANTED: PlantedProp[] = [
  { scene: 'opening:welcome', kind: 'frame', glyph: '🦩', text: 'STUDIO 26' },
  { scene: 'opening:headmaster', kind: 'chalk', glyph: '', text: '7 × 8 = 56' },
  { scene: 'opening:houseRules', kind: 'seal', glyph: '', text: 'Q' },
  { scene: 'opening:wheel', kind: 'tag', glyph: '', text: 'EST. 1987' },
  ...GAMES.flatMap((g): PlantedProp[] => [
    { scene: `title:${g.id}`, kind: 'sticker', glyph: g.sticker[0], text: '' },
    { scene: `demo:${g.id}`, kind: 'note', glyph: '', text: g.note[0] },
    { scene: `ready:${g.id}`, kind: 'stamp', glyph: g.stamp[0], text: '' },
  ]),
];

export const plantedFor = (scene: string) => PLANTED.find((p) => p.scene === scene) ?? null;
