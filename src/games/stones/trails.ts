import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import { int, pick, shuffled, until } from '../pick';
import type { Puzzle } from '../rounds';

export const STONE_SKILLS = ['count', 'skip', 'times', 'sequences'] as const;
export type StoneSkill = (typeof STONE_SKILLS)[number];
export const HOPS = 3;
export const SHOWN = 4;

export interface Trail extends Puzzle {
  skill: StoneSkill;
  shown: number[];
  answers: number[];
  options: number[][];
}

interface Pattern {
  all: number[];
  rule: string;
  hint: string;
  tempting: (next: number, last: number) => number[];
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
  const by = level === 1 ? pick(rng, [2, 5, 10]) : level === 2 ? pick(rng, [2, 3, 5, 10]) : pick(rng, [3, 4, 25, 50]);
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
  const kind = level === 2 ? pick(rng, ['double', 'below', 'grow'] as const) : pick(rng, ['squares', 'add-two', 'triple', 'shrink'] as const);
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

const MAKERS: Record<StoneSkill, (level: Level, rng: Rng) => Pattern> = { count: counting, skip: skipping, times: tables, sequences: growing };

export const signed = (n: number): string => (n < 0 ? `−${-n}` : `${n}`);
export const patternSoFar = (numbers: readonly number[]): string => `${numbers.join(', ')}, ... Which stone comes next?`;

export function makeTrail(skill: StoneSkill, level: Level, rng: Rng): Trail {
  const { all, rule, hint, tempting } = until(() => MAKERS[skill](level, rng), (p) => (skill === 'sequences' || p.all.every((n) => n >= 0)) && new Set(p.all).size === LENGTH);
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
    order: patternSoFar(all.slice(0, SHOWN)),
    hint,
    steps: [rule, `The pattern goes ${all.join(', ')}.`],
  };
}

export const judgeHop = (trail: Trail, hop: number, choice: number): boolean => trail.answers[hop] === choice;
