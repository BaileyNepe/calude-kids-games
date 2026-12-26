import type { Rng } from '../../engine/math';
import { add, compare, decimal, fraction, mul, num, rat, same, type Rat } from '../../maths/rational';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, shuffled, until } from '../pick';

export type Shade = 'pink' | 'blue' | 'yellow' | 'green' | 'purple' | 'orange';
export const SHADES: Record<Shade, number> = { pink: 0xff5fa2, blue: 0x3f9dff, yellow: 0xffd02e, green: 0x3ed27c, purple: 0x9b6bff, orange: 0xff8a3c };

export const BREW = ['pour', 'line-up', 'mix', 'pour', 'spell'] as const;
export type BrewStep = (typeof BREW)[number];
export const STEP_LEVELS = {
  pour: { bonds: [1, 2, 3], sums: [1, 2, 2], 'two-digit': [2, 3, 3], 'fraction-sums': [5, 7, 7], decimals: [5, 6, 6], percent: [6, 7, 9] },
  mix: { count: [1, 1, 2], bonds: [1, 1, 2], groups: [2, 2, 3], times: [4, 4, 7], ratio: [7, 8, 9] },
  'line-up': { count: [1, 1, 2], place: [2, 2, 3], decimals: [5, 6, 6], equivalent: [5, 6, 6], swap: [6, 7, 9] },
} satisfies Record<Exclude<BrewStep, 'spell'>, GameLevels>;

interface Shared {
  level: Level;
  order: string;
  hint: string;
  steps: string[];
}

export interface Pour extends Shared {
  kind: 'pour';
  skill: keyof (typeof STEP_LEVELS)['pour'];
  shade: Shade;
  holds: Rat;
  target: Rat;
  jugs: { size: Rat; label: string }[];
  marks: { at: Rat; label: string }[];
  unit: string;
}

export interface Mix extends Shared {
  kind: 'mix';
  skill: keyof (typeof STEP_LEVELS)['mix'];
  ratio: number[] | null;
  shades: Shade[];
  answer: number[];
  fixed: (number | null)[];
  holds: number;
}

export interface Line extends Shared {
  kind: 'line-up';
  skill: keyof (typeof STEP_LEVELS)['line-up'];
  whole: boolean;
  items: { label: string; value: Rat; shade: Shade }[];
}

export type Recipe = Pour | Mix | Line;

const ALL_SHADES = Object.keys(SHADES) as Shade[];
const sum = (values: Rat[]): Rat => values.reduce(add, rat(0));

export function show(recipe: Pour, value: Rat): string {
  if (recipe.unit === 'cups') return cups(value.n);
  return recipe.unit === 'mL' ? `${decimal(value)} mL` : recipe.skill === 'decimals' ? `${decimal(value)} litres` : value.d === 1 ? `${value.n} litre${value.n === 1 ? '' : 's'}` : `${fraction(value)} litre`;
}

const cups = (n: number): string => `${n} cup${n === 1 ? '' : 's'}`;

function biggestFirst(target: number, jugs: readonly number[]): number[] {
  const picked: number[] = [];
  let left = target;
  for (const jug of jugs) for (; left >= jug; left -= jug) picked.push(jug);
  return picked;
}

const ruler = (holds: number, line: number, label: number): Pour['marks'] =>
  Array.from({ length: holds / line + 1 }, (_, i) => ({ at: rat(i * line), label: (i * line) % label === 0 ? `${i * line}` : '' }));

