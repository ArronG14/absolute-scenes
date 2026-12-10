/**
 * Number of host-paced steps in each game's animated how-to demo (Phase 2 §3).
 * The TV renders the steps (src/client/games/<game>/…Demo); the host desk
 * steps through them. Keep in sync with each game's demo component.
 */
export const DEMO_STEPS: Record<string, number> = {
  'big-fat-quiz': 4,
  'bullshit-or-britain': 3,
  'out-of-order': 3,
  'shot-in-the-dark': 3,
  'the-connection': 3,
  'name-that-tune': 3,
  'finish-that-lyric': 3,
  'specialist-round': 3,
  'blind-bet': 3,
  'back-chat': 5,
  'perfect-timing': 4,
  outlasted: 4,
};
