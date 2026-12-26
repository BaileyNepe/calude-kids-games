import type { GameName } from '../save/save';

export const GAME_NAMES: Record<GameName, string> = {
  dive: 'Treasure Dive',
  potion: 'Magic Potion',
  dash: 'Dolphin Dash',
  stones: 'Stepping Stones',
  market: 'Market Stall',
  garden: 'Garden Builder',
  post: 'Owl Post',
  bridge: 'Snow Bridge',
  rocket: 'Rocket Launch',
  balance: 'Balance Temple',
  pyramid: 'Pyramid Builder',
  factory: 'Candy Factory',
};

const several = new Intl.ListFormat('en', { type: 'conjunction' });
export const listOf = (words: readonly string[]): string => several.format(words);
