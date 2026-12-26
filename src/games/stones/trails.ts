import type { Rng } from '../../engine/math';
import { sup } from '../../maths/tools';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, shuffled, until } from '../pick';
import type { Puzzle } from '../rounds';

export const STONE_LEVELS = {
  count: [1, 1, 2],
  skip: [1, 2, 3, 4],
  times: [4, 4, 5],
  sequences: [3, 4, 5, 7],
  powers: [6, 9],
  graphs: [8, 9],
  quadratics: [10],
} satisfies GameLevels;
export type StoneSkill = keyof typeof STONE_LEVELS;
export const HOPS = 3;
export const SHOWN = 4;

export interface Trail extends Puzzle {
  skill: StoneSkill;
  shown: number[];
  answers: number[];
  options: number[][];
  rule: string | null;
}

interface Pattern {
  all: number[];
  rule: string;
  hint: string;
  tempting: (next: number, last: number) => number[];
  of?: string;
}

const LENGTH = SHOWN + HOPS;
const evenly = (from: number, by: number): number[] => Array.from({ length: LENGTH }, (_, i) => from + i * by);

function steady(from: number, by: number, rule: string, hint: string): Pattern {
  return { all: evenly(from, by), rule, hint, tempting: (next, last) => [next + Math.sign(by), next - Math.sign(by), next + by, last - by, next + 10, next - 10] };
}

const byRule = (by: number): string => (by > 0 ? `Add ${by} each time.` : `Take away ${-by} each time.`);

function counting(level: Level, rng: Rng): Pattern {
  if (level === 1) return steady(int(rng, 1, 4), 1, 'Count on 1 each time.', 'Say the numbers out loud. What comes next?');
  const back = rng() < 0.5;
  const from = level === 2 ? (back ? int(rng, 10, 20) : int(rng, 7, 13)) : back ? int(rng, 2, 4) * 10 + int(rng, 3, 5) : int(rng, 1, 4) * 10 + int(rng, 5, 7);
  return steady(from, back ? -1 : 1, back ? 'Count back 1 each time.' : 'Count on 1 each time.', back ? 'Count backwards.' : 'What comes after?');
}

function skipping(level: Level, rng: Rng): Pattern {
  const by = level === 1 ? pick(rng, [2, 5, 10]) : level === 2 ? pick(rng, [2, 3, 5, 10]) : level === 3 ? pick(rng, [3, 4]) : pick(rng, [6, 7, 8, 25, 50, 100]);
  const back = level > 1 && rng() < 0.4;
  const start = level === 1 ? 1 : int(rng, 1, 4);
  const from = back ? (start + LENGTH - 1) * by : start * by;
  return steady(from, back ? -by : by, byRule(back ? -by : by), `Look at the jump from one stone to the next. It is always ${by}.`);
}

function tables(level: Level, rng: Rng): Pattern {
  const by = level === 1 ? int(rng, 3, 6) : level === 2 ? int(rng, 6, 9) : pick(rng, [11, 12, 15]);
  const start = level === 1 ? int(rng, 1, 4) : int(rng, 2, 5);
  return steady(start * by, by, `These are numbers in the ${by} times table.`, `Add ${by} to the stone you are on.`);
}

function growing(level: Level, rng: Rng): Pattern {
  if (level === 1) {
    const back = rng() < 0.4;
    const by = pick(rng, [3, 4, 6, 7, 8, 9]);
    return steady(back ? int(rng, by * 6 + 2, 80) : int(rng, 1, 20), back ? -by : by, byRule(back ? -by : by), 'Find the jump between two stones that are side by side.');
  }
  const kind = level === 2 ? pick(rng, ['double', 'triple', 'shrink'] as const) : level === 3 ? 'below' : pick(rng, ['grow', 'squares', 'add-two'] as const);
  switch (kind) {
    case 'double': {
      const from = pick(rng, [1, 2, 3, 5]);
      return { all: Array.from({ length: LENGTH }, (_, i) => from * 2 ** i), rule: 'Double it each time.', hint: 'Adding the same number does not work here. Try multiplying.', tempting: (n, last) => [last + last / 2, n + 2, n - 2, n + 10, n - 10] };
    }
    case 'below': {
      const by = pick(rng, [3, 4, 5, 6]);
      return steady(int(rng, by * 2 + 1, by * 3 + 2), -by, `Take away ${by} each time. It goes below zero.`, 'Keep the same jump when you go past zero.');
    }
    case 'grow': {
      const from = int(rng, 1, 6);
      return { all: Array.from({ length: LENGTH }, (_, i) => from + (i * (i + 1)) / 2), rule: 'The jump grows by 1 each time.', hint: 'Look at the jumps: 1, then 2, then 3.', tempting: (n) => [n - 1, n + 1, n + 2, n - 2] };
    }
    case 'squares': {
      const from = int(rng, 1, 4);
      return { all: Array.from({ length: LENGTH }, (_, i) => (from + i) ** 2), rule: 'These are square numbers.', hint: `${from} × ${from}, then ${from + 1} × ${from + 1}.`, tempting: (n) => [n - 2, n + 2, n - 1, n + 10] };
    }
    case 'add-two': {
      const all = [int(rng, 1, 4), int(rng, 2, 6)];
      while (all.length < LENGTH) all.push(all.at(-1)! + all.at(-2)!);
      return { all, rule: 'Add the last two stones to get the next one.', hint: 'Try adding two stones that are side by side.', tempting: (n, last) => [n + 1, n - 1, last * 2, n + 2, n - 2] };
    }
    case 'triple':
      return { all: Array.from({ length: LENGTH }, (_, i) => 3 ** i), rule: 'Multiply by 3 each time.', hint: 'How many times bigger is each stone?', tempting: (n, last) => [last * 2, last * 4, n - 10, n + 10] };
    case 'shrink': {
      const from = pick(rng, [64, 128, 192]);
      return { all: Array.from({ length: LENGTH }, (_, i) => from / 2 ** i), rule: 'Halve it each time.', hint: 'Each stone is half of the one before.', tempting: (n, last) => [n + 1, n - 1, last - 2, n + 2] };
    }
  }
}

