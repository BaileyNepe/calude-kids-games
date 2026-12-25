import type { Rng } from '../../engine/math';
import { add, compare, decimal, fraction, mul, num, rat, same, type Rat } from '../../maths/rational';
import type { Level } from '../../maths/types';
import { int, pick, shuffled, until } from '../pick';

export type Shade = 'pink' | 'blue' | 'yellow' | 'green' | 'purple' | 'orange';
export const SHADES: Record<Shade, number> = { pink: 0xff5fa2, blue: 0x3f9dff, yellow: 0xffd02e, green: 0x3ed27c, purple: 0x9b6bff, orange: 0xff8a3c };

interface Shared {
  level: Level;
  order: string;
  hint: string;
  steps: string[];
}

export interface Pour extends Shared {
  kind: 'pour';
  skill: 'fraction-sums' | 'decimals' | 'percent';
  shade: Shade;
  holds: Rat;
  target: Rat;
  jugs: { size: Rat; label: string }[];
  marks: { at: Rat; label: string }[];
  unit: string;
}

export interface Mix extends Shared {
  kind: 'mix';
  skill: 'ratio';
  ratio: number[];
  shades: Shade[];
  answer: number[];
  fixed: (number | null)[];
  holds: number;
}

export interface Line extends Shared {
  kind: 'line-up';
  skill: 'decimals' | 'equivalent' | 'percent';
  items: { label: string; value: Rat; shade: Shade }[];
}

export type Recipe = Pour | Mix | Line;

const ALL_SHADES = Object.keys(SHADES) as Shade[];
const sum = (values: Rat[]): Rat => values.reduce(add, rat(0));

export function show(recipe: Pour, value: Rat): string {
  return recipe.unit === 'ml' ? `${decimal(value)} ml` : recipe.skill === 'decimals' ? `${decimal(value)} litres` : value.d === 1 ? `${value.n} litre${value.n === 1 ? '' : 's'}` : `${fraction(value)} litre`;
}

function poured(jugs: Rat[], holds: Rat, least: number, most: number, rng: Rng, plain: (v: Rat) => boolean): Rat[] {
  return until(
    () => Array.from({ length: int(rng, least, most) }, () => pick(rng, jugs)).sort((a, b) => compare(b, a)),
    (picked) => compare(sum(picked), holds) < 0 && new Set(picked.map(num)).size > 1 && !jugs.some((j) => same(j, sum(picked))) && plain(sum(picked)),
  );
}

export function makePour(skill: Pour['skill'], level: Level, rng: Rng): Pour {
  const shade = pick(rng, ALL_SHADES);
  const base = { kind: 'pour' as const, skill, level, shade };
  if (skill === 'percent') {
    const holds = pick(rng, level === 1 ? [200, 400] : level === 2 ? [200, 400, 600] : [300, 400, 500]);
    const jugs = [100, 50, 20, 10].map((n) => ({ size: rat(n), label: `${n} ml` }));
    const marks = [{ at: rat(holds), label: `${holds} ml` }, { at: rat(0), label: '0' }];
    if (level === 3) {
      const [from, share] = until(() => [int(rng, 5, 20) * 20, pick(rng, [5, 10, 15, 20, 25, 30])] as const, ([f, s]) => f * (1 + s / 100) <= holds - 10 && Number.isInteger((f * s) / 1000) && f * (1 - s / 100) > 60);
      const more = rng() < 0.5;
      const change = (from * share) / 100;
      const target = more ? from + change : from - change;
      return { ...base, unit: 'ml', holds: rat(holds), jugs, marks, target: rat(target), order: `The old recipe says ${from} ml. This cat needs ${share}% ${more ? 'more' : 'less'}.`, hint: `Find ${share}% of ${from} first.`, steps: [`${share}% of ${from} = ${change}`, `${from} ${more ? '+' : '-'} ${change} = ${target}`, `Pour ${target} ml.`] };
    }
    const share = until(() => (level === 1 ? pick(rng, [10, 20, 25, 50, 75]) : int(rng, 3, 19) * 5), (s) => Number.isInteger((holds * s) / 1000) && (holds * s) / 100 > 20 && ![100, 50, 20, 10].includes((holds * s) / 100));
    const target = (holds * share) / 100;
    return { ...base, unit: 'ml', holds: rat(holds), jugs, marks, target: rat(target), order: `The jar holds ${holds} ml. Fill it to ${share}%.`, hint: `10% of ${holds} is ${holds / 10}.`, steps: [`10% of ${holds} = ${holds / 10}`, `${share}% of ${holds} = ${target}`, `Pour ${target} ml.`] };
  }
  if (skill === 'decimals') {
    const sizes = level === 1 ? [rat(1, 2), rat(1, 5), rat(1, 10)] : level === 2 ? [rat(1, 2), rat(1, 5), rat(1, 20), rat(1, 100)] : [rat(1, 4), rat(1, 8), rat(1, 20), rat(1, 200)];
    const holds = level === 3 ? rat(1) : rat(2);
    const picked = poured(sizes, holds, level === 1 ? 3 : 3, level === 1 ? 5 : 6, rng, () => true);
    const target = sum(picked);
    return { ...base, unit: 'litres', holds, target, jugs: sizes.map((size) => ({ size, label: `${decimal(size)}` })), marks: marksFor(holds, 2, decimal), order: `Fill the jar to exactly ${decimal(target)} litres.`, hint: 'Pour the biggest jug that still fits, then see what is left.', steps: addUp(picked, decimal) };
  }
  const sizes = level === 1 ? [rat(1, 2), rat(1, 4), rat(1, 8)] : level === 2 ? [rat(1, 2), rat(1, 3), rat(1, 6), rat(1, 12)] : [rat(1, 3), rat(1, 4), rat(1, 5), rat(1, 60)];
  const holds = rat(1);
  const picked = level === 3 ? [...until(() => shuffled(rng, sizes.slice(0, 3)).slice(0, 2), () => true)].sort((a, b) => compare(b, a)) : poured(sizes, holds, 2, 4, rng, (v) => v.d > 2);
  const target = sum(picked);
  return { ...base, unit: 'litre', holds, target, jugs: sizes.map((size) => ({ size, label: fraction(size) })), marks: marksFor(holds, 2, fraction), order: `Fill the jar to exactly ${fraction(target)} of a litre.`, hint: 'Which jugs can you write with the same bottom number?', steps: addUp(picked, fraction) };
}

