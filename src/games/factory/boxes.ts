import type { SweetColor } from '../../art/sweets';
import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const FACTORY_LEVELS = {
  count: [1, 1, 2],
  bonds: [1, 1, 2],
  groups: [1, 2, 3],
  halves: [1, 2, 3],
  divide: [4, 4, 5],
  'fraction-of': [4, 5, 7],
  percent: [5, 6, 7],
  chance: [6, 7, 9],
  ratio: [7, 8, 9],
} satisfies GameLevels;
export type FactorySkill = keyof typeof FACTORY_LEVELS;
export const MOST_SWEETS = 40;

export interface Knob {
  name: string;
  least: number;
  most: number;
  start: number;
  color?: SweetColor;
  fixed?: boolean;
}

export interface Batch extends Puzzle {
  skill: FactorySkill;
  kind: 'mix' | 'share';
  size: number | null;
  sweets: number;
  knobs: Knob[];
  want: number[];
}

type Plan = Pick<Batch, 'kind' | 'size' | 'sweets' | 'knobs' | 'want' | 'order' | 'hint' | 'steps'>;

const COLORS: SweetColor[] = ['pink', 'mint', 'lemon'];
const NAMES: Record<SweetColor, string> = { pink: 'Pink', mint: 'Mint', lemon: 'Lemon', violet: 'Violet' };
const sweets = (n: number): string => `${n} ${n === 1 ? 'sweet' : 'sweets'}`;
const boxes = (n: number): string => `${n} ${n === 1 ? 'box' : 'boxes'}`;
const knob = (color: SweetColor, most: number, fixed?: number): Knob => ({ name: NAMES[color], color, least: 0, most, start: fixed ?? 0, ...(fixed !== undefined && { fixed: true }) });

function mix(size: number | null, want: number[], told: Pick<Plan, 'order' | 'hint' | 'steps'>, fixed: number[] = []): Plan {
  const all = want.reduce((a, b) => a + b);
  const most = size ?? Math.min(MOST_SWEETS, Math.max(10, all + 4));
  return { kind: 'mix', size, sweets: all, want, knobs: want.map((n, i) => (fixed.includes(i) ? knob(COLORS[i]!, most, n) : knob(COLORS[i]!, most))), ...told };
}

function count(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const n = int(rng, 3, 9);
    return mix(null, [n], { order: `Put ${n} pink sweets in the box.`, hint: 'Count each sweet as it drops in.', steps: [`Press + and count from 1 to ${n}.`] });
  }
  const [a, b] = until(() => (level === 2 ? [int(rng, 3, 9), int(rng, 2, 8)] : [int(rng, 8, 15), int(rng, 6, 14)]) as [number, number], ([p, q]) => p !== q);
  return mix(null, [a, b], { order: `Put ${a} pink sweets and ${b} mint sweets in the box.`, hint: 'Do the pink ones first.', steps: [`Count ${a} pink sweets.`, `Then count ${b} mint sweets.`] });
}

function bonds(level: Level, rng: Rng): Plan {
  const all = level === 1 ? 5 : level === 2 ? 10 : 20;
  const have = level === 3 ? int(rng, 6, 18) : int(rng, 1, all - 1);
  return mix(all, [have, all - have], { order: `The box holds ${all} sweets. ${have} ${have === 1 ? 'is' : 'are'} pink. Fill the rest with mint.`, hint: `Start at ${have} and count on to ${all}.`, steps: [`${have} + ${all - have} = ${all}`, `Put in ${all - have} mint.`] }, [0]);
}

const share = (all: number, want: number[], knobs: Knob[], told: Pick<Plan, 'order' | 'hint' | 'steps'>): Plan => ({ kind: 'share', size: null, sweets: all, want, knobs, ...told });
const inEach = (most: number): Knob => ({ name: 'In each box', least: 0, most, start: 0 });
const boxKnob = (most: number, fixed?: number): Knob => ({ name: 'Boxes', least: 1, most, start: fixed ?? 1, ...(fixed !== undefined && { fixed: true }) });