function pourCups(skill: 'bonds' | 'sums' | 'two-digit', level: Level, rng: Rng, shade: Shade): Pour {
  const plan = (holds: number, sizes: number[], marks: Pour['marks'], target: number, words: Pick<Shared, 'order' | 'hint' | 'steps'>): Pour => ({
    kind: 'pour', skill, level, shade, unit: 'cups', holds: rat(holds), marks, target: rat(target),
    jugs: sizes.map((n) => ({ size: rat(n), label: `${n}` })),
    ...words,
    steps: [...words.steps, `One way to pour it: ${biggestFirst(target, sizes).join(' + ')} = ${target}`],
  });
  const fair = (sizes: number[], n: number): boolean => !sizes.includes(n) && biggestFirst(n, sizes).length <= 8;
  if (skill === 'bonds') {
    const [holds, sizes, marks] = level === 1 ? [10, [5, 2, 1], ruler(10, 1, 5)] : level === 2 ? [20, [10, 5, 2, 1], ruler(20, 1, 5)] : [100, [50, 20, 10, 5], ruler(100, 10, 50)];
    const target = until(() => (level === 3 ? int(rng, 3, 19) * 5 : int(rng, level === 1 ? 3 : 11, holds - 1)), (n) => fair(sizes, n));
    return plan(holds, sizes, marks, target, { order: `Fill the jar to ${cups(target)}.`, hint: 'Start with the biggest jug that fits. Then see how many more you need.', steps: [] });
  }
  const small = skill === 'sums';
  const [holds, sizes, marks] = !small ? [100, [50, 10, 5, 1], ruler(100, 10, 50)] : level === 1 ? [10, [5, 2, 1], ruler(10, 1, 5)] : level === 2 ? [20, [10, 5, 2, 1], ruler(20, 1, 5)] : [50, [20, 10, 5, 1], ruler(50, 5, 10)];
  const part = (): [number, number] => {
    if (!small) return level === 1 ? [int(rng, 11, 69), int(rng, 1, 3) * 10] : [int(rng, 12, 58), int(rng, 12, 39)];
    return level === 1 ? [int(rng, 1, 7), int(rng, 1, 6)] : level === 2 ? [int(rng, 4, 9), int(rng, 3, 9)] : [int(rng, 14, 38), int(rng, 3, 9)];
  };
  const crosses = ([a, b]: [number, number]): boolean => (a % 10) + (b % 10) >= 10;
  const [a, b] = until(part, (p) => p[0] + p[1] < holds && fair(sizes, p[0] + p[1]) && (small ? level === 1 || crosses(p) : level === 1 ? p[0] % 10 !== 0 : crosses(p) === (level === 3)));
  return plan(holds, sizes, marks, a + b, { order: `The potion needs ${cups(a)}, and then ${b} more. Fill the jar to match.`, hint: `Work out ${a} + ${b} first.`, steps: [`${a} + ${b} = ${a + b}`] });
}

function poured(jugs: Rat[], holds: Rat, least: number, most: number, rng: Rng, plain: (v: Rat) => boolean): Rat[] {
  return until(
    () => Array.from({ length: int(rng, least, most) }, () => pick(rng, jugs)).sort((a, b) => compare(b, a)),
    (picked) => compare(sum(picked), holds) < 0 && new Set(picked.map(num)).size > 1 && !jugs.some((j) => same(j, sum(picked))) && plain(sum(picked)),
  );
}