const marksFor = (holds: Rat, parts: number, write: (v: Rat) => string): Pour['marks'] =>
  Array.from({ length: parts + 1 }, (_, i) => ({ at: mul(holds, rat(i, parts)), label: write(mul(holds, rat(i, parts))) }));

function addUp(picked: Rat[], write: (v: Rat) => string): string[] {
  const steps = [`One way: ${picked.map(write).join(' + ')}`];
  let total = picked[0]!;
  for (const next of picked.slice(1)) {
    steps.push(`${write(total)} + ${write(next)} = ${write(add(total, next))}`);
    total = add(total, next);
  }
  return steps;
}

function gcdAll(values: number[]): number {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  return values.reduce(gcd);
}

export function makeMix(level: Level, rng: Rng): Mix {
  const count = level === 3 ? 3 : 2;
  const shades = shuffled(rng, ALL_SHADES).slice(0, count);
  const ratio = until(() => Array.from({ length: count }, () => int(rng, 1, level === 1 ? 4 : 7)), (r) => new Set(r).size === count && gcdAll(r) === 1);
  const parts = ratio.reduce((a, b) => a + b, 0);
  const each = int(rng, 2, level === 1 ? 4 : level === 2 ? 6 : 4);
  const answer = ratio.map((r) => r * each);
  const holds = parts * each;
  const names = shades.join(' to ');
  const base = { kind: 'mix' as const, skill: 'ratio' as const, level, ratio, shades, answer, holds };
  if (level > 1 && rng() < 0.5) {
    const given = int(rng, 0, count - 1);
    return {
      ...base,
      fixed: answer.map((n, i) => (i === given ? n : null)),
      order: `Mix ${names} in the ratio ${ratio.join(' : ')}. There are already ${answer[given]} drops of ${shades[given]}.`,
      hint: `${answer[given]} drops make ${ratio[given]} parts. How big is one part?`,
      steps: [`One part: ${answer[given]} ÷ ${ratio[given]} = ${each} drops`, ...shades.flatMap((s, i) => (i === given ? [] : [`${s}: ${ratio[i]} × ${each} = ${answer[i]} drops`]))],
    };
  }
  return {
    ...base,
    fixed: answer.map(() => null),
    order: `Mix ${names} in the ratio ${ratio.join(' : ')}. Use ${holds} drops altogether.`,
    hint: `How many equal parts are there altogether?`,
    steps: [`${ratio.join(' + ')} = ${parts} parts`, `One part: ${holds} ÷ ${parts} = ${each} drops`, ...shades.map((s, i) => `${s}: ${ratio[i]} × ${each} = ${answer[i]} drops`)],
  };
}