function groups(level: Level, rng: Rng): Plan {
  const [b, e] = until(() => (level === 1 ? [int(rng, 2, 4), int(rng, 2, 4)] : level === 2 ? [int(rng, 2, 5), int(rng, 2, 5)] : [int(rng, 3, 6), pick(rng, [2, 3, 4, 5, 10])]) as [number, number], ([p, q]) => p !== q && p * q <= MOST_SWEETS);
  const all = b * e;
  if (level === 1) return share(all, [b, e], [boxKnob(6), inEach(8)], { order: `Fill ${b} boxes. Put ${e} sweets in each box.`, hint: 'Set the boxes first.', steps: [`Set ${b} boxes.`, `Then put ${e} in each box.`] });
  if (level === 2) return share(all, [b, e], [boxKnob(6, b), inEach(10)], { order: `Share ${all} sweets between ${b} boxes. Put the same number in each.`, hint: 'Deal them out one at a time, like cards.', steps: [`${b} boxes of ${e} is ${all}.`, `Put ${e} in each box.`] });
  return share(all, [b, e], [boxKnob(8), { ...inEach(12), start: e, fixed: true }], { order: `You have ${all} sweets. Put ${e} in each box. How many boxes will you fill?`, hint: `Count in ${e}s until you get to ${all}.`, steps: [Array.from({ length: b }, (_, i) => (i + 1) * e).join(', '), `That is ${b} boxes.`] });
}

const PARTS: Record<string, string> = { '1/2': 'half', '1/4': 'one quarter', '3/4': 'three quarters' };

function halves(level: Level, rng: Rng): Plan {
  const [n, d] = level === 1 ? [1, 2] : level === 2 ? [1, 4] : pick(rng, [[3, 4], [1, 4]] as const);
  const size = level === 1 ? int(rng, 2, 6) * 2 : int(rng, 2, level === 2 ? 5 : 8) * 4;
  const one = size / d;
  return mix(size, [one * n, size - one * n], {
    order: `The box holds ${size} sweets. Make ${PARTS[`${n}/${d}`]} of them pink. Make the rest mint.`,
    hint: d === 2 ? 'Half means two equal parts.' : 'Quarters are four equal parts. Halve it, then halve it again.',
    steps: [`${size} ÷ ${d} = ${one}`, ...(n > 1 ? [`${n} × ${one} = ${one * n}`] : []), `Put in ${one * n} pink and ${size - one * n} mint.`],
  });
}

function divide(level: Level, rng: Rng): Plan {
  if (level < 3) {
    const [b, e] = until(() => (level === 1 ? [int(rng, 3, 6), int(rng, 3, 9)] : [int(rng, 4, 8), int(rng, 6, 14)]) as [number, number], ([p, q]) => p !== q && (level === 1 || p * q > 40));
    return share(b * e, [b, e], [boxKnob(8, b), inEach(16)], { order: `Share ${b * e} sweets between ${b} boxes. Put the same number in each.`, hint: `What is ${b * e} ÷ ${b}?`, steps: [`${b} × ${e} = ${b * e}`, `${b * e} ÷ ${b} = ${e}`] });
  }
  const [e, b] = [int(rng, 6, 9), int(rng, 3, 8)];
  const spare = int(rng, 1, e - 1);
  const all = b * e + spare;
  return share(all, [b, spare], [{ name: 'Full boxes', least: 0, most: 12, start: 0 }, { name: 'Left over', least: 0, most: 12, start: 0 }], { order: `You have ${all} sweets. Each box holds ${e}. How many full boxes, and how many left over?`, hint: `What is the biggest number times ${e} that fits in ${all}?`, steps: [`${b} × ${e} = ${b * e}`, `${all} - ${b * e} = ${spare}`, `That is ${b} full boxes and ${spare} left over.`] });
}

function fractionOf(level: Level, rng: Rng): Plan {
  if (level < 3) {
    const d = pick(rng, level === 1 ? [3, 4, 5] : [3, 4, 5, 6, 8]);
    const n = level === 1 ? 1 : until(() => int(rng, 2, d - 1), (k) => hcf(k, d) === 1);
    const size = d * int(rng, 2, Math.floor(MOST_SWEETS / d));
    const one = size / d;
    return mix(size, [one * n, size - one * n], { order: `The box holds ${size} sweets. Make ${n}/${d} of them pink. Make the rest mint.`, hint: `First find 1/${d} of ${size}.`, steps: [`1/${d} of ${size} = ${size} ÷ ${d} = ${one}`, ...(n > 1 ? [`${n}/${d} of ${size} = ${n} × ${one} = ${one * n}`] : []), `Put in ${one * n} pink and ${size - one * n} mint.`] });
  }
  const size = pick(rng, [12, 20, 24, 30, 36, 40]);
  const [p, q] = until(() => {
    const draw = (): [number, number] => { const d = pick(rng, [2, 3, 4, 5, 6, 8]); return [int(rng, 1, d - 1), d]; };
    return [draw(), draw()] as const;
  }, ([[a, b], [c, d]]) => b !== d && hcf(a, b) === 1 && hcf(c, d) === 1 && size % b === 0 && size % d === 0 && a / b + c / d < 1);
  const [a, b] = [(size / p[1]) * p[0], (size / q[1]) * q[0]];
  return mix(size, [a, b, size - a - b], { order: `The box holds ${size} sweets. Make ${p[0]}/${p[1]} of them pink and ${q[0]}/${q[1]} mint. Make the rest lemon.`, hint: `Find 1/${p[1]} of ${size} first.`, steps: [`${p[0]}/${p[1]} of ${size} = ${a}`, `${q[0]}/${q[1]} of ${size} = ${b}`, `${size} - ${a} - ${b} = ${size - a - b} lemon`] });
}