export function makePour(skill: Pour['skill'], level: Level, rng: Rng): Pour {
  const shade = pick(rng, ALL_SHADES);
  if (skill === 'bonds' || skill === 'sums' || skill === 'two-digit') return pourCups(skill, level, rng, shade);
  const base = { kind: 'pour' as const, skill, level, shade };
  if (skill === 'percent') {
    const holds = pick(rng, level === 1 ? [200, 400] : level === 2 ? [200, 400, 600] : [300, 400, 500]);
    const jugs = [100, 50, 20, 10].map((n) => ({ size: rat(n), label: `${n} mL` }));
    const marks = [{ at: rat(holds), label: `${holds} mL` }, { at: rat(0), label: '0' }];
    if (level === 3) {
      const [from, share] = until(() => [int(rng, 5, 20) * 20, pick(rng, [5, 10, 15, 20, 25, 30])] as const, ([f, s]) => f * (1 + s / 100) <= holds - 10 && Number.isInteger((f * s) / 1000) && f * (1 - s / 100) > 60);
      const more = rng() < 0.5;
      const change = (from * share) / 100;
      const target = more ? from + change : from - change;
      return { ...base, unit: 'mL', holds: rat(holds), jugs, marks, target: rat(target), order: `The old recipe says ${from} mL. This cat needs ${share}% ${more ? 'more' : 'less'}.`, hint: `Find ${share}% of ${from} first.`, steps: [`${share}% of ${from} = ${change}`, `${from} ${more ? '+' : '-'} ${change} = ${target}`, `Pour ${target} mL.`] };
    }
    const share = until(() => (level === 1 ? pick(rng, [10, 20, 25, 50, 75]) : int(rng, 3, 19) * 5), (s) => Number.isInteger((holds * s) / 1000) && (holds * s) / 100 > 20 && ![100, 50, 20, 10].includes((holds * s) / 100));
    const target = (holds * share) / 100;
    return { ...base, unit: 'mL', holds: rat(holds), jugs, marks, target: rat(target), order: `The jar holds ${holds} mL. Fill it to ${share}%.`, hint: `10% of ${holds} is ${holds / 10}.`, steps: [`10% of ${holds} = ${holds / 10}`, `${share}% of ${holds} = ${target}`, `Pour ${target} mL.`] };
  }
  if (skill === 'decimals') {
    const sizes = level === 1 ? [rat(1, 2), rat(1, 5), rat(1, 10)] : level === 2 ? [rat(1, 2), rat(1, 5), rat(1, 20), rat(1, 100)] : [rat(1, 2), rat(1, 4), rat(1, 8), rat(1, 20)];
    const holds = level === 3 ? rat(1) : rat(2);
    const picked = poured(sizes, holds, 3, level === 3 ? 4 : 5, rng, () => true);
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

const lots = (n: number): string => (n === 2 ? 'twice' : `${n} times`);

type Drops = Pick<Mix, 'answer' | 'fixed' | 'order' | 'hint' | 'steps'>;
const dropCount = (level: Level): number => (level < 3 ? 2 : 3);

function countDrops(level: Level, rng: Rng, [a, b, c]: Shade[]): Drops {
  const most = level === 1 ? 5 : level === 2 ? 9 : 10;
  const answer = until(() => Array.from({ length: dropCount(level) }, () => int(rng, 1, most)), (all) => new Set(all).size === all.length);
  return {
    answer,
    fixed: answer.map(() => null),
    order: `Mix ${answer[0]} drops of ${a}${c ? ',' : ' and'} ${answer[1]} of ${b}${c ? ` and ${answer[2]} of ${c}` : ''}.`.replace(/\b1 drops\b/, '1 drop'),
    hint: 'Do one colour at a time.',
    steps: [a!, b!, ...(c ? [c] : [])].map((shade, i) => `${shade}: ${answer[i]}`),
  };
}

function restOfDrops(level: Level, rng: Rng, [a, b]: Shade[]): Drops {
  const total = level === 1 ? 5 : level === 2 ? 10 : 20;
  const have = int(rng, 1, total - 1);
  return {
    answer: [have, total - have],
    fixed: [have, null],
    order: `There ${have === 1 ? 'is 1 drop' : `are ${have} drops`} of ${a}. Add ${b} to make ${total} drops altogether.`,
    hint: `Start at ${have} and count on to ${total}.`,
    steps: [`${have} and how many more make ${total}?`, `${have} + ${total - have} = ${total}`],
  };
}

function timesDrops(skill: 'groups' | 'times', level: Level, rng: Rng, [a, b, c]: Shade[]): Drops {
  if (level === 3 && skill === 'groups') {
    const each = int(rng, 2, 8);
    return { answer: [each, each, each], fixed: [null, null, null], order: `Share ${each * 3} drops equally between ${a}, ${b} and ${c}.`, hint: `What times 3 makes ${each * 3}?`, steps: [`${each * 3} ÷ 3 = ${each}`, `Put in ${each} drops of each colour.`] };
  }
  if (level === 3) {
    const [small, x, y] = [int(rng, 2, 5), int(rng, 2, 3), int(rng, 2, 3)];
    const parts = 1 + x + x * y;
    return {
      answer: [small, small * x, small * x * y],
      fixed: [null, null, null],
      order: `Use ${lots(x)} as much ${b} as ${a}, and ${lots(y)} as much ${c} as ${b}. Make ${small * parts} drops altogether.`,
      hint: `If ${a} is 1 part, ${b} is ${x} parts. How many parts is ${c}?`,
      steps: [`Parts: 1 + ${x} + ${x * y} = ${parts}`, `One part: ${small * parts} ÷ ${parts} = ${small} drops`, `${b}: ${x} × ${small} = ${small * x} drops`, `${c}: ${x * y} × ${small} = ${small * x * y} drops`],
    };
  }
  const have = skill === 'groups' ? int(rng, 2, 6) : int(rng, 3, 9);
  const by = skill === 'groups' ? (level === 1 ? 2 : pick(rng, [2, 5, 10])) : level === 1 ? int(rng, 3, 5) : int(rng, 6, 9);
  return {
    answer: [have, have * by],
    fixed: [have, null],
    order: `There are ${have} drops of ${a}. Add ${lots(by)} as many drops of ${b}.`,
    hint: by === 2 ? `Double ${have}.` : `That is ${by} lots of ${have}.`,
    steps: [`${by} × ${have} = ${have * by}`, `Put in ${have * by} drops of ${b}.`],
  };
}

export function makeMix(skill: Mix['skill'], level: Level, rng: Rng): Mix {
  if (skill === 'ratio') return mixRatio(level, rng);
  const shades = shuffled(rng, ALL_SHADES).slice(0, skill === 'bonds' ? 2 : dropCount(level));
  const plan = skill === 'count' ? countDrops(level, rng, shades) : skill === 'bonds' ? restOfDrops(level, rng, shades) : timesDrops(skill, level, rng, shades);
  return { kind: 'mix', skill, level, shades, ratio: null, holds: plan.answer.reduce((a, b) => a + b, 0), ...plan };
}

function mixRatio(level: Level, rng: Rng): Mix {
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
      order: `Mix ${names} in the ratio ${ratio.join(':')}. There are already ${answer[given]} drops of ${shades[given]}.`,
      hint: `${answer[given]} drops make ${ratio[given]} parts. How big is one part?`,
      steps: [`One part: ${answer[given]} ÷ ${ratio[given]} = ${each} drops`, ...shades.flatMap((s, i) => (i === given ? [] : [`${s}: ${ratio[i]} × ${each} = ${answer[i]} drops`]))],
    };
  }
  return {
    ...base,
    fixed: answer.map(() => null),
    order: `Mix ${names} in the ratio ${ratio.join(':')}. Use ${holds} drops altogether.`,
    hint: `How many equal parts are there altogether?`,
    steps: [`${ratio.join(' + ')} = ${parts} parts`, `One part: ${holds} ÷ ${parts} = ${each} drops`, ...shades.map((s, i) => `${s}: ${ratio[i]} × ${each} = ${answer[i]} drops`)],
  };
}

