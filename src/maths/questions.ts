import { add, compare, decimal, fraction, num, parse, rat, same, sub, write, type Rat } from './rational';
import { levelOf } from './skills';
import { PLAIN_STORY, type Story } from './story';
import { shuffled } from './tools';
import type { Choice, Level, Question, Reply, Verdict } from './types';

export const NOT_YET = 'That is not it yet.';

type NumberQuestion = Extract<Question, { kind: 'number' }>;

export function makeQuestion(skill: string, level: Level, rng: () => number = Math.random, story: Story = PLAIN_STORY): Question {
  return { ...levelOf(skill, level).make(rng, story), skill, level };
}

const CLOSE_UNITS = ['%', '°', '°C', 'c'];
export const isTight = (unit: string): boolean => CLOSE_UNITS.includes(unit);

export function show(q: NumberQuestion, value: Rat): string {
  const text = q.format === 'fraction' ? fraction(value) : write(value);
  if (!q.unit) return text;
  if (q.unit === '$') return `$${value.d === 1 ? text : num(value).toFixed(2)}`;
  return isTight(q.unit) ? `${text}${q.unit}` : `${text} ${q.unit}`;
}

function neighbours(q: NumberQuestion): Rat[] {
  const { answer } = q;
  if (q.format === 'fraction') {
    const { n, d } = answer;
    return [rat(n + 1, d), rat(n - 1, d), rat(n, d + 1), ...(d > 2 ? [rat(n, d - 1)] : []), rat(n + 2, d), rat(n - 2, d), rat(n, d + 2), rat(n * 2, d), rat(n, d * 2)];
  }
  const zeros = /0+$/.exec(`${answer.n}`)?.[0].length ?? 0;
  if (answer.d === 1 && zeros && Math.abs(answer.n) >= 1000) return [1, 2, 10, 5, 3].flatMap((j) => [rat(answer.n + j * 10 ** zeros), rat(answer.n - j * 10 ** zeros)]);
  const size = Math.abs(answer.n);
  const jumps = size >= 200 ? [10, 100, 20, 1, 110, 200] : size >= 30 ? [10, 1, 2, 20, 11, 9] : [1, 2, 3, 4, 5, 6];
  return jumps.flatMap((j) => [add(answer, rat(j, answer.d)), sub(answer, rat(j, answer.d))]);
}

export function choices(q: Question, count = 4, rng: () => number = Math.random): Choice[] {
  if (q.kind === 'text') {
    return shuffled(rng, [{ label: q.answer, correct: true, why: '' }, ...q.wrong.map((w) => ({ ...w, correct: false }))]);
  }
  if (q.kind !== 'number') throw new Error(`A ${q.kind} question has no choices`);

  const floor = q.signed ? -Infinity : 0;
  const pool: { value: Rat; why: string }[] = [];
  const offer = (value: Rat, why: string): void => {
    const tidy = q.format === 'fraction' || 1000 % value.d === 0;
    if (!tidy || num(value) < floor || (value.n === 0 && !q.signed)) return;
    if (same(value, q.answer) || pool.some((p) => same(p.value, value))) return;
    pool.push({ value, why });
  };
  for (const m of q.mistakes) offer(m.value, m.why);
  const real = pool.length;
  for (const v of neighbours(q)) offer(v, 'Close, but check your working.');

  const below = pool.filter((p) => compare(p.value, q.answer) < 0);
  const above = pool.filter((p) => compare(p.value, q.answer) > 0);
  const need = count - 1;
  const fewest = Math.max(0, need - above.length);
  const most = Math.min(need, below.length);
  const under = fewest + Math.floor(rng() * (most - fewest + 1));
  const chosen = [...below.slice(0, under), ...above.slice(0, need - under)];

  if (real > 0 && !chosen.includes(pool[0]!)) {
    const side = compare(pool[0]!.value, q.answer) < 0;
    const swap = chosen.findIndex((c) => compare(c.value, q.answer) < 0 === side);
    if (swap >= 0) chosen[swap] = pool[0]!;
  }
  return shuffled(rng, [{ label: show(q, q.answer), correct: true, why: '' }, ...chosen.map((c) => ({ label: show(q, c.value), correct: false, why: c.why }))]);
}

const yes = (message = 'Correct'): Verdict => ({ correct: true, message });
const no = (message: string): Verdict => ({ correct: false, message });

export function check(q: Question, reply: Reply): Verdict {
  switch (q.kind) {
    case 'number': {
      const value = typeof reply === 'number' ? parse(`${reply}`) : typeof reply === 'string' ? parse(reply) : null;
      if (!value) return no('Type a number.');
      if (same(value, q.answer)) return yes();
      return no(q.mistakes.find((m) => same(m.value, value))?.why ?? NOT_YET);
    }
    case 'text':
      if (reply === q.answer) return yes();
      return no(q.wrong.find((w) => w.label === reply)?.why ?? NOT_YET);
    case 'line': {
      const off = Number(reply) - num(q.target);
      if (Math.abs(off) <= q.tolerance) return yes(Math.abs(off) <= q.tolerance / 4 ? 'Spot on' : 'Close enough');
      return no(off > 0 ? 'Too far along. Bring it back.' : 'Not far enough along.');
    }
    case 'order': {
      const order = reply as number[];
      const complete = Array.isArray(reply) && order.length === q.items.length && new Set(order).size === order.length;
      if (!complete) return no('Put every one in order.');
      const bad = order.findIndex((at, i) => i > 0 && compare(q.items[order[i - 1]!]!.value, q.items[at]!.value) > 0);
      if (bad < 0) return yes();
      return no(`${q.items[order[bad - 1]!]!.label} is bigger than ${q.items[order[bad]!]!.label}.`);
    }
    case 'point': {
      const [x, y] = reply as [number, number];
      if (x === q.target[0] && y === q.target[1]) return yes();
      if (x === q.target[1] && y === q.target[0]) return no('The first number is along, the second is up or down.');
      if (Math.abs(x) === Math.abs(q.target[0]) && Math.abs(y) === Math.abs(q.target[1])) return no('Check the minus signs. Negative means left or down.');
      return no(q.from ? 'Not there. Start again from the first point.' : 'Count again from the middle.');
    }
    case 'mistake':
      if (reply === q.wrongLine) return yes(q.why);
      return no('That line follows on correctly from the one before.');
  }
}

export function answerText(q: Question): string {
  switch (q.kind) {
    case 'number':
      return show(q, q.answer);
    case 'text':
      return q.answer;
    case 'line':
      return decimal(q.target);
    case 'order':
      return [...q.items].sort((a, b) => compare(a.value, b.value)).map((i) => i.label).join(', ');
    case 'point':
      return `(${q.target[0]}, ${q.target[1]})`;
    case 'mistake':
      return `Line ${q.wrongLine + 1}`;
  }
}