const hcf = (a: number, b: number): number => (b ? hcf(b, a % b) : a);

function percent(level: Level, rng: Rng): Plan {
  const whole = (size: number, p: number): boolean => (size * p) % 100 === 0;
  const build = (size: number, p: number): string => {
    const [tens, five] = [Math.floor(p / 10), p % 10 === 5];
    const sum = [...(tens ? [tens === 1 ? `${size / 10}` : `${tens} × ${size / 10}`] : []), ...(five ? [`${size / 20}`] : [])].join(' + ');
    const all = (size * p) / 100;
    return sum === `${all}` ? `${p}% of ${size} is ${all}.` : `${p}% of ${size} is ${sum} = ${all}.`;
  };
  if (level < 3) {
    const [size, p] = until(() => [pick(rng, level === 1 ? [8, 10, 12, 20, 30, 40] : [20, 40]), pick(rng, level === 1 ? [50, 25, 10] : [5, 15, 20, 30, 35, 40, 60, 70, 75, 80])] as const, ([s, q]) => whole(s, q));
    const n = (size * p) / 100;
    const ways: Record<number, string> = { 50: '50% is one half.', 25: '25% is one quarter.', 10: '10% is one tenth.' };
    return mix(size, [n, size - n], {
      order: `The box holds ${size} sweets. Make ${p}% of them pink. Make the rest mint.`,
      hint: ways[p] ?? `10% of ${size} is ${size / 10}.`,
      steps: level === 1 ? [ways[p]!, `${size} ÷ ${100 / p} = ${n}`, `Put in ${n} pink and ${size - n} mint.`] : [`10% of ${size} is ${size / 10}${p % 10 ? `, so 5% is ${size / 20}` : ''}.`, build(size, p), `Put in ${n} pink and ${size - n} mint.`],
    });
  }
  const [size, p, q] = until(() => [pick(rng, [20, 40]), int(rng, 1, 13) * 5, int(rng, 1, 13) * 5] as const, ([s, x, y]) => x !== y && x + y < 95 && whole(s, x) && whole(s, y) && x % 25 !== 0);
  const [a, b] = [(size * p) / 100, (size * q) / 100];
  return mix(size, [a, b, size - a - b], { order: `The box holds ${size} sweets. Make ${p}% pink and ${q}% mint. Make the rest lemon.`, hint: `10% of ${size} is ${size / 10}, so 5% is ${size / 20}.`, steps: [build(size, p), build(size, q), `${size} - ${a} - ${b} = ${size - a - b} lemon`] });
}

function ratio(level: Level, rng: Rng): Plan {
  if (level < 3) {
    const [a, b, k] = until(() => (level === 1 ? [1, int(rng, 2, 4), int(rng, 2, 6)] : [int(rng, 2, 5), int(rng, 2, 7), int(rng, 2, 6)]) as [number, number, number], ([p, q, m]) => p !== q && hcf(p, q) === 1 && (p + q) * m <= MOST_SWEETS);
    const size = (a + b) * k;
    const order = level === 1 ? `The box holds ${size} sweets. For every 1 pink there are ${b} mint. Fill the box.` : `The box holds ${size} sweets. Mix pink and mint in the ratio ${a}:${b}. Fill the box.`;
    return mix(size, [a * k, b * k], { order, hint: `One set is ${a} pink and ${b} mint. That is ${a + b} sweets.`, steps: [`${size} ÷ ${a + b} = ${k} sets`, `Pink: ${k} × ${a} = ${a * k}`, `Mint: ${k} × ${b} = ${b * k}`] });
  }
  const [a, b, c, k] = until(() => [int(rng, 1, 5), int(rng, 1, 5), int(rng, 1, 5), int(rng, 2, 6)] as const, ([p, q, r, m]) => new Set([p, q, r]).size === 3 && (p + q + r) * m <= MOST_SWEETS);
  const size = (a + b + c) * k;
  return mix(size, [a * k, b * k, c * k], { order: `The box holds ${size} sweets. Mix pink, mint and lemon in the ratio ${a}:${b}:${c}. Fill the box.`, hint: `One set is ${a} + ${b} + ${c} = ${a + b + c} sweets.`, steps: [`${size} ÷ ${a + b + c} = ${k} sets`, `${k} × ${a} = ${a * k} pink, ${k} × ${b} = ${b * k} mint`, `${k} × ${c} = ${c * k} lemon`] });
}

