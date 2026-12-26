import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const BED_LEVELS = {
  count: [1, 1],
  groups: [1, 2, 3],
  times: [4, 4],
  divide: [4, 4, 5],
  area: [3, 7, 7],
  powers: [6],
  equations: [8, 8, 9],
  similar: [8, 10, 10],
  quadratics: [10],
} satisfies GameLevels;
export type BedSkill = keyof typeof BED_LEVELS;
export const MOST = 12;

interface Rule {
  ok: (rows: number, each: number) => boolean;
  say: (rows: number, each: number) => string;
}

export interface Bed extends Puzzle {
  skill: BedSkill;
  rows: number;
  each: number;
  fixedRows: number | null;
  rules: Rule[];
}

type Plan = Pick<Bed, 'rows' | 'each' | 'rules' | 'order' | 'hint' | 'steps'> & { fixedRows?: number };

const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const total = (want: number): Rule => ({
  ok: (r, e) => r * e === want,
  say: (r, e) => `That is ${many(r * e, 'flower')}. You need ${r * e < want ? 'more' : 'fewer'}.`,
});
const rowsAre = (want: number): Rule => ({ ok: (r) => r === want, say: (r) => `There ${r === 1 ? 'is' : 'are'} ${many(r, 'row')}. It should be ${want}.` });
const eachIs = (want: number): Rule => ({ ok: (_, e) => e === want, say: (_, e) => `Each row has ${e}. It should be ${want}.` });
const square = (r: number, e: number): string => `${r} × ${e} = ${r * e}`;

function count(level: Level, rng: Rng): Plan {
  const n = level === 1 ? int(rng, 3, 7) : int(rng, 6, MOST);
  return { rows: 1, each: n, fixedRows: 1, rules: [total(n)], order: `Plant ${n} flowers.`, hint: 'Count them as they pop up.', steps: [`Count from 1 to ${n}.`] };
}

function groups(level: Level, rng: Rng): Plan {
  const [r, e] = until(() => [int(rng, 2, 5), pick(rng, level === 1 ? [2, 3, 4, 5] : level === 2 ? [2, 5, 10] : [2, 3, 4, 5])] as const, ([a, b]) => a !== b);
  if (level === 1) return { rows: r, each: e, rules: [rowsAre(r), eachIs(e)], order: `Plant ${r} rows. Put ${e} flowers in each row.`, hint: 'Set the rows first.', steps: [`${r} rows of ${e} is ${r * e} flowers.`] };
  if (level === 2) return { rows: r, each: e, rules: [eachIs(e), total(r * e)], order: `Plant ${r * e} flowers. Put ${e} in each row.`, hint: `Count in ${e}s until you get to ${r * e}.`, steps: [`${Array.from({ length: r }, (_, i) => (i + 1) * e).join(', ')}`, `That is ${r} rows.`] };
  return { rows: r, each: e, rules: [rowsAre(r), total(r * e)], order: `Share ${r * e} flowers equally into ${r} rows.`, hint: `What times ${r} makes ${r * e}?`, steps: [`${r * e} ÷ ${r} = ${e}`, `Put ${e} in each row.`] };
}

function powers(_: Level, rng: Rng): Plan {
  const n = int(rng, 4, 11);
  return { rows: n, each: n, rules: [total(n * n), { ok: (r, e) => r === e, say: (r, e) => `There are ${many(r, 'row')} but ${e} in each. Make them the same.` }], order: `Plant ${n * n} flowers in a square. Use as many rows as there are flowers in each row.`, hint: `Which number times itself makes ${n * n}?`, steps: [square(n, n), `Use ${n} rows of ${n}.`] };
}

function times(level: Level, rng: Rng): Plan {
  const [r, e] = until(() => (level === 1 ? [int(rng, 3, 6), int(rng, 3, 8)] : [int(rng, 6, 9), int(rng, 6, 9)]) as [number, number], ([a, b]) => a !== b);
  return { rows: r, each: e, rules: [eachIs(e), total(r * e)], order: `Plant ${r * e} flowers with ${e} in each row.`, hint: `Which number times ${e} makes ${r * e}?`, steps: [square(r, e), `Use ${r} rows.`] };
}

