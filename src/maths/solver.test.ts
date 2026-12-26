import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { answerText, makeQuestion } from './questions';
import { num } from './rational';
import { SKILLS } from './skills';
import type { Level, Picture, Question } from './types';

const LEVELS: Level[] = [1, 2, 3];
const CASES = SKILLS.flatMap((s) => LEVELS.map((level) => ({ id: s.id, level })));

function sample(id: string, level: Level, runs = 500): Question[] {
  const rng = makeRng(id.length * 77 + id.charCodeAt(1) + level);
  return Array.from({ length: runs }, () => makeQuestion(id, level, rng));
}

const add = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const list = (text: string): number[] => text.split(', ').map(Number);
const sum = (text: string): number =>
  Function(`return (${text.replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/([\d.]+)²/g, '($1**2)').replace(/([\d.]+)³/g, '($1**3)').replace(/(\d+)\/(\d+)/g, '($1/$2)').replace(/×/g, '*').replace(/÷/g, '/')})`)() as number;

type Solve = (n: number[], m: RegExpMatchArray) => number;
const FROM_WORDS: readonly [RegExp, Solve][] = [
  [/^(\d+) people need .* holds (\d+)\. How many boats/, ([a, b]) => Math.ceil(a! / b!)],
  [/^A baker has (\d+) buns\. Each bag holds (\d+)\. How many full bags/, ([a, b]) => Math.floor(a! / b!)],
  [/^In ([\d.]+), what is the (\d) worth/, (_, m) => {
    const [text, digit] = [m[1]!, m[2]!];
    const [at, dot] = [text.indexOf(digit), text.indexOf('.')];
    return Number(digit) * 10 ** (at < dot ? dot - at - 1 : dot - at);
  }],
  [/^Round ([\d.]+) to 1 decimal/, ([a]) => Math.round(Math.round(a! * 100) / 10) / 10],
  [/^(\d+)\/(\d+) = \?\/(\d+)$/, ([a, b, c]) => (a! * c!) / b!],
  [/^Write (\d+) (\d+)\/(\d+) as a single/, ([w, a, b]) => w! + a! / b!],
  [/^(\d+)\/(\d+) of a number is (\d+)\./, ([a, b, c]) => (c! * b!) / a!],
  [/^(\d+)\/(\d+) of (\d+)$/, ([a, b, c]) => (c! * a!) / b!],
  [/^(\d+)% of (\d+)$/, ([p, b]) => (p! * b!) / 100],
  [/costs \$(\d+)\. The price goes up by (\d+)%/, ([b, p]) => (b! * (100 + p!)) / 100],
  [/costs \$(\d+)\. It is (\d+)% off/, ([b, p]) => (b! * (100 - p!)) / 100],
  [/uses (\d+) drops? of moonwater for every (\d+) drops of fern oil.*with (\d+) drops/, ([a, b, c]) => (b! * c!) / a!],
  [/^Share (\d+) pearls between Kai and Mira in the ratio (\d+):(\d+)\. How many does (\w+)/, ([t, a, b], m) => (t! * (m[4] === 'Kai' ? a! : b!)) / (a! + b!)],
  [/in the ratio (\d+):(\d+)\. There are (\d+) more gold/, ([a, b, gap]) => (gap! / (a! - b!)) * (a! + b!)],
  [/^A submarine is at (-?\d+) m\. It (rises|sinks) (\d+)/, (_, m) => Number(m[1]) + (m[2] === 'rises' ? 1 : -1) * Number(m[3])],
  [/^If n = (\d+), what is (\d+)n \+ (\d+)/, ([x, a, b]) => a! * x! + b!],
  [/straight line\. One is (\d+)/, ([a]) => 180 - a!],
  [/top angle of (\d+)/, ([a]) => (180 - a!) / 2],
  [/angles of (\d+)° and (\d+)°/, ([a, b]) => 180 - a! - b!],
  [/regular \w+ \((\d+) sides/, ([n]) => ((n! - 2) * 180) / n!],
  [/rule y = (-?\d*)x ([+-]) (\d+)\. What is y when x = (-?\d+)/, (_, m) => (m[1] === '-' ? -1 : m[1] === '' ? 1 : Number(m[1])) * Number(m[4]) + (m[2] === '+' ? 1 : -1) * Number(m[3])],
  [/through \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)/, ([a, b, c, d]) => (d! - b!) / (c! - a!)],
  [/^What comes next\? ([\d, ]+), \.\.\./, (_, m) => {
    const [a, b, c, d] = list(m[1]!) as [number, number, number, number];
    return b - a === c - b ? 2 * d - c : (d * d) / c;
  }],
  [/^(-?\d+), (-?\d+), .*What is the (\d+)th/, ([a, b, n]) => a! + (n! - 1) * (b! - a!)],
  [/short sides of (\d+) m and (\d+) m/, ([a, b]) => Math.hypot(a!, b!)],
  [/^A (\d+) m ladder .* foot (\d+) m/, ([c, a]) => Math.sqrt(c! * c! - a! * a!)],
  [/^Four divers find ([\d, ]+) shells/, (_, m) => add(list(m[1]!)) / 4],
  [/mean of five numbers is (\d+)\. Four of them are ([\d, ]+)\./, (_, m) => 5 * Number(m[1]) - add(list(m[2]!))],
  [/has (\d+) red, (\d+) blue and (\d+) green/, ([r, b, g]) => (b! + g!) / (r! + b! + g!)],
  [/^Estimate (\d+) × (\d+)/, ([a, b]) => Math.round(a! / 10) * 10 * Math.round(b! / 10) * 10],
  [/^Which number comes just (after|before) (\d+)/, (_, m) => Number(m[2]) + (m[1] === 'after' ? 1 : -1)],
  [/^(\d+) and how many more make 5/, ([a]) => 5 - a!],
  [/^(\d+) \+ \? = (\d+)$/, ([a, b]) => b! - a!],
  [/^\? \+ (\d+) = (\d+)$/, ([a, b]) => b! - a!],
  [/^What is the (\d) worth in (\d)(\d)\?/, ([digit, tens]) => (digit === tens ? digit! * 10 : digit!)],
  [/^What is (\d+) (more|less) than (\d+)/, (_, m) => Number(m[3]) + (m[2] === 'more' ? 1 : -1) * Number(m[1])],
  [/^Double (\d+)$/, ([a]) => a! * 2],
  [/^There are (\d+) \w+ with (\d+) \w+ in each/, ([a, b]) => a! * b!],
  [/^Share (\d+) pearls between (\d+) friends/, ([a, b]) => a! / b!],
  [/^(Half|A third|A quarter) of (\d+)$/, (_, m) => Number(m[2]) / { Half: 2, 'A third': 3, 'A quarter': 4 }[m[1]!]!],
  [/costs \$([\d.]+)\. You pay with \$(\d+)/, ([price, paid]) => paid! - price!],
  [/(\d+) m long and (\d+) m wide\. (What is its area|How far|What is its perimeter)/, ([a, b], m) => (m[3] === 'What is its area' ? a! * b! : 2 * (a! + b!))],
  [/area of (\d+) m²\. It is (\d+) m wide/, ([a, b]) => a! / b!],
  [/sail is (\d+) m along the bottom and (\d+) m high/, ([a, b]) => (a! * b!) / 2],
  [/^A deck is (\d+) m by (\d+) m\. A (\d+) m by (\d+) m corner/, ([a, b, c, d]) => a! * b! - c! * d!],
];

