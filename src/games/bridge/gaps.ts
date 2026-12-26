import type { Rng } from '../../engine/math';
import { add, compare, decimal, rat, same, sub, type Rat } from '../../maths/rational';
import { sup } from '../../maths/tools';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, shuffled, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const BRIDGE_LEVELS = {
  bonds: [1, 1, 2],
  sums: [1, 2, 2],
  'two-digit': [2, 3, 3],
  'add-sub': [3, 4, 4, 4, 5, 5],
  'fraction-sums': [4, 5, 7],
  powers: [6, 7, 9],
  pythagoras: [9, 10],
} satisfies GameLevels;
export type BridgeSkill = keyof typeof BRIDGE_LEVELS;
export const PLANKS = 5;

export interface Plank {
  size: Rat;
  name: string;
}

export interface Gap extends Puzzle {
  skill: BridgeSkill;
  gap: Plank;
  laid: Plank[];
  planks: Plank[];
}

type Plan = Pick<Gap, 'gap' | 'planks' | 'order' | 'hint' | 'steps'> & { laid?: Plank[] };

const ZERO = rat(0);
const total = (planks: readonly Plank[]): Rat => planks.reduce((sum, p) => add(sum, p.size), ZERO);
const whole = (n: number): Plank => ({ size: rat(n), name: `${n}` });
const point = (h: number): Plank => ({ size: rat(h, 100), name: decimal(rat(h, 100)) });

export function mixed({ n, d }: Rat, over = d): string {
  const top = (n * over) / d;
  if (top % over === 0) return `${top / over}`;
  return top > over ? `${Math.floor(top / over)} ${top % over}/${over}` : `${top}/${over}`;
}

const part = (n: number, d: number): Plank => ({ size: rat(n, d), name: `${n}/${d}` });
const sumOf = (planks: readonly Plank[]): string => planks.map((p) => p.name).join(' + ');

function bridge(rng: Rng, parts: Plank[], gap: Plank, spare: () => Plank, steps?: string[]): Plan {
  const planks = [...parts];
  for (let tries = 0; planks.length < PLANKS && tries < 400; tries++) {
    const next = spare();
    if (next.size.n > 0 && compare(next.size, gap.size) < 0 && planks.every((p) => !same(p.size, next.size))) planks.push(next);
  }
  return {
    gap, planks: shuffled(rng, planks),
    order: `The gap is ${gap.name} m. Pick planks that fill it exactly.`,
    hint: `Start with the ${parts[0]!.name} m plank. How much is left to fill?`,
    steps: steps ?? [`Start with ${parts[0]!.name}.`, `${sumOf(parts)} = ${gap.name}`],
  };
}

function bonds(level: Level, rng: Rng): Plan {
  const all = level === 1 ? 5 : level === 2 ? 10 : 20;
  const have = level === 3 ? int(rng, 8, 17) : int(rng, 1, all - 1);
  const need = all - have;
  const others = shuffled(rng, Array.from({ length: Math.min(all - 1, 9) }, (_, i) => i + 1).filter((n) => n !== need)).slice(0, Math.min(PLANKS, all - 1) - 1);
  return {
    gap: whole(all), laid: [whole(have)], planks: [need, ...others].sort((a, b) => a - b).map(whole),
    order: `The gap is ${all} m. There is ${[8, 11, 18].includes(have) ? 'an' : 'a'} ${have} m plank already. Fill the rest.`,
    hint: `Start at ${have} and count on to ${all}.`,
    steps: [`${have} + ${need} = ${all}`],
  };
}

function sums(level: Level, rng: Rng): Plan {
  const [lo, hi, least, most] = level === 1 ? [1, 4, 4, 7] : level === 2 ? [2, 7, 7, 12] : [4, 9, 11, 20];
  const parts = until(() => Array.from({ length: level === 3 && rng() < 0.5 ? 3 : 2 }, () => int(rng, lo, hi)), (p) => new Set(p).size === p.length && p.reduce((a, b) => a + b) >= least && p.reduce((a, b) => a + b) <= most).map(whole);
  return bridge(rng, parts, whole(total(parts).n), () => whole(int(rng, 1, hi)));
}

function twoDigit(level: Level, rng: Rng): Plan {
  const draw = (): number => (level === 1 ? int(rng, 1, 6) * 10 + pick(rng, [0, 5]) : int(rng, 12, level === 2 ? 58 : 49));
  const parts = until(() => Array.from({ length: level === 3 ? 3 : 2 }, draw), (p) => {
    const all = p.reduce((a, b) => a + b);
    const carry = p.reduce((a, b) => a + (b % 10), 0) >= 10;
    return new Set(p).size === p.length && all <= (level === 3 ? 120 : 99) && (level !== 2 || !carry || rng() < 0.4);
  }).map(whole);
  const gap = whole(total(parts).n);
  return bridge(rng, parts, gap, () => whole(rng() < 0.4 ? Math.max(10, parts[1]!.size.n + pick(rng, [-10, 10, 1, -1])) : draw()));
}