function divide(level: Level, rng: Rng): Plan {
  if (level === 3) {
    const [r, e] = [int(rng, 4, 9), int(rng, 5, 11)];
    const spare = int(rng, 1, r - 1);
    const have = r * e + spare;
    return {
      rows: r, each: e,
      rules: [rowsAre(r), { ok: (_, x) => x <= e, say: (_, x) => `That needs ${r * x} flowers. You only have ${have}.` }, { ok: (_, x) => x >= e, say: () => 'You have enough left to make every row longer.' }],
      order: `You have ${have} flowers. Make ${r} equal rows, as long as you can.`,
      hint: `What is the biggest number times ${r} that fits in ${have}?`,
      steps: [`${r} × ${e} = ${r * e}`, `${have} - ${r * e} = ${spare} left over`, `Put ${e} in each row.`],
    };
  }
  const [r, e] = until(() => (level === 1 ? [int(rng, 3, 6), int(rng, 4, 9)] : [int(rng, 6, 9), int(rng, 6, 12)]) as [number, number], ([a, b]) => a !== b);
  return { rows: r, each: e, rules: [rowsAre(r), total(r * e)], order: `Share ${r * e} flowers equally into ${r} rows.`, hint: `What is ${r * e} ÷ ${r}?`, steps: [`${r * e} ÷ ${r} = ${e}`, `Check: ${square(r, e)}`] };
}

function area(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const [r, e] = until(() => [int(rng, 2, 5), int(rng, 3, 8)] as const, ([a, b]) => a !== b);
    return { rows: r, each: e, rules: [rowsAre(r), total(r * e)].map((rule, i) => (i ? { ok: rule.ok, say: (a: number, b: number) => `The area is ${a * b} squares. It should be ${r * e}.` } : rule)), order: `Each flower fills 1 square. Make a bed with ${r} rows and an area of ${r * e} squares.`, hint: 'Area is rows times the number in each row.', steps: [`${r * e} ÷ ${r} = ${e}`, `Put ${e} in each row.`] };
  }
  const biggest = level === 3 && rng() < 0.4;
  const [r, e] = biggest ? (([n]) => [n!, n!] as const)([int(rng, 4, 9)]) : until(() => (level === 2 ? [int(rng, 2, 6), int(rng, 3, 9)] : [int(rng, 4, 9), int(rng, 5, 12)]) as [number, number], ([a, b]) => a < b);
  const around = 2 * (r + e);
  const edge: Rule = { ok: (a, b) => 2 * (a + b) === around, say: (a, b) => `The perimeter is ${2 * (a + b)} m. It should be ${around} m.` };
  if (biggest) {
    return { rows: r, each: e, rules: [edge, { ok: (a, b) => a * b === r * e, say: (a, b) => `The area is ${a * b} m². It can be bigger with the same perimeter.` }], order: `Each flower fills 1 square metre. The perimeter must be ${around} m. Make the area as big as you can.`, hint: `The two sides add up to ${around / 2}. Try a few pairs.`, steps: [`Two sides add up to ${around / 2}.`, `${r} × ${e} = ${r * e} is the biggest.`] };
  }
  return {
    rows: r, each: e,
    rules: [{ ok: (a, b) => a * b === r * e, say: (a, b) => `The area is ${a * b} m². It should be ${r * e} m².` }, edge],
    order: `Each flower fills 1 square metre. Make a bed with an area of ${r * e} m² and a perimeter of ${around} m.`,
    hint: `The two sides add up to ${around / 2} and multiply to ${r * e}.`,
    steps: [`Half of ${around} is ${around / 2}, so the two sides add up to ${around / 2}.`, `${r} + ${e} = ${around / 2} and ${square(r, e)}`],
  };
}

