import { MAX_LEVEL } from './cats';

const RIGHT = [10, 15, 20, 30, 40, 55, 75, 100, 140, 190, 260, 350, 475, 650, 900] as const;
const [FIRST, MORE, MOST] = [12, 2, 25];
export const OLD_CATS_TO_OPEN = 5;

export interface Worth {
  right: number;
  helped: number;
  mended: number;
}

export function worth(place: number): Worth {
  const right = RIGHT[Math.max(1, Math.min(MAX_LEVEL, place)) - 1]!;
  return { right, helped: right * 0.6, mended: right * 0.4 };
}

const answersToOpen = (level: number): number => Math.min(MOST, FIRST + (level - 1) * MORE);

export const xpToOpen = (level: number): number => (level >= MAX_LEVEL ? 0 : answersToOpen(level) * worth(level).right);
export const oldXpToOpen = (level: number): number => (level >= MAX_LEVEL ? 0 : Math.min(250, 120 + (level - 1) * 20));

export const addXp = (xp: number, gain: number, level: number): number => Math.min(xpToOpen(level), Math.round(xp + gain));

export type LighthouseState = 'collect' | 'ready' | 'resting' | 'finished';

export function lighthouseState({ level, xp, resting }: { level: number; xp: number; resting: boolean }): LighthouseState {
  if (level >= MAX_LEVEL) return 'finished';
  if (xp < xpToOpen(level)) return 'collect';
  return resting ? 'resting' : 'ready';
}