function lineUpWhole(skill: 'count' | 'place', level: Level, rng: Rng): Line {
  const count = skill === 'count' && level === 1 ? 3 : 4;
  const most = skill === 'count' ? [10, 20, 50][level - 1]! : [60, 100, 999][level - 1]!;
  const least = skill === 'count' ? 1 : level === 3 ? 101 : 11;
  const values = until(
    () => {
      const first = int(rng, least, most);
      const swapped = skill === 'place' ? Number([...`${first}`].reverse().join('')) : int(rng, least, most);
      return shuffled(rng, [first, swapped, ...Array.from({ length: count - 2 }, () => int(rng, least, most))]);
    },
    (all) => new Set(all).size === count && all.every((n) => n >= least && n <= most) && all.some((n, i) => i > 0 && n < all[i - 1]!),
  );
  const shades = shuffled(rng, ALL_SHADES);
  const start = Math.min(...values);
  return {
    kind: 'line-up', skill, level, whole: true,
    items: values.map((n, i) => ({ value: rat(n), label: `${n}`, shade: shades[i]! })),
    order: 'Put the bottles in order, smallest number first.',
    hint: skill === 'count' ? 'Which number comes first when you count?' : `Look at the ${level === 3 ? 'hundreds' : 'tens'} first.`,
    steps: [`The smallest is ${start}.`, `In order: ${[...values].sort((a, b) => a - b).join(', ')}`],
  };
}