function addSub(level: Level, rng: Rng): Plan {
  if (level > 3) return decimals(level - 3, rng);
  const draw = (): number => (level === 1 ? int(rng, 2, 12) * 50 : level === 2 ? int(rng, 12, 58) * 10 : int(rng, 121, 589));
  const parts = until(() => Array.from({ length: level === 1 ? 2 : pick(rng, [2, 3]) }, draw), (p) => new Set(p).size === p.length && p.reduce((a, b) => a + b) <= 1000).map(whole);
  const gap = whole(total(parts).n);
  const near = level === 3 ? [10, -10, 100, -100] : level === 2 ? [10, -10, 100, -100] : [50, -50, 100];
  return bridge(rng, parts, gap, () => whole(rng() < 0.4 ? Math.max(50, parts[1]!.size.n + pick(rng, near)) : draw()));
}

function decimals(level: Level, rng: Rng): Plan {
  const draw = (): number => (level === 1 ? int(rng, 3, 38) * 10 : level === 2 ? (rng() < 0.4 ? int(rng, 4, 38) * 10 : int(rng, 25, 395)) : int(rng, 35, 395));
  const parts = until(() => Array.from({ length: level === 3 ? 3 : 2 }, draw), (p) => new Set(p).size === p.length && p.every((h) => h % 100 !== 0) && (level !== 2 || p.some((h) => h % 10)) && p.reduce((a, b) => a + b) < 1000);
  const all = parts.reduce((a, b) => a + b);
  const lined = parts.map((h) => (h / 100).toFixed(level === 1 ? 1 : 2)).join(' + ');
  return bridge(rng, parts.map(point), point(all), () => point(rng() < 0.4 ? Math.max(20, parts[1]! + pick(rng, [10, -10, 100, -100])) : draw()), ['Line up the decimal points.', `${lined} = ${(all / 100).toFixed(level === 1 ? 1 : 2)}`]);
}

function fractionSums(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const d = pick(rng, [6, 7, 8, 9, 10]);
    const [a, b] = until(() => [int(rng, 1, d - 2), int(rng, 1, d - 2)] as const, ([p, q]) => p !== q && p + q <= d && p + q >= 5);
    const gap: Plank = { size: rat(a + b, d), name: a + b === d ? '1' : `${a + b}/${d}` };
    const names = shuffled(rng, Array.from({ length: d - 1 }, (_, i) => i + 1).filter((n) => n !== a && n !== b && n < a + b));
    return {
      gap, planks: shuffled(rng, [a, b, ...names.slice(0, PLANKS - 2)]).map((n) => part(n, d)),
      order: `The gap is ${gap.name} m. Pick planks that fill it exactly.`,
      hint: a + b === d ? `1 whole is ${d}/${d}. Add the top numbers.` : 'The bottom numbers match, so just add the top numbers.',
      steps: [`${a} + ${b} = ${a + b}, so ${a}/${d} + ${b}/${d} = ${a + b}/${d}`, ...(a + b === d ? [`${d}/${d} = 1`] : [])],
    };
  }
  const base = pick(rng, level === 2 ? [4, 6, 8, 10] : [6, 12, 10, 15, 20]);
  const under = Array.from({ length: base }, (_, i) => i + 1).filter((d) => d > 1 && base % d === 0);
  const draw = (): Rat => until(() => { const d = pick(rng, under); return rat(int(rng, 1, d - 1), d); }, (r) => r.d > 1);
  const [a, b] = until(() => [draw(), draw()] as const, ([p, q]) => {
    const all = add(p, q);
    const related = p.d % q.d === 0 || q.d % p.d === 0;
    return p.d !== q.d && all.d > 1 && (level === 2 ? related && all.n < all.d : !related);
  });
  const all = add(a, b);
  const over = (a.d * b.d) / gcd(a.d, b.d);
  const plank = (r: Rat): Plank => part(r.n, r.d);
  const same2 = (r: Rat): string => `${(r.n * over) / r.d}/${over}`;
  const changed = [a, b].filter((r) => r.d !== over).map((r) => `${r.n}/${r.d} = ${same2(r)}`);
  const top = (all.n * over) / all.d;
  return {
    ...bridge(rng, [plank(a), plank(b)], { size: all, name: mixed(all) }, () => plank(draw())),
    hint: `Change them to ${over}ths first. The gap is ${mixed(all, over)}.`,
    steps: [...changed, `${same2(a)} + ${same2(b)} = ${top}/${over}${mixed(all) === `${top}/${over}` ? '' : ` = ${mixed(all)}`}`],
  };
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