export function makeLineUp(skill: Line['skill'], level: Level, rng: Rng): Line {
  const count = level === 1 ? 4 : 5;
  const value = (): Rat => {
    if (skill === 'decimals') return level === 1 ? rat(int(rng, 1, 19), pick(rng, [10, 20])) : rat(int(rng, 1, 199), pick(rng, [10, 100, 200]));
    const d = skill === 'equivalent' && level === 1 ? pick(rng, [2, 4, 8]) : skill === 'percent' ? pick(rng, [2, 4, 5, 10, 20, 25]) : pick(rng, level === 2 ? [2, 3, 4, 6, 8, 12] : [3, 5, 6, 7, 8, 9, 10, 12]);
    return rat(int(rng, 1, d - 1), d);
  };
  const values = until(
    () => Array.from({ length: count }, value),
    (all) => {
      const sorted = [...all].map(num).sort((a, b) => a - b);
      return sorted.every((v, i) => v < 2 && (i === 0 || v - sorted[i - 1]! > 0.004)) && (skill !== 'decimals' || new Set(all.map((v) => decimal(v).length)).size > 1);
    },
  );
  const shades = shuffled(rng, ALL_SHADES);
  const items = values.map((v, i) => {
    const style = skill === 'decimals' ? 0 : skill === 'equivalent' ? 1 : i % 3;
    return { value: v, shade: shades[i % shades.length]!, label: style === 0 ? decimal(v) : style === 1 ? fraction(v) : `${decimal(mul(v, rat(100)))}%` };
  });
  const sorted = [...items].sort((a, b) => compare(a.value, b.value));
  return {
    kind: 'line-up',
    skill,
    level,
    items: compare(items[0]!.value, items[1]!.value) < 0 && items.every((x, i) => i === 0 || compare(items[i - 1]!.value, x.value) < 0) ? [...items].reverse() : items,
    order: 'Put the bottles in order, weakest to strongest.',
    hint: skill === 'decimals' ? 'Compare the tenths first, then the hundredths.' : skill === 'percent' ? 'Turn them all into decimals.' : 'Compare each one with a half.',
    steps: [skill === 'decimals' ? 'Give them all the same number of decimal places.' : 'As decimals:', sorted.map((s) => `${s.label === decimal(s.value) ? '' : `${s.label} = `}${num(s.value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}`).join(', ')],
  };
}

export const BREW = ['pour', 'line-up', 'mix', 'pour', 'spell'] as const;
export type BrewStep = (typeof BREW)[number];
export const STEP_SKILLS: Record<Exclude<BrewStep, 'spell'>, readonly string[]> = {
  pour: ['fraction-sums', 'decimals', 'percent'],
  mix: ['ratio'],
  'line-up': ['decimals', 'equivalent', 'percent'],
};

export function judgePour(recipe: Pour, level: Rat): { correct: boolean; message: string } {
  const gap = compare(level, recipe.target);
  if (gap === 0) return { correct: true, message: 'Perfect pour!' };
  return { correct: false, message: `The jar has ${show(recipe, level)}. That is too ${gap > 0 ? 'much' : 'little'}.` };
}

export function judgeMix(recipe: Mix, drops: number[]): { correct: boolean; message: string } {
  if (drops.every((n, i) => n === recipe.answer[i])) return { correct: true, message: 'The colour is just right!' };
  const total = drops.reduce((a, b) => a + b, 0);
  const inRatio = drops.every((n, i) => n * recipe.ratio[0]! === drops[0]! * recipe.ratio[i]!) && total > 0;
  if (inRatio) return { correct: false, message: `The ratio is right, but that is ${total} drops, not ${recipe.holds}.` };
  if (total === recipe.holds && drops.length === 2 && drops[0] === recipe.answer[1]) return { correct: false, message: 'Those are swapped. The first number goes with the first colour.' };
  return { correct: false, message: total === recipe.holds ? 'The total is right, but the parts are not in the ratio.' : `That is ${total} drops, and they are not in the ratio yet.` };
}

export function judgeLineUp(recipe: Line, order: number[]): { correct: boolean; message: string } {
  const bad = order.findIndex((at, i) => i > 0 && compare(recipe.items[order[i - 1]!]!.value, recipe.items[at]!.value) > 0);
  if (bad < 0) return { correct: true, message: 'Perfectly in order!' };
  return { correct: false, message: `${recipe.items[order[bad - 1]!]!.label} is stronger than ${recipe.items[order[bad]!]!.label}.` };
}
