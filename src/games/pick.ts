import type { Rng } from '../engine/math';

export const int = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1));
export const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;

export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function until<T>(make: () => T, ok: (value: T) => boolean): T {
  for (let i = 0; i < 500; i++) {
    const value = make();
    if (ok(value)) return value;
  }
  throw new Error('Could not make a fair puzzle');
}
