import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import { int, pick, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const ROCKET_SKILLS = ['count', 'sums', 'clock', 'angles', 'operations', 'powers'] as const;
export type RocketSkill = (typeof ROCKET_SKILLS)[number];
export const HALF_DAY = 720;

export interface Dial {
  kind: 'fuel' | 'clock' | 'tilt';
  least: number;
  most: number;
  steps: number[];
  start: number;
}

export interface Launch extends Puzzle {
  skill: RocketSkill;
  dial: Dial;
  want: number;
}

type Plan = Pick<Launch, 'dial' | 'want' | 'order' | 'hint' | 'steps'>;

const units = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const fuel = (most: number): Dial => ({ kind: 'fuel', least: 0, most, steps: most > 20 ? [1, 10] : [1], start: 0 });
const clock = (step: number): Dial => ({ kind: 'clock', least: 0, most: HALF_DAY - 1, steps: [step, 60], start: 0 });
const tilt = (step: number): Dial => ({ kind: 'tilt', least: 0, most: 180, steps: [step, 10], start: 0 });
const load = (sum: string): string => `Work out ${sum}. Set the fuel to the answer.`;

export function time(minutes: number): string {
  const m = ((minutes % HALF_DAY) + HALF_DAY) % HALF_DAY;
  return `${Math.floor(m / 60) || 12}:${String(m % 60).padStart(2, '0')}`;
}

function count(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const n = int(rng, 3, 10);
    return { dial: fuel(12), want: n, order: `Set the fuel to ${n}.`, hint: 'Press + and count out loud.', steps: [`Press + and count from 1 to ${n}.`] };
  }
  const by = level === 2 ? 1 : pick(rng, [1, 2, 10]);
  const more = rng() < 0.5;
  const n = level === 2 ? int(rng, 6, 19) : int(rng, 21, 49);
  const from = more ? n - by : n + by;
  return { dial: fuel(level === 2 ? 20 : 60), want: n, order: `Set the fuel to ${by} ${more ? 'more' : 'less'} than ${from}.`, hint: `Start at ${from} and count ${more ? 'on' : 'back'} ${by}.`, steps: [`${from} ${more ? '+' : '-'} ${by} = ${n}`] };
}

function sums(level: Level, rng: Rng): Plan {
  const most = level === 1 ? 10 : 20;
  const add = level === 1 || rng() < 0.5;
  if (level === 3 && rng() < 0.4) {
    const [a, b, c] = until(() => [int(rng, 2, 9), int(rng, 2, 9), int(rng, 2, 9)] as const, ([p, q, r]) => p + q + r <= 20);
    return { dial: fuel(20), want: a + b + c, order: load(`${a} + ${b} + ${c}`), hint: `Do ${a} + ${b} first.`, steps: [`${a} + ${b} = ${a + b}`, `${a + b} + ${c} = ${a + b + c}`] };
  }
  const [a, b] = until(() => (level === 1 ? [int(rng, 1, 6), int(rng, 1, 5)] : add ? [int(rng, 4, 13), int(rng, 3, 9)] : [int(rng, 9, 20), int(rng, 2, 9)]) as [number, number], ([p, q]) => (add ? p + q <= most : p - q >= 2));
  const n = add ? a + b : a - b;
  return { dial: fuel(most), want: n, order: load(`${a} ${add ? '+' : '-'} ${b}`), hint: `Start at ${a} and count ${add ? 'on' : 'back'} ${b}.`, steps: [`${a} ${add ? '+' : '-'} ${b} = ${n}`] };
}

const PAST: Record<number, string> = { 0: "o'clock", 15: 'quarter past', 30: 'half past', 45: 'quarter to' };

function clockTime(level: Level, rng: Rng): Plan {
  const h = int(rng, 1, 12);
  const at = (hour: number, minute: number): number => (hour % 12) * 60 + minute;
  if (level < 3) {
    const m = pick(rng, level === 1 ? [0, 30] : [15, 45, 30]);
    const said = m === 0 ? `${h} o'clock` : `${PAST[m]} ${m === 45 ? (h % 12) + 1 : h}`;
    const hands = { 0: `At ${said} the long hand points to 12.`, 15: 'Quarter past means 15 minutes past.', 30: 'Half past means 30 minutes past.', 45: 'Quarter to means 15 minutes before the hour.' }[m]!;
    return { dial: clock(level === 1 ? 30 : 15), want: at(h, m), order: `The rocket leaves at ${said}. Set the clock.`, hint: hands, steps: [hands, `Set the clock to ${time(at(h, m))}.`] };
  }
  const [from, wait] = until(() => [at(h, int(rng, 0, 11) * 5), int(rng, 3, 11) * 5] as const, ([f, w]) => w !== 60 && (f + w) % 60 !== 0);
  const end = from + wait;
  const left = 60 - (from % 60);
  const past = wait > left;
  return {
    dial: clock(5), want: end % HALF_DAY,
    order: `It is ${time(from)}. The rocket leaves in ${wait} minutes. Set the clock to that time.`,
    hint: past ? `It is ${left} minutes to ${time(from + left)}. Then add the rest.` : `Count on in 5s from ${time(from)}.`,
    steps: past ? [`${left} minutes takes you to ${time(from + left)}.`, `${wait} - ${left} = ${wait - left} minutes more.`, `The rocket leaves at ${time(end)}.`] : [`${from % 60} + ${wait} = ${(from % 60) + wait} minutes.`, `The rocket leaves at ${time(end)}.`],
  };
}

