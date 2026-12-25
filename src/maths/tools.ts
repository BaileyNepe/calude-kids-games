import { rat, type Rat } from './rational';
import type { Mistake } from './types';

export type Rng = () => number;
export const int = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1));
export const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;
export const flip = (rng: Rng): boolean => rng() < 0.5;

export function until<T>(make: () => T, ok: (value: T) => boolean): T {
  for (let i = 0; i < 500; i++) {
    const value = make();
    if (ok(value)) return value;
  }
  throw new Error('No question fits these rules');
}

export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export const slip = (value: number | Rat, why: string): Mistake => ({ value: typeof value === 'number' ? rat(value) : value, why });

function columns(a: number, b: number, f: (x: number, y: number) => number): number {
  let out = 0;
  for (let p = 1; p <= Math.max(a, b); p *= 10) out += f(Math.floor(a / p) % 10, Math.floor(b / p) % 10) * p;
  return out;
}
export const noCarry = (a: number, b: number): number => columns(a, b, (x, y) => (x + y) % 10);
export const smallFromBig = (a: number, b: number): number => columns(a, b, (x, y) => Math.abs(x - y));

export function carries(a: number, b: number, plus: boolean): number {
  let count = 0;
  let over = 0;
  for (let p = 1; p <= Math.max(a, b); p *= 10) {
    const [x, y] = [Math.floor(a / p) % 10, Math.floor(b / p) % 10];
    over = plus ? (x + y + over >= 10 ? 1 : 0) : x - y - over < 0 ? 1 : 0;
    count += over;
  }
  return count;
}
