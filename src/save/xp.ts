import { MAX_LEVEL } from './cats';

export const XP = { right: 10, helped: 6, mended: 4 } as const;
export const OLD_CATS_TO_OPEN = 5;

export const xpToOpen = (level: number): number => (level >= MAX_LEVEL ? 0 : Math.min(250, 120 + (level - 1) * 20));

export const addXp = (xp: number, gain: number, level: number): number => Math.min(xpToOpen(level), xp + gain);

export type LighthouseState = 'collect' | 'ready' | 'resting' | 'finished';

export function lighthouseState({ level, xp, resting }: { level: number; xp: number; resting: boolean }): LighthouseState {
  if (level >= MAX_LEVEL) return 'finished';
  if (xp < xpToOpen(level)) return 'collect';
  return resting ? 'resting' : 'ready';
}