function fromPicture(prompt: string, picture: Picture | undefined): number | null {
  if (picture?.type === 'things' && /^How many .* can you see/.test(prompt)) return add(picture.groups);
  if (picture?.type === 'frame' && prompt.startsWith('How many dots')) return picture.filled;
  if (picture?.type === 'blocks') return picture.tens * 10 + picture.ones;
  if (picture?.type === 'cut') return picture.shaded / picture.parts;
  if (picture?.type === 'coins') return add(picture.cents) / (picture.cents.some((c) => c >= 100) ? 100 : 1);
  if (picture?.type === 'tiles' && prompt.startsWith('How many squares')) return picture.wide * picture.high;
  if (picture?.type === 'shape') return { circle: 0, triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, octagon: 8 }[picture.shape as string] ?? null;
  return null;
}

function fromEquation(prompt: string): number | null {
  const m = /^(.+) = (.+)\. What is x/.exec(prompt);
  if (!m) return null;
  const side = (text: string, x: number): number => Function('x', `return ${text.replace(/(\d)x/g, '$1*x')}`)(x) as number;
  for (let x = -60; x <= 60; x++) if (Math.abs(side(m[1]!, x) - side(m[2]!, x)) < 1e-9) return x;
  return NaN;
}

function solve(q: Question): number | null {
  const seen = fromPicture(q.prompt, q.picture) ?? fromEquation(q.prompt);
  if (seen !== null) return seen;
  for (const [shape, work] of FROM_WORDS) {
    const m = q.prompt.match(shape);
    if (m) return work(m.slice(1).map(Number), m);
  }
  return /^[\d\s().+\-×÷/²³√]+$/.test(q.prompt) ? sum(q.prompt) : null;
}

