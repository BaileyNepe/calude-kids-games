import type { Rng } from '../../engine/math';
import { sup } from '../../maths/tools';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const BALANCE_LEVELS = {
  bonds: [1, 1, 2, 3],
  sums: [1, 2, 2],
  'add-sub': [4, 4, 5],
  times: [4, 5, 5],
  units: [4, 6],
  equations: [7, 9, 9],
  expressions: [7, 7, 8],
  powers: [6, 8, 9, 10],
} satisfies GameLevels;
export type BalanceSkill = keyof typeof BALANCE_LEVELS;
export const MOST_WEIGHTS = 9;

export interface Weight {
  name: string;
  size: number;
}

export interface Side {
  boxes: number;
  weights: Weight[];
}

export interface Load extends Puzzle {
  skill: BalanceSkill;
  kind: 'add' | 'solve';
  left: Side;
  right: Side;
  shelf: number[];
  answer: number;
  most: number;
}

type Plan = Pick<Load, 'kind' | 'left' | 'right' | 'order' | 'hint' | 'steps' | 'answer'> & Partial<Pick<Load, 'shelf' | 'most'>>;

const block = (size: number, name = `${size}`): Weight => ({ name, size });
const side = (...sizes: number[]): Side => ({ boxes: 0, weights: sizes.map((n) => block(n)) });
const SAME = 'Add weights on the right until both sides are the same.';

export function fewest(amount: number, shelf: readonly number[]): number[] {
  const out: number[] = [];
  let left = amount;
  for (const size of [...shelf].sort((a, b) => b - a)) while (left >= size && size > 0) {
    out.push(size);
    left -= size;
  }
  return left ? [] : out;
}

function bonds(level: Level, rng: Rng): Plan {
  const all = [5, 10, 20, 100][level - 1]!;
  const have = level === 4 ? until(() => int(rng, 12, 88), (n) => n % 10 !== 0) : level === 3 ? int(rng, 6, 18) : int(rng, 1, all - 1);
  const shelf = level === 4 ? [1, 2, 5, 10, 20, 50] : level === 3 ? [1, 2, 5, 10] : [1, 2, 5].filter((n) => n < all);
  return { kind: 'add', left: side(all), right: side(have), shelf, answer: all - have, order: `The left side weighs ${all}. The right side weighs ${have}. ${SAME}`, hint: `Start at ${have} and count on to ${all}.`, steps: [`${have} + ${all - have} = ${all}`, `Add ${all - have} to the right side.`] };
}

function sums(level: Level, rng: Rng): Plan {
  const [parts, have] = until(() => {
    const p = level === 1 ? [int(rng, 1, 4), int(rng, 1, 4)] : level === 2 ? [int(rng, 3, 8), int(rng, 2, 7)] : [int(rng, 3, 9), int(rng, 3, 8), int(rng, 2, 6)];
    return [p, level === 1 ? 0 : int(rng, 2, 9)] as const;
  }, ([p, h]) => new Set(p).size === p.length && p.reduce((a, b) => a + b) > h + 2 && p.reduce((a, b) => a + b) <= (level === 1 ? 7 : level === 2 ? 13 : 20));
  const all = parts.reduce((a, b) => a + b);
  const need = all - have;
  return { kind: 'add', left: side(...parts), right: have ? side(have) : side(), shelf: level === 1 ? [1, 2, 3] : [1, 2, 5, 10].filter((n) => n < all), answer: need, order: SAME, hint: 'Add up the left side first.', steps: [`Left side: ${parts.join(' + ')} = ${all}`, have ? `${all} - ${have} = ${need}, so add ${need}.` : `Add ${all} to the right side.`] };
}