export function makeLineUp(skill: Line['skill'], level: Level, rng: Rng): Line {
  if (skill === 'count' || skill === 'place') return lineUpWhole(skill, level, rng);
  const count = level === 1 ? 4 : 5;
  const value = (): Rat => {
    if (skill === 'decimals') return level === 1 ? rat(int(rng, 1, 19), pick(rng, [10, 20])) : rat(int(rng, 1, 199), pick(rng, [10, 100, 200]));
    const d = skill === 'equivalent' && level === 1 ? pick(rng, [2, 4, 8]) : skill === 'swap' ? pick(rng, [2, 4, 5, 10, 20, 25]) : pick(rng, level === 2 ? [2, 3, 4, 6, 8, 12] : [3, 5, 6, 7, 8, 9, 10, 12]);
    return rat(skill === 'swap' && level === 3 ? until(() => int(rng, 1, 2 * d - 1), (n) => n !== d) : int(rng, 1, d - 1), d);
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
    whole: false,
    items: compare(items[0]!.value, items[1]!.value) < 0 && items.every((x, i) => i === 0 || compare(items[i - 1]!.value, x.value) < 0) ? [...items].reverse() : items,
    order: 'Put the bottles in order, weakest to strongest.',
    hint: skill === 'decimals' ? 'Compare the tenths first, then the hundredths.' : skill === 'swap' ? 'Turn them all into decimals.' : 'Compare each one with a half.',
    steps: [skill === 'decimals' ? 'Give them all the same number of decimal places.' : 'As decimals:', sorted.map((s) => `${s.label === decimal(s.value) ? '' : `${s.label} = `}${num(s.value).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}`).join(', ')],
  };
}

export function judgePour(recipe: Pour, level: Rat): { correct: boolean; message: string } {
  const gap = compare(level, recipe.target);
  if (gap === 0) return { correct: true, message: 'Perfect pour!' };
  return { correct: false, message: `The jar has ${show(recipe, level)}. That is too ${gap > 0 ? 'much' : 'little'}.` };
}

export function judgeMix(recipe: Mix, drops: number[]): { correct: boolean; message: string } {
  if (drops.every((n, i) => n === recipe.answer[i])) return { correct: true, message: 'The colour is just right!' };
  const { ratio } = recipe;
  if (!ratio) {
    const off = drops.findIndex((n, i) => n !== recipe.answer[i]);
    return { correct: false, message: `There ${drops[off] === 1 ? 'is' : 'are'} ${drops[off]} ${recipe.shades[off]}. It needs ${drops[off]! < recipe.answer[off]! ? 'more' : 'fewer'}.` };
  }
  const total = drops.reduce((a, b) => a + b, 0);
  const inRatio = drops.every((n, i) => n * ratio[0]! === drops[0]! * ratio[i]!) && total > 0;
  if (inRatio) return { correct: false, message: `The ratio is right, but that is ${total} drops, not ${recipe.holds}.` };
  if (total === recipe.holds && drops.length === 2 && drops[0] === recipe.answer[1]) return { correct: false, message: 'Those are swapped. The first number goes with the first colour.' };
  return { correct: false, message: total === recipe.holds ? 'The total is right, but the parts are not in the ratio.' : `That is ${total} drops, and they are not in the ratio yet.` };
}

export function judgeLineUp(recipe: Line, order: number[]): { correct: boolean; message: string } {
  const bad = order.findIndex((at, i) => i > 0 && compare(recipe.items[order[i - 1]!]!.value, recipe.items[at]!.value) > 0);
  if (bad < 0) return { correct: true, message: 'Perfectly in order!' };
  return { correct: false, message: `${recipe.items[order[bad - 1]!]!.label} is ${recipe.whole ? 'more' : 'stronger'} than ${recipe.items[order[bad]!]!.label}.` };
}