describe('a second pair of eyes', () => {
  it.each(CASES)('$id level $level agrees with a solver that only reads the question', ({ id, level }) => {
    for (const q of sample(id, level)) {
      if (q.kind !== 'number') continue;
      const mine = solve(q);
      expect(mine, `cannot read: ${q.prompt}`).not.toBeNull();
      expect(mine, `${q.prompt} says ${answerText(q)}`).toBeCloseTo(num(q.answer), 9);
    }
  });

  it('reads clocks the way they are drawn', () => {
    const minutes: Record<string, number> = { 'half past': 30, 'quarter past': 15, 'quarter to': 45 };
    for (const level of LEVELS)
      for (const q of sample('clock', level)) {
        if (q.kind !== 'text' || q.picture?.type !== 'clock') throw new Error('A clock question needs a clock');
        const { hour, minute } = q.picture;
        const words = /^(half past|quarter past|quarter to) (\d+)$/.exec(q.answer);
        const digits = /^(\d+)(?::(\d\d)| o'clock)$/.exec(q.answer);
        const said = words ? { h: words[1] === 'quarter to' ? ((Number(words[2]) + 10) % 12) + 1 : Number(words[2]), m: minutes[words[1]!]! } : { h: Number(digits![1]), m: Number(digits![2] ?? 0) };
        expect(said, q.answer).toEqual({ h: hour, m: minute });
      }
  });

  it('names the shape that is drawn', () => {
    for (const level of [1, 3] as const) for (const q of sample('shapes', level)) if (q.kind === 'text') expect(q.picture).toMatchObject({ type: 'shape', shape: q.answer });
  });
});

describe('no calculator needed', () => {
  const numbers = (id: string, level: Level): Question[] => sample(id, level).filter((q) => q.kind === 'number');
  const parts = (prompt: string): number[] => (prompt.match(/\d+/g) ?? []).map(Number);

  it('keeps one side of long multiplication friendly', () => {
    for (const q of numbers('times', 3)) {
      const m = /^(\d+) × (\d+)$/.exec(q.prompt);
      if (m) expect([11, 12, 15, 21], q.prompt).toContain(Number(m[2]));
      if (m) expect(Number(m[1])).toBeLessThanOrEqual(35);
    }
  });

  it('carries once at most in the first column sums', () => {
    for (const q of numbers('add-sub', 1)) {
      const [a, b] = parts(q.prompt) as [number, number];
      const plus = q.prompt.includes('+');
      const crossed = [10, 100, 1000].filter((p) => (plus ? (a % p) + (b % p) >= p : a % p < b % p)).length;
      expect(crossed, q.prompt).toBe(1);
    }
  });

  it('keeps common denominators to 24 or less', () => {
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
    for (const q of numbers('fraction-sums', 2)) {
      const [, b, , d] = parts(q.prompt) as [number, number, number, number];
      expect((b * d) / gcd(b, d), q.prompt).toBeLessThanOrEqual(24);
    }
  });

  it('only asks for square roots of small whole squares', () => {
    for (const level of LEVELS)
      for (const q of numbers('powers', level)) {
        const m = /longest side|ladder/.test(q.prompt) ? parts(q.prompt) : [];
        for (const side of m) expect(side, q.prompt).toBeLessThanOrEqual(13);
      }
  });

  it('keeps patterns within 100 or so', () => {
    for (const level of [1, 2] as const) for (const q of numbers('sequences', level)) if (q.kind === 'number') expect(Math.abs(num(q.answer)), q.prompt).toBeLessThanOrEqual(120);
  });

  it('never needs a part of a ten per cent', () => {
    for (const level of LEVELS) for (const q of numbers('percent', level)) expect(q.steps.join(' ')).not.toMatch(/\.\d/);
  });

  it('keeps first steps small', () => {
    for (const { id, strand } of SKILLS)
      if (strand === 'First steps') for (const q of [...numbers(id, 1), ...numbers(id, 2)]) if (q.kind === 'number') expect(Math.abs(num(q.answer)), q.prompt).toBeLessThanOrEqual(100);
  });
});