function addSub(level: Level, rng: Rng): Plan {
  const by = level === 1 ? 10 : 1;
  const shelf = level === 1 ? [10, 50, 100] : level === 2 ? [1, 5, 10, 50, 100] : [1, 5, 10, 50, 100, 500];
  const [lo, hi] = level === 1 ? [12, 48] : level === 2 ? [112, 389] : [460, 1890];
  const [a, b, have] = until(() => [int(rng, lo, hi) * by, int(rng, lo, hi) * by, int(rng, lo, hi) * by] as const, ([p, q, r]) => p !== q && p + q - r > 20 && fewest(p + q - r, shelf).length <= MOST_WEIGHTS - 1);
  const all = a + b;
  return { kind: 'add', left: side(a, b), right: side(have), shelf, answer: all - have, order: SAME, hint: 'Add up the left side. Then take away what is on the right.', steps: [`Left side: ${a} + ${b} = ${all}`, `${all} - ${have} = ${all - have}`, `Add ${all - have} to the right side.`] };
}

function times(level: Level, rng: Rng): Plan {
  const shelf = [1, 5, 10, 50];
  if (level === 1) {
    const [n, each, have] = until(() => [int(rng, 3, 6), int(rng, 3, 9), int(rng, 5, 15)] as const, ([p, q, r]) => p !== q && p * q - r > 3 && fewest(p * q - r, shelf).length <= MOST_WEIGHTS - 1);
    const all = n * each;
    return { kind: 'add', left: side(...Array<number>(n).fill(each)), right: side(have), shelf, answer: all - have, order: `There are ${n} blocks of ${each} on the left. ${SAME}`, hint: `What is ${n} × ${each}?`, steps: [`Left side: ${n} × ${each} = ${all}`, `${all} - ${have} = ${all - have}, so add ${all - have}.`] };
  }
  const [a, b, c, d] = until(() => (level === 2 ? [int(rng, 6, 9), int(rng, 6, 12), int(rng, 3, 6), int(rng, 4, 9)] : [int(rng, 12, 25), int(rng, 4, 9), int(rng, 6, 12), int(rng, 6, 9)]) as [number, number, number, number], ([p, q, r, s]) => p * q - r * s > 5 && fewest(p * q - r * s, shelf).length <= MOST_WEIGHTS - 1);
  const need = a * b - c * d;
  return { kind: 'add', left: { boxes: 0, weights: [block(a * b, `${a} × ${b}`)] }, right: { boxes: 0, weights: [block(c * d, `${c} × ${d}`)] }, shelf, answer: need, order: SAME, hint: 'Work out what each side weighs first.', steps: [`Left side: ${a} × ${b} = ${a * b}`, `Right side: ${c} × ${d} = ${c * d}`, `${a * b} - ${c * d} = ${need}, so add ${need}.`] };
}

const boxes = (n: number): string => `${n} ${n === 1 ? 'box' : 'boxes'}`;