function chance(level: Level, rng: Rng): Plan {
  const [n, d, k] = until(() => [int(rng, 1, 7), pick(rng, [2, 3, 4, 5, 8, 10]), int(rng, 2, 6)] as const, ([x, y, z]) => x < y && hcf(x, y) === 1 && y * z <= MOST_SWEETS && (level === 1 || x > 1 || y > 2));
  const size = d * k;
  const pink = level === 2 ? size - n * k : n * k;
  const box = `The box holds ${size} sweets, pink and mint.`;
  if (level < 3) {
    const order = level === 1 ? `${box} Make the chance of picking a pink one ${n}/${d}.` : `${box} Make the chance of picking one that is not pink ${n}/${d}.`;
    return mix(size, [pink, size - pink], {
      order, hint: level === 1 ? `${n}/${d} of the sweets need to be pink.` : `If ${n}/${d} are not pink, what fraction are pink?`,
      steps: [...(level === 2 ? [`1 - ${n}/${d} = ${d - n}/${d}, so ${d - n}/${d} are pink.`] : []), `${size} ÷ ${d} = ${k}`, `Pink: ${pink / k} × ${k} = ${pink}`, `Mint: ${size} - ${pink} = ${size - pink}`],
    });
  }
  const [a, b, lemon] = until(() => {
    const [p, q] = pick(rng, [[1, 2], [1, 3], [1, 4], [2, 5], [1, 5]] as const);
    return [p, q, int(rng, 2, 8)] as const;
  }, ([p, q, l]) => (3 * l * q) % (q - p) === 0 && (3 * l * q) / (q - p) <= MOST_SWEETS);
  const all = (3 * lemon * b) / (b - a);
  const rest = 3 * lemon;
  return mix(all, [all - rest, 2 * lemon, lemon], {
    order: `The box holds ${all} sweets. Make the chance of picking a pink one ${a}/${b}. Make mint twice as likely as lemon.`,
    hint: `Do the pink ones first. Then split what is left into 3 equal parts.`,
    steps: [`Pink: ${a}/${b} of ${all} = ${all - rest}`, `${all} - ${all - rest} = ${rest}, and ${rest} ÷ 3 = ${lemon}`, `Mint: 2 × ${lemon} = ${2 * lemon}, and lemon: ${lemon}`],
  });
}

const MAKERS: Record<FactorySkill, (level: Level, rng: Rng) => Plan> = { count, bonds, groups, halves, divide, 'fraction-of': fractionOf, percent, chance, ratio };

export const makeBatch = (skill: FactorySkill, level: Level, rng: Rng): Batch => ({ skill, level, ...MAKERS[skill](level, rng) });

export function judgeBatch({ kind, size, sweets: all, knobs, want }: Batch, given: readonly number[]): Verdict {
  if (given.every((n, i) => n === want[i])) return { correct: true, message: 'Packed and ready to go!' };
  if (kind === 'share') {
    const [b, e] = given as [number, number];
    if (knobs[0]!.name === 'Full boxes') return { correct: false, message: b === want[0] ? `${b} full boxes is right. Check how many are left over.` : `Check how many full boxes ${all} sweets make.` };
    const used = b * e;
    return { correct: false, message: used === all ? 'That uses all the sweets. Read the order again.' : `${boxes(b)} of ${e} is ${sweets(used)}. You need ${all}.` };
  }
  const packed = given.reduce((x, y) => x + y, 0);
  if (size !== null && packed !== size) return { correct: false, message: `The box holds ${size}. You have put in ${sweets(packed)}.` };
  const at = given.findIndex((n, i) => n !== want[i]);
  return { correct: false, message: size === null ? `Count the ${knobs[at]!.name.toLowerCase()} sweets again.` : `The box is full, but there ${given[at] === 1 ? 'is' : 'are'} too ${given[at]! < want[at]! ? 'few' : 'many'} ${knobs[at]!.name.toLowerCase()} ones.` };
}