function angles(level: Level, rng: Rng): Plan {
  const set = 'Set the ramp to the other one.';
  if (level === 1) {
    const square = rng() < 0.5;
    const all = square ? 90 : 180;
    const a = square ? int(rng, 2, 16) * 5 : int(rng, 4, 32) * 5;
    return { dial: tilt(5), want: all - a, order: `Two angles make a ${square ? 'right angle' : 'straight line'}. One is ${a}°. ${set}`, hint: `A ${square ? 'right angle' : 'straight line'} is ${all}°.`, steps: [`They add up to ${all}°.`, `${all} - ${a} = ${all - a}°`] };
  }
  if (level === 2) {
    const [a, b] = until(() => [int(rng, 4, 24) * 5, int(rng, 4, 24) * 5] as const, ([p, q]) => p + q <= 165 && p !== q);
    return { dial: tilt(5), want: 180 - a - b, order: `A triangle has angles of ${a}° and ${b}°. Set the ramp to the third angle.`, hint: 'The three angles in a triangle add up to 180°.', steps: [`${a} + ${b} = ${a + b}`, `180 - ${a + b} = ${180 - a - b}°`] };
  }
  if (rng() < 0.4) {
    const top = int(rng, 10, 70) * 2;
    return { dial: tilt(1), want: (180 - top) / 2, order: `An isosceles triangle has a top angle of ${top}°. The other two are equal. Set the ramp to one of them.`, hint: 'Take the top angle from 180°, then halve it.', steps: [`180 - ${top} = ${180 - top}`, `${180 - top} ÷ 2 = ${(180 - top) / 2}°`] };
  }
  if (rng() < 0.4) {
    const [name, n] = pick(rng, [['pentagon', 5], ['hexagon', 6], ['octagon', 8], ['decagon', 10]] as const);
    return { dial: tilt(1), want: 360 / n, order: `A regular ${name} has ${n} equal outside angles. Set the ramp to one of them.`, hint: 'The outside angles of any shape add up to 360°.', steps: [`360 ÷ ${n} = ${360 / n}°`] };
  }
  const [a, b, c] = until(() => [int(rng, 41, 139), int(rng, 41, 139), int(rng, 41, 139)] as const, (p) => {
    const left = 360 - p[0] - p[1] - p[2];
    return left >= 20 && left <= 170;
  });
  const sum = a + b + c;
  return { dial: tilt(1), want: 360 - sum, order: `A shape with 4 sides has angles of ${a}°, ${b}° and ${c}°. Set the ramp to the last angle.`, hint: 'The angles in a shape with 4 sides add up to 360°.', steps: [`${a} + ${b} + ${c} = ${sum}`, `360 - ${sum} = ${360 - sum}°`] };
}

function operations(level: Level, rng: Rng): Plan {
  const plan = (sum: string, first: string, part: string, then: string, want: number, why: string): Plan => ({ dial: fuel(99), want, order: load(sum), hint: why, steps: [`${first} = ${part}`, `${then} = ${want}`] });
  const ok = (p: Plan): boolean => p.want >= 1 && p.want <= 99;
  const TIMES = 'Multiply before you add or take away.';
  const DIVIDE = 'Divide before you add or take away.';
  const BRACKETS = 'Do the brackets first.';
  return until(() => {
    const [a, b, c] = [int(rng, 2, 12), int(rng, 2, 9), int(rng, 2, 9)];
    if (level === 1) {
      return rng() < 0.6
        ? plan(`${a} + ${b} × ${c}`, `${b} × ${c}`, `${b * c}`, `${a} + ${b * c}`, a + b * c, TIMES)
        : plan(`${b} × ${c} - ${a}`, `${b} × ${c}`, `${b * c}`, `${b * c} - ${a}`, b * c - a, TIMES);
    }
    if (level === 2) {
      return pick(rng, [
        plan(`(${a} + ${b}) × ${c}`, `${a} + ${b}`, `${a + b}`, `${a + b} × ${c}`, (a + b) * c, BRACKETS),
        plan(`${a + c} - ${b * c} ÷ ${b}`, `${b * c} ÷ ${b}`, `${c}`, `${a + c} - ${c}`, a, DIVIDE),
        plan(`${c} × (${a + b} - ${b})`, `${a + b} - ${b}`, `${a}`, `${c} × ${a}`, c * a, BRACKETS),
      ]);
    }
    const d = int(rng, 2, 6);
    return pick(rng, [
      { dial: fuel(99), want: a + b * c - d, order: load(`${a} + ${b} × ${c} - ${d}`), hint: TIMES, steps: [`${b} × ${c} = ${b * c}`, `${a} + ${b * c} = ${a + b * c}`, `${a + b * c} - ${d} = ${a + b * c - d}`] },
      { dial: fuel(99), want: a + b, order: load(`${a} + ${b * d} ÷ (${c + d} - ${c})`), hint: BRACKETS, steps: [`${c + d} - ${c} = ${d}`, `${b * d} ÷ ${d} = ${b}`, `${a} + ${b} = ${a + b}`] },
      { dial: fuel(99), want: d * (b + c) + a, order: load(`${d} × (${b} + ${c}) + ${a}`), hint: BRACKETS, steps: [`${b} + ${c} = ${b + c}`, `${d} × ${b + c} = ${d * (b + c)}`, `${d * (b + c)} + ${a} = ${d * (b + c) + a}`] },
    ]);
  }, ok);
}