function equations(level: Level, rng: Rng): Plan {
  const x = int(rng, 2, level === 1 ? 9 : 12);
  const order = 'The scales balance. Every box weighs the same. How much is one box?';
  const plan = (a: number, b: number, c: number, d: number, steps: string[], hint: string): Plan => ({
    kind: 'solve', left: { boxes: a, weights: b ? [block(b)] : [] }, right: { boxes: c, weights: d ? [block(d)] : [] }, answer: x, most: 20, order, hint, steps: [...steps, `One box weighs ${x}.`],
  });
  if (level === 1) {
    const [a, b] = until(() => [int(rng, 1, 4), int(rng, 0, 9)] as const, ([p, q]) => p > 1 || q > 0);
    const d = a * x + b;
    return plan(a, b, 0, d, [...(b ? [`Take ${b} off both sides: ${boxes(a)} ${a === 1 ? 'weighs' : 'weigh'} ${d - b}.`] : []), ...(a > 1 ? [`${d - b} ÷ ${a} = ${x}`] : [])], b ? `Take ${b} off both sides.` : `Share ${d} between ${boxes(a)}.`);
  }
  const [a, c, b] = until(() => [int(rng, 3, 5), int(rng, 1, 3), int(rng, 1, 12)] as const, ([p, r]) => p > r);
  if (level === 2) {
    const d = (a - c) * x + b;
    return plan(a, b, c, d, [`Take ${boxes(c)} off both sides: ${boxes(a - c)} and ${b} balance ${d}.`, `${d} - ${b} = ${d - b}`, ...(a - c > 1 ? [`${d - b} ÷ ${a - c} = ${x}`] : [])], `Take ${boxes(c)} off both sides first.`);
  }
  const [k, m, extra, e] = until(() => [int(rng, 2, 3), int(rng, 1, 2), int(rng, 1, 6), int(rng, 1, 3)] as const, ([p, q, , s]) => p * q > s && p * q <= 5);
  const d = k * (m * x + extra) - e * x;
  if (d <= 0) return equations(level, rng);
  const bag = `${k} × (${m === 1 ? 'n' : `${m}n`} + ${extra})`;
  return {
    kind: 'solve', left: { boxes: k * m, weights: Array.from({ length: k }, () => block(extra)) }, right: { boxes: e, weights: [block(d)] }, answer: x, most: 20,
    order: `Call one box n. The left side is ${bag}. The right side is ${e === 1 ? 'n' : `${e}n`} + ${d}. What is n?`,
    hint: `Open the brackets: ${k * m}n + ${k * extra}.`,
    steps: [`${k * m}n + ${k * extra} = ${e === 1 ? 'n' : `${e}n`} + ${d}`, ...(k * m - e === 1 ? [] : [`${k * m - e}n = ${d - k * extra}`]), `n = ${x}`],
  };
}

function expressions(level: Level, rng: Rng): Plan {
  const shelf = [1, 5, 10, 50];
  const n = int(rng, 2, level === 3 ? 7 : 9);
  const [a, b] = [int(rng, 2, 6), int(rng, 1, 9)];
  const made = level === 1
    ? { name: `${a}n + ${b}`, value: a * n + b, steps: [`${a} × ${n} + ${b} = ${a * n + b}`] }
    : level === 2
      ? { name: `${a}(n + ${b})`, value: a * (n + b), steps: [`${n} + ${b} = ${n + b}`, `${a} × ${n + b} = ${a * (n + b)}`] }
      : { name: `n² + ${a}n`, value: n * n + a * n, steps: [`${n} × ${n} = ${n * n} and ${a} × ${n} = ${a * n}`, `${n * n} + ${a * n} = ${n * n + a * n}`] };
  if (fewest(made.value, shelf).length > MOST_WEIGHTS - 1) return expressions(level, rng);
  return { kind: 'add', left: { boxes: 0, weights: [block(made.value, made.name)] }, right: side(), shelf, answer: made.value, order: `n = ${n}. ${SAME}`, hint: level === 3 ? `n² means ${n} × ${n}.` : level === 2 ? 'Do the brackets first, then multiply.' : `${a}n means ${a} × n.`, steps: [...made.steps, `Add ${made.value} to the right side.`] };
}

function units(level: Level, rng: Rng): Plan {
  const shelf = level === 1 ? [100, 200, 500, 1000] : [10, 50, 100, 500];
  const [grams, have] = until(
    () => (level === 1 ? [int(rng, 11, 48) * 100, int(rng, 3, 30) * 100] : [int(rng, 111, 289) * 10, int(rng, 30, 200) * 10]) as [number, number],
    ([g, h]) => g % 1000 !== 0 && (level === 1 || g % 100 !== 0) && g - h > 100 && fewest(g - h, shelf).length <= MOST_WEIGHTS - 1,
  );
  const [kilos, rest] = [Math.floor(grams / 1000), grams % 1000];
  const name = level === 1 ? `${kilos} kg ${rest} g` : `${grams / 1000} kg`;
  const need = grams - have;
  return {
    kind: 'add', left: { boxes: 0, weights: [block(grams, name)] }, right: { boxes: 0, weights: [block(have, `${have} g`)] }, shelf, answer: need,
    order: `The weights you add are in grams. ${SAME}`, hint: '1 kg is 1000 g. Change the left side into grams first.',
    steps: [level === 1 ? `Left side: ${kilos * 1000} g + ${rest} g = ${grams} g` : `Left side: ${grams / 1000} × 1000 = ${grams} g`, `${grams} - ${have} = ${need}, so add ${need} g.`],
  };
}