function equations(level: Level, rng: Rng): Plan {
  const plan = (r: number, e: number, link: string, sum: string, rule: Rule['ok']): Plan => ({
    rows: r, each: e,
    rules: [{ ok: rule, say: (a, b) => `There are ${many(a, 'row')} with ${b} in each. That does not fit the clue.` }, total(r * e)],
    order: `Plant ${r * e} flowers. ${link}`,
    hint: `Call the number of rows n. Then each row has ${sum}.`,
    steps: [`n × (${sum}) = ${r * e}`, `Try n = ${r}: ${square(r, e)}`],
  });
  if (level === 1) {
    const [r, more] = until(() => [int(rng, 2, 8), int(rng, 1, 4)] as const, ([a, b]) => a + b <= MOST);
    return plan(r, r + more, `Each row has ${more} more ${more === 1 ? 'flower' : 'flowers'} than there are rows.`, `n + ${more}`, (a, b) => b === a + more);
  }
  if (level === 2) {
    const [r, by] = until(() => [int(rng, 2, 6), int(rng, 2, 4)] as const, ([a, b]) => a * b <= MOST);
    return plan(r, r * by, `Each row has ${by === 2 ? 'twice' : `${by} times`} as many flowers as there are rows.`, `${by}n`, (a, b) => b === a * by);
  }
  const [r, less] = until(() => [int(rng, 4, 7), int(rng, 1, 3)] as const, ([a, b]) => 2 * a - b <= MOST);
  return plan(r, 2 * r - less, `Double the number of rows, then take away ${less}. That is how many go in each row.`, `2n - ${less}`, (a, b) => b === 2 * a - less);
}

function similar(level: Level, rng: Rng): Plan {
  const [a, b, k] = until(() => [int(rng, 1, 6), int(rng, 2, 6), pick(rng, level === 1 ? [2, 3, 4] : level === 2 ? [1.5, 2, 2.5, 3] : [2, 3])] as const, ([x, y, z]) => x < y && y * z <= MOST && Number.isInteger(x * z) && Number.isInteger(y * z));
  const [r, e] = [a * k, b * k];
  const small = `A bed has ${many(a, 'row')} with ${b} in each.`;
  if (level === 1) return { rows: r, each: e, rules: [rowsAre(r), eachIs(e)], order: `${small} Plant an enlarged copy with a scale factor of ${k}.`, hint: `Every length gets ${k} times as long.`, steps: [`Rows: ${square(a, k)}`, `In each row: ${square(b, k)}`] };
  if (level === 2) return { rows: r, each: e, rules: [eachIs(e), rowsAre(r)], order: `${small} Plant a similar bed with ${e} in each row.`, hint: `How many times bigger is ${e} than ${b}?`, steps: [`${e} ÷ ${b} = ${k}, so the scale factor is ${k}.`, `Rows: ${square(a, k)}`] };
  return {
    rows: r, each: e, rules: [total(r * e), { ok: (x, y) => x * b === y * a, say: (x, y) => `${many(x, 'row')} of ${y} is not the same shape as ${many(a, 'row')} of ${b}.` }],
    order: `${small} Plant a similar bed with ${k * k} times the area.`, hint: `If every side is 2 times as long, the area is 4 times as big. What makes it ${k * k} times?`,
    steps: [`√${k * k} = ${k}, so the scale factor is ${k}.`, `Rows: ${square(a, k)}, and in each row: ${square(b, k)}`],
  };
}

function quadratics(_: Level, rng: Rng): Plan {
  const [p, q, n] = until(() => [int(rng, 1, 5), int(rng, 2, 7), int(rng, 2, 7)] as const, ([x, y, z]) => x < y && z + y <= MOST);
  const [r, e] = [n + p, n + q];
  return {
    rows: r, each: e,
    rules: [{ ok: (a, b) => b - a === q - p, say: (a, b) => `There are ${many(a, 'row')} with ${b} in each. Each row needs ${q - p} more than the number of rows.` }, total(r * e)],
    order: `Plant ${r * e} flowers. Make n + ${p} rows, with n + ${q} flowers in each.`,
    hint: `Each row has ${q - p} more ${q - p === 1 ? 'flower' : 'flowers'} than there are rows. Which two numbers like that multiply to ${r * e}?`,
    steps: [`(n + ${p})(n + ${q}) = ${r * e}`, `${square(r, e)}, so n = ${n}`],
  };
}

const MAKERS: Record<BedSkill, (level: Level, rng: Rng) => Plan> = { count, groups, times, divide, area, powers, equations, similar, quadratics };

export const makeBedPlan = (skill: BedSkill, level: Level, rng: Rng): Bed => ({ skill, level, fixedRows: null, ...MAKERS[skill](level, rng) });

export function judgeBed(bed: Bed, rows: number, each: number): Verdict {
  const broken = bed.rules.find((rule) => !rule.ok(rows, each));
  return broken ? { correct: false, message: broken.say(rows, each) } : { correct: true, message: 'Look at them grow!' };
}