function powers(level: Level, rng: Rng): Plan {
  const square = (n: number): Plank => ({ size: rat(n * n), name: `${n}²` });
  const cube = (n: number): Plank => ({ size: rat(n ** 3), name: `${n}³` });
  const root = (n: number): Plank => ({ size: rat(n), name: `√${n * n}` });
  const other = (): Plank => {
    const [n, p] = pick(rng, [[2, 4], [2, 5], [3, 0], [7, 0], [9, 1], [5, 1]] as const);
    return { size: rat(n ** p), name: `${n}${sup(p)}` };
  };
  const kinds = level === 1 ? [() => square(int(rng, 2, 7)), () => square(int(rng, 2, 7)), () => cube(pick(rng, [2, 3]))] : level === 2 ? [() => root(int(rng, 2, 12)), () => root(int(rng, 2, 12)), () => square(int(rng, 2, 5))] : [other, () => root(int(rng, 2, 12)), () => square(int(rng, 2, 5))];
  const draw = (): Plank => pick(rng, kinds)();
  const parts = until(() => [draw(), draw()], ([p, q]) => !same(p!.size, q!.size));
  const gap = whole(total(parts).n);
  return {
    ...bridge(rng, parts, gap, draw, [parts.map((p) => `${p.name} = ${p.size.n}`).join(' and '), `${parts.map((p) => p.size.n).join(' + ')} = ${gap.name}`]),
    hint: level === 1 ? 'The little number says how many of them to multiply together.' : level === 2 ? '√ means: which number times itself makes this?' : 'Work out each plank first. Anything to the power of 0 is 1.',
  };
}

const TRIPLES = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [7, 24, 25], [15, 20, 25]] as const;

function pythagoras(level: Level, rng: Rng): Plan {
  const [a, b, c] = pick(rng, TRIPLES.slice(1));
  const [up, along] = rng() < 0.5 ? [a, b] : [b, a];
  const long = level === 1 ? c : along;
  const parts = until(() => { const p = int(rng, 1, long - 1); return [p, long - p]; }, ([p, q]) => p !== q).map(whole);
  const plan = bridge(rng, parts, { size: rat(long), name: '?' }, () => whole(int(rng, 1, long - 1)));
  if (level === 1) return { ...plan, order: `A ramp goes ${along} m across and ${up} m up. Pick planks that are as long as its slope.`, hint: 'Square both sides, add them, then find the square root.', steps: [`${along}² + ${up}² = ${along ** 2} + ${up ** 2} = ${c * c}`, `√${c * c} = ${c}, so the slope is ${c} m.`, `${sumOf(parts)} = ${c}`] };
  return { ...plan, order: `A ${c} m rope runs from the bottom of one side up to a hook ${up} m high on the other. Pick planks as long as the gap between the sides.`, hint: `The rope is the longest side. Take ${up}² away from ${c}².`, steps: [`${c}² - ${up}² = ${c * c} - ${up ** 2} = ${along ** 2}`, `√${along ** 2} = ${along}, so the gap is ${along} m.`, `${sumOf(parts)} = ${along}`] };
}

const MAKERS: Record<BridgeSkill, (level: Level, rng: Rng) => Plan> = { bonds, sums, 'two-digit': twoDigit, 'add-sub': addSub, 'fraction-sums': fractionSums, powers, pythagoras };

export const makeGap = (skill: BridgeSkill, level: Level, rng: Rng): Gap => ({ skill, level, laid: [], ...until(() => MAKERS[skill](level, rng), (p) => p.planks.length > 3) });

export function judgeGap({ gap, laid, planks }: Gap, picked: readonly number[]): Verdict & { left: Rat } {
  const used = [...laid, ...picked.map((i) => planks[i]!)];
  const long = total(used);
  const left = sub(gap.size, long);
  if (left.n === 0) return { correct: true, message: 'It fits! Across we go.', left };
  const fraction = gap.name.includes('/') || used.some((p) => p.name.includes('/'));
  const says = fraction ? mixed(long) : decimal(long);
  return { correct: false, message: `${used.length > 1 ? `${sumOf(used)} = ${says}` : `That is ${says} m`}. It is too ${left.n > 0 ? 'short' : 'long'}.`, left };
}