function squaring(level: Level, rng: Rng): Pattern {
  if (level === 1) {
    const from = int(rng, 1, 5);
    return { all: Array.from({ length: LENGTH }, (_, i) => (from + i) ** 2), rule: 'These are square numbers.', hint: `${from} × ${from}, then ${from + 1} × ${from + 1}.`, tempting: (n) => [n - 2, n + 2, n - 1, n + 10] };
  }
  const base = pick(rng, [2, 3]);
  const from = base === 2 ? int(rng, 0, 3) : 0;
  return { all: Array.from({ length: LENGTH }, (_, i) => base ** (from + i)), rule: `These are powers of ${base}, starting at ${base}${sup(from)}.`, hint: `The first stone is ${base}${sup(from)} and the next is ${base}${sup(from + 1)}.`, tempting: (n, last) => [last + base, last * (base + 1), n - 10, n + 10] };
}

const LETTER = ['', 'x', '2x', '3x', '4x', '5x'];
const tail = (c: number): string => (c ? ` ${c < 0 ? '-' : '+'} ${Math.abs(c)}` : '');

function byRuleOf(rule: string, y: (x: number) => number, asks: string, tempting: Pattern['tempting']): Pattern {
  const next = SHOWN + 1;
  return { of: rule, all: Array.from({ length: LENGTH }, (_, i) => y(i + 1)), rule: `Put x = ${next} into ${rule} to get ${y(next)}.`, hint: asks, tempting };
}

function lines(level: Level, rng: Rng): Pattern {
  const m = level === 1 ? int(rng, 2, 5) : -int(rng, 2, 5);
  const c = until(() => int(rng, -6, 9), (n) => n !== 0);
  const rule = `y = ${m < 0 ? '-' : ''}${LETTER[Math.abs(m)]}${tail(c)}`;
  return byRuleOf(rule, (x) => m * x + c, `Start with ${m} × x. Then ${c < 0 ? 'take away' : 'add'} ${Math.abs(c)}.`, (n) => [n + 1, n - 1, n + m, n - c, n + 2]);
}

function curves(_: Level, rng: Rng): Pattern {
  const b = pick(rng, [-4, -3, -2, 0, 1, 2, 3]);
  const c = until(() => int(rng, -5, 6), (n) => b !== 0 || n !== 0);
  const middle = b ? ` ${b < 0 ? '-' : '+'} ${LETTER[Math.abs(b)]}` : '';
  return byRuleOf(`y = x²${middle}${tail(c)}`, (x) => x * x + b * x + c, 'x² means x times x. Work that out first.', (n, last) => [n + 2, n - 2, last + 2, n + 1, n - 1]);
}

const MAKERS: Record<StoneSkill, (level: Level, rng: Rng) => Pattern> = { count: counting, skip: skipping, times: tables, sequences: growing, powers: squaring, graphs: lines, quadratics: curves };
const MAY_GO_BELOW: readonly StoneSkill[] = ['sequences', 'graphs', 'quadratics'];

export const signed = (n: number): string => (n < 0 ? `−${-n}` : `${n}`);
export const ask = (rule: string | null, numbers: readonly number[]): string => (rule ? `The rule is ${rule}. What is y when x is ${numbers.length + 1}?` : `${numbers.join(', ')}, ... Which stone comes next?`);

export function makeTrail(skill: StoneSkill, level: Level, rng: Rng): Trail {
  const { all, rule, hint, tempting, of = null } = until(() => MAKERS[skill](level, rng), (p) => (MAY_GO_BELOW.includes(skill) || p.all.every((n) => n >= 0)) && new Set(p.all).size === LENGTH);
  const answers = all.slice(SHOWN);
  const positive = all.every((n) => n >= 0);
  const options = answers.map((answer, i) => {
    const before = all.slice(0, SHOWN + i);
    const last = before.at(-1)!;
    const wrong = [...new Set([...tempting(answer, last), answer + 3, answer + 4, answer + 5])].filter((n) => Number.isInteger(n) && n !== answer && !before.includes(n) && (n >= 0 || !positive));
    const near = wrong.slice(0, 4);
    return shuffled(rng, [answer, ...shuffled(rng, near).slice(0, 2)]);
  });
  return {
    skill,
    level,
    shown: all.slice(0, SHOWN),
    answers,
    options,
    rule: of,
    order: ask(of, all.slice(0, SHOWN)),
    hint,
    steps: [rule, `The pattern goes ${all.join(', ')}.`],
  };
}

export const judgeHop = (trail: Trail, hop: number, choice: number): boolean => trail.answers[hop] === choice;