function powers(level: Level, rng: Rng): Plan {
  const n = int(rng, 3, 9);
  const square = (k: number): string => `${k}² means ${k} × ${k}.`;
  if (level === 1) {
    if (rng() < 0.6) return { dial: fuel(99), want: n * n, order: load(`${n}²`), hint: square(n), steps: [`${n} × ${n} = ${n * n}`] };
    const k = int(rng, 3, 12);
    return { dial: fuel(99), want: k, order: load(`√${k * k}`), hint: `Which number times itself makes ${k * k}?`, steps: [`${k} × ${k} = ${k * k}`, `So √${k * k} = ${k}`] };
  }
  if (level === 2) {
    const k = pick(rng, [2, 3, 4]);
    if (rng() < 0.4) return { dial: fuel(99), want: k ** 3, order: load(`${k}³`), hint: `${k}³ means ${k} × ${k} × ${k}.`, steps: [`${k} × ${k} = ${k * k}`, `${k * k} × ${k} = ${k ** 3}`] };
    const [a, b] = until(() => [int(rng, 2, 8), int(rng, 2, 8)] as const, ([p, q]) => p !== q && p * p + q * q <= 99);
    return { dial: fuel(99), want: a * a + b * b, order: load(`${a}² + ${b}²`), hint: 'Work out each square first, then add.', steps: [`${a}² = ${a * a} and ${b}² = ${b * b}`, `${a * a} + ${b * b} = ${a * a + b * b}`] };
  }
  const p = pick(rng, [4, 5, 6]);
  if (rng() < 0.35) return { dial: fuel(99), want: 2 ** p, order: load(`2 to the power of ${p}`), hint: `Start at 2 and double it ${p - 1} times.`, steps: [`${Array.from({ length: p }, () => 2).join(' × ')} = ${2 ** p}`] };
  const [k, r] = until(() => [int(rng, 4, 9), int(rng, 3, 12)] as const, ([x, y]) => x * x + y <= 99 && x * x - y > 0);
  const plus = rng() < 0.5;
  const want = plus ? k * k + r : k * k - r;
  return { dial: fuel(99), want, order: load(`${k}² ${plus ? '+' : '-'} √${r * r}`), hint: `Work out ${k}² and √${r * r} first.`, steps: [`${k}² = ${k * k} and √${r * r} = ${r}`, `${k * k} ${plus ? '+' : '-'} ${r} = ${want}`] };
}

const MAKERS: Record<RocketSkill, (level: Level, rng: Rng) => Plan> = { count, sums, clock: clockTime, angles, operations, powers };

export const makeLaunch = (skill: RocketSkill, level: Level, rng: Rng): Launch => {
  const plan = until(() => MAKERS[skill](level, rng), (p) => p.want !== p.dial.start);
  return { skill, level, ...plan };
};

export const reading = ({ kind }: Dial, value: number): string => (kind === 'clock' ? time(value) : kind === 'tilt' ? `${value}°` : units(value, 'tank'));

export function turn({ kind, least, most }: Dial, value: number, by: number): number {
  const next = value + by;
  return kind === 'clock' ? (next + HALF_DAY) % HALF_DAY : Math.max(least, Math.min(most, next));
}

export function judgeLaunch({ dial, want }: Launch, value: number): Verdict {
  if (value === want) return { correct: true, message: '3, 2, 1, lift off!' };
  const says = { fuel: `The fuel is at ${value}.`, clock: `The clock says ${time(value)}.`, tilt: `The ramp is at ${value}°.` }[dial.kind];
  return { correct: false, message: `${says} The rocket stays on the ground.` };
}
