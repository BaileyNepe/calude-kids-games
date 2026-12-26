import { rat, type Rat } from './rational';
import type { Mistake, Paint, TextOption, Thing } from './types';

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

export const plural = (n: number): string => (n === 1 ? '' : 's');
export const oneDraw = <T>(rng: Rng, makers: readonly (() => T)[]): T => pick(rng, makers)();

export const MANY: Record<Thing, string> = {
  shell: 'shells', star: 'stars', fish: 'fish', apple: 'apples', flower: 'flowers', acorn: 'acorns', snowflake: 'snowflakes',
  planet: 'planets', moon: 'moons', banana: 'bananas', cactus: 'cactus plants', sweet: 'sweets', gem: 'gems', cloud: 'clouds',
};
export const PAINTS: readonly Paint[] = ['pink', 'blue', 'yellow', 'green'];
export const THINGS = Object.keys(MANY) as Thing[];

const RAISED: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sup = (n: number): string => [...`${n}`].map((c) => RAISED[c]!).join('');
export const lowered = (raised: string): string => [...raised].map((c) => Object.keys(RAISED).find((k) => RAISED[k] === c)!.replace('-', '−')).join('');

export const dollars = (cents: number): string => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;

export const signed = (n: number): string => (n < 0 ? `- ${-n}` : `+ ${n}`);
export const bracketed = (n: number): string => (n < 0 ? `(${n})` : `${n}`);
export const term = (k: number, x = 'x'): string => (k === 1 ? x : k === -1 ? `-${x}` : `${k}${x}`);

export function wrongOnes(answer: string, offered: readonly (readonly [label: string, why: string])[]): TextOption[] {
  const seen = new Set([answer]);
  const out = offered.filter(([label]) => !seen.has(label) && seen.add(label)).slice(0, 3);
  if (out.length < 3) throw new Error(`Not enough wrong answers for ${answer}`);
  return out.map(([label, why]) => ({ label, why }));
}