function powers(level: Level, rng: Rng): Plan {
  const shelf = [1, 5, 10, 50];
  const power = (n: number, p: number): Weight => block(n ** p, `${n}${sup(p)}`);
  const made = (n: number, p: number): string => (p < 2 ? `${n}${sup(p)} = ${n ** p}` : `${n}${sup(p)} = ${Array.from({ length: p }, () => n).join(' × ')} = ${n ** p}`);
  const plan = (left: Weight, right: Weight | null, hint: string, steps: string[]): Plan | null => {
    const need = left.size - (right?.size ?? 0);
    if (need < 1 || fewest(need, shelf).length > MOST_WEIGHTS - 1) return null;
    return { kind: 'add', left: { boxes: 0, weights: [left] }, right: { boxes: 0, weights: right ? [right] : [] }, shelf, answer: need, order: SAME, hint, steps: [...steps, right ? `${left.size} - ${right.size} = ${need}, so add ${need}.` : `Add ${need} to the right side.`] };
  };
  const SMALL = 'The little number says how many of them to multiply together.';
  return until(() => {
    if (level === 1) {
      const n = int(rng, 4, 12);
      return plan(power(n, 2), null, SMALL, [made(n, 2)]);
    }
    if (level === 2) {
      const [n, k] = [int(rng, 5, 12), int(rng, 2, 4)];
      return plan(power(n, 2), power(k, 3), SMALL, [`Left side: ${made(n, 2)}`, `Right side: ${made(k, 3)}`]);
    }
    if (level === 3) {
      const [n, p] = pick(rng, [[2, 5], [2, 6], [2, 7], [3, 4]] as const);
      const m = int(rng, 5, 12);
      return plan(power(n, p), power(m, 0), 'Anything to the power of 0 is 1.', [`Left side: ${made(n, p)}`, `Right side: ${made(m, 0)}`]);
    }
    const [n, p, q] = pick(rng, [[2, 2, 3], [2, 3, 3], [2, 2, 4], [2, 1, 4], [3, 2, 2], [3, 1, 3], [2, 3, 4]] as const);
    return plan(block(n ** (p + q), `${n}${sup(p)} × ${n}${sup(q)}`), power(n, p), 'To multiply powers of the same number, add the little numbers.', [`Left side: ${n}${sup(p)} × ${n}${sup(q)} = ${n}${sup(p + q)} = ${n ** (p + q)}`, `Right side: ${made(n, p)}`]);
  }, (p) => p !== null)!;
}

const MAKERS: Record<BalanceSkill, (level: Level, rng: Rng) => Plan> = { bonds, sums, 'add-sub': addSub, times, units, equations, expressions, powers };

export const makeLoad = (skill: BalanceSkill, level: Level, rng: Rng): Load => ({ skill, level, shelf: [], most: 0, ...MAKERS[skill](level, rng) });

export const weigh = ({ boxes: count, weights }: Side, box: number, extra: readonly number[] = []): number => count * box + weights.reduce((sum, w) => sum + w.size, 0) + extra.reduce((sum, n) => sum + n, 0);

export function judgeLoad({ kind, left, right }: Load, given: { box: number; added: readonly number[] }): Verdict & { tip: number } {
  const box = kind === 'solve' ? given.box : 0;
  const [a, b] = [weigh(left, box), weigh(right, box, kind === 'add' ? given.added : [])];
  const tip = b - a;
  if (tip === 0) return { correct: true, message: 'Both sides are the same!', tip };
  const heavy = tip > 0 ? 'right' : 'left';
  return { correct: false, message: kind === 'solve' ? `If one box is ${box}, the left is ${a} and the right is ${b}.` : `The ${heavy} side is heavier.`, tip };
}
