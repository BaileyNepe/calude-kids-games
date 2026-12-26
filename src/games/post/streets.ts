import type { Rng } from '../../engine/math';
import { write as comma } from '../../maths/rational';
import { maoriNumber } from '../../maths/topics/maori';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const POST_LEVELS = {
  count: [1, 1, 2],
  maori: [1, 1, 2],
  place: [1, 2, 3],
  skip: [1, 2, 3],
  times: [4, 5, 5],
  big: [4, 5, 6],
  decimals: [4, 5, 6],
  'add-sub': [5],
  equivalent: [5, 5, 7],
  negatives: [5, 6, 8],
  graphs: [6, 7, 8, 10],
  inequalities: [8, 9, 9],
} satisfies GameLevels;
export type PostSkill = keyof typeof POST_LEVELS;

export interface Spot {
  x: number;
  y: number;
}

export interface Street extends Puzzle {
  skill: PostSkill;
  across: string[];
  up: string[];
  shown: number[];
  at: Spot;
  start: Spot;
}

type Plan = Pick<Street, 'across' | 'at' | 'order' | 'hint' | 'steps'> & Partial<Pick<Street, 'up' | 'shown' | 'start'>>;

const run = (from: number, count: number, by = 1): number[] => Array.from({ length: count }, (_, i) => from + i * by);
const words = (numbers: number[]): string[] => numbers.map(String);
const units = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const ends = (count: number): number[] => [0, count - 1];
const deliver = (sum: string): string => `Work out ${sum}. Take the letter to that house.`;

function count(level: Level, rng: Rng): Plan {
  const from = level === 1 ? 1 : pick(rng, [1, 11]);
  const across = words(run(from, 10));
  if (level === 1) {
    const x = int(rng, 1, 9);
    return { across, shown: run(0, 10), at: { x, y: 0 }, order: `Take the letter to house ${x + 1}.`, hint: 'Say the numbers from 1 as you fly.', steps: [`Start at house 1 and count to ${x + 1}.`] };
  }
  const shown = [0, 4, 9];
  const x = pick(rng, [1, 2, 3, 5, 6, 7, 8]);
  const n = from + x;
  if (level === 2) {
    const near = from + (x > 4 ? 4 : 0);
    return { across, shown, at: { x, y: 0 }, order: `Take the letter to house ${n}. Some numbers have fallen off.`, hint: `Start at house ${near} and count on.`, steps: [`Count on from ${near}: ${run(near + 1, n - near).join(', ')}.`] };
  }
  const kind = pick(rng, ['more', 'less', 'between'] as const);
  const by = pick(rng, [1, 2]);
  const ask = { more: `${by} more than ${n - by}`, less: `${by} less than ${n + by}`, between: `between ${n - 1} and ${n + 1}` }[kind];
  return { across, shown, at: { x, y: 0 }, order: `The letter is for the house that is ${ask}.`, hint: kind === 'between' ? `Count on from ${n - 1}.` : `Start at ${kind === 'more' ? n - by : n + by} and count ${kind === 'more' ? 'on' : 'back'} ${by}.`, steps: [`The house is number ${n}.`] };
}

function place(level: Level, rng: Rng): Plan {
  const [t, o] = [int(rng, 2, 9), int(rng, 1, 9)];
  const n = t * 10 + o;
  if (level === 1) return { across: words(run(t * 10, 11)), at: { x: o, y: 0 }, order: `The letter is for the house with ${units(t, 'ten')} and ${units(o, 'one')}.`, hint: `${units(t, 'ten')} make ${t * 10}.`, steps: [`${units(t, 'ten')} make ${t * 10}.`, `${t * 10} + ${o} = ${n}`] };
  if (level === 2) {
    const more = rng() < 0.5;
    return { across: words(run(t * 10, 11)), at: { x: o, y: 0 }, order: `The letter is for the house that is 10 ${more ? 'more' : 'less'} than ${more ? n - 10 : n + 10}.`, hint: 'Only the tens change.', steps: [`${more ? n - 10 : n + 10} ${more ? '+' : '-'} 10 = ${n}`] };
  }
  if (rng() < 0.5) {
    const h = int(rng, 1, 9);
    return { across: words(run(h * 100 + t * 10, 11)), at: { x: o, y: 0 }, order: `The letter is for the house with ${units(h, 'hundred')}, ${units(t, 'ten')} and ${units(o, 'one')}.`, hint: `${units(h, 'hundred')} and ${units(t, 'ten')} make ${h * 100 + t * 10}.`, steps: [`${h * 100} + ${t * 10} + ${o} = ${h * 100 + n}`] };
  }
  const odd = until(() => int(rng, 11, 98), (v) => v % 10 !== 0 && v % 10 !== 5);
  const near = Math.round(odd / 10);
  const low = Math.floor(odd / 10) * 10;
  return { across: words(run(0, 11, 10)), shown: [0, 5, 10], at: { x: near, y: 0 }, order: `Round ${odd} to the nearest 10. Take the letter to that house.`, hint: `${odd} is between ${low} and ${low + 10}. Which one is closer?`, steps: [`${odd} is ${Math.abs(odd - near * 10)} away from ${near * 10}.`, `The nearest 10 is ${near * 10}.`] };
}

function skip(level: Level, rng: Rng): Plan {
  const by = pick(rng, level === 1 ? [2, 5, 10] : level === 2 ? [3, 5, 10] : [3, 4, 6]);
  const from = level === 1 ? 0 : by * int(rng, 0, 4);
  const x = int(rng, 4, 10);
  const numbers = run(from, 11, by);
  const n = numbers[x]!;
  return {
    across: words(numbers), shown: [0, 1, 2], at: { x, y: 0 },
    order: level === 3 ? `Each house number goes up by the same amount. Take the letter to house ${n}.` : `The house numbers go up in ${by}s. Take the letter to house ${n}.`,
    hint: level === 3 ? `Look at ${numbers[0]}, ${numbers[1]}, ${numbers[2]}. How big is each jump?` : `Count in ${by}s from ${numbers[2]}.`,
    steps: [`The numbers go up in ${by}s.`, `${numbers.slice(2, x + 1).join(', ')}`],
  };
}

function times(level: Level, rng: Rng): Plan {
  const [a, b] = until(() => (level === 1 ? [int(rng, 3, 9), int(rng, 3, 9)] : level === 2 ? [int(rng, 6, 12), int(rng, 6, 9)] : [int(rng, 13, 24), int(rng, 3, 9)]) as [number, number], ([p, q]) => (p * q) % 10 !== 0 && p * q < 200);
  const n = a * b;
  const low = Math.floor(n / 10) * 10;
  const [tens, ones] = [Math.floor(a / 10) * 10, a % 10];
  const split = level === 3 ? [`${tens} × ${b} = ${tens * b}`, `${ones} × ${b} = ${ones * b}`, `${tens * b} + ${ones * b} = ${n}`] : [`${a} × ${b - 1} = ${a * (b - 1)}`, `${a * (b - 1)} + ${a} = ${n}`, `So ${a} × ${b} = ${n}`];
  return { across: words(run(low, 11)), at: { x: n - low, y: 0 }, order: deliver(`${a} × ${b}`), hint: level === 3 ? `Split ${a} into ${tens} and ${ones}.` : `${a} × ${b - 1} is ${a * (b - 1)}. Add one more ${a}.`, steps: split };
}

const inHundredths = (h: number): string => (h / 100).toFixed(h % 10 ? 2 : 1);
const hundredths = (from: number): string[] => run(from, 11).map(inHundredths);

function decimals(level: Level, rng: Rng): Plan {
  const x = int(rng, 1, 9);
  if (level === 1) {
    const w = int(rng, 0, 8);
    const across = run(0, 11).map((i) => (i % 10 ? `${w}.${i}` : `${w + i / 10}`));
    return { across, at: { x, y: 0 }, order: `Take the letter to house ${across[x]}.`, hint: `There are 10 jumps from ${w} to ${w + 1}. Each jump is 0.1.`, steps: [`Each jump is 0.1.`, `Start at ${w} and count ${units(x, 'jump')} to ${across[x]}.`] };
  }
  if (level === 3) {
    const from = until(() => int(rng, 11, 498), (v) => v % 10 !== 0 && v % 10 !== 9) * 10;
    const across = run(from, 11).map((t) => (t / 1000).toFixed(t % 10 ? 3 : 2));
    return { across, at: { x, y: 0 }, order: `Take the letter to house ${across[x]}.`, hint: `There are 10 jumps from ${across[0]} to ${across[10]}. Each jump is 0.001.`, steps: [`${across[0]} is the same as ${across[0]}0.`, `Count ${units(x, 'jump')} of 0.001 to ${across[x]}.`] };
  }
  const across = hundredths(int(rng, 3, 88) * 10);
  return { across, at: { x, y: 0 }, order: `Take the letter to house ${across[x]}.`, hint: `There are 10 jumps from ${across[0]} to ${across[10]}. Each jump is 0.01.`, steps: [`${across[0]} is the same as ${across[0]}0.`, `Count ${units(x, 'jump')} of 0.01 to ${across[x]}.`] };
}

function addDecimals(_: Level, rng: Rng): Plan {
  const x = int(rng, 1, 9);
  const low = int(rng, 3, 88) * 10;
  const n = low + x;
  const part = until(() => int(rng, 11, 89) * (rng() < 0.4 ? 10 : 1), (p) => p < n && p % 100 !== 0);
  return { across: hundredths(low), at: { x, y: 0 }, order: deliver(`${inHundredths(n - part)} + ${inHundredths(part)}`), hint: 'Line up the decimal points first.', steps: [`${((n - part) / 100).toFixed(2)} + ${(part / 100).toFixed(2)} = ${(n / 100).toFixed(2)}`] };
}

const hcf = (a: number, b: number): number => (b ? hcf(b, a % b) : a);

function equivalent(level: Level, rng: Rng): Plan {
  const d = pick(rng, level === 1 ? [4, 6, 8, 10] : level === 2 ? [9, 10, 12] : [5, 6, 8, 9, 10]);
  const across = run(0, d + 1).map((i) => (i === 0 ? '0' : i === d ? '1' : `${i}/${d}`));
  const street = { across, hint: `There are ${d} jumps from 0 to 1. Each jump is 1/${d}.` };
  if (level === 3) {
    const [x, k] = [int(rng, 1, d - 1), int(rng, 2, 5)];
    return { ...street, at: { x, y: 0 }, order: `Take the letter to house ${x * k}/${d * k}.`, steps: [`Divide the top and the bottom by ${k}.`, `${x * k}/${d * k} = ${x}/${d}`] };
  }
  const x = until(() => int(rng, 1, d - 1), (i) => hcf(i, d) > 1);
  const k = hcf(x, d);
  return { ...street, at: { x, y: 0 }, order: `Take the letter to house ${x / k}/${d / k}.`, steps: [`Times the top and the bottom by ${k}.`, `${x / k}/${d / k} = ${x}/${d}`] };
}

const inBrackets = (n: number): string => (n < 0 ? `(${n})` : `${n}`);

function negatives(level: Level, rng: Rng): Plan {
  const street = { across: words(run(-5, 11)), shown: [5, 10], start: { x: 5, y: 0 } };
  const spot = (n: number): Spot => ({ x: n + 5, y: 0 });
  if (level === 1) {
    const n = -int(rng, 1, 5);
    return { ...street, at: spot(n), order: `Take the letter to house ${n}.`, hint: 'Negative numbers are to the left of 0.', steps: [`Start at 0. Go ${units(-n, 'house')} left to ${n}.`] };
  }
  const [a, b, plus] = until(() => [int(rng, -7, 7), level === 2 ? int(rng, 2, 9) : -int(rng, 1, 6), rng() < 0.5] as const, ([p, q, add]) => {
    const n = add ? p + q : p - q;
    return p !== 0 && n >= -5 && n < 5 && n !== 0 && (level === 3 || (p < 0) !== (n < 0) || p < 0);
  });
  const n = plus ? a + b : a - b;
  const goes = (plus ? b : -b) > 0 ? 'right' : 'left';
  return { ...street, at: spot(n), order: deliver(`${a} ${plus ? '+' : '-'} ${inBrackets(b)}`), hint: level === 3 ? (plus ? 'Adding a negative is the same as taking away.' : 'Taking away a negative is the same as adding.') : `Start at ${a} and go ${goes}.`, steps: [...(level === 3 ? [`${a} ${plus ? '+' : '-'} ${inBrackets(b)} is the same as ${a} ${plus ? '-' : '+'} ${-b}`] : []), `Start at ${a}. Go ${Math.abs(b)} ${goes} to ${n}.`] };
}

const line = (m: number, c: number): string => {
  const start = m === 1 ? 'x' : m === -1 ? '-x' : `${m}x`;
  return `y = ${start}${c ? ` ${c < 0 ? '-' : '+'} ${Math.abs(c)}` : ''}`;
};

function graphs(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const [x, y] = until(() => [int(rng, 0, 5), int(rng, 0, 5)] as const, ([p, q]) => p !== q);
    return { across: words(run(0, 6)), up: words(run(0, 6)), at: { x, y }, order: `Take the letter to the house at (${x}, ${y}).`, hint: 'The first number says how far across. The second number says how far up.', steps: [`Go ${x} across.`, `Then go ${y} up.`] };
  }
  const town = { across: words(run(-3, 7)), up: words(run(-3, 7)), start: { x: 3, y: 3 } };
  const spot = (x: number, y: number): Spot => ({ x: x + 3, y: y + 3 });
  const inside = (y: number): boolean => Number.isInteger(y) && Math.abs(y) <= 3;
  if (level === 2) {
    const [x, y] = until(() => [int(rng, -3, 3), int(rng, -3, 3)] as const, ([p, q]) => p !== q && (p < 0 || q < 0));
    return { ...town, at: spot(x, y), order: `Take the letter to the house at (${x}, ${y}).`, hint: 'Start at (0, 0). Negative numbers go left or down.', steps: [x ? `Go ${Math.abs(x)} ${x < 0 ? 'left' : 'right'}.` : 'Stay at 0 across.', y ? `Then go ${Math.abs(y)} ${y < 0 ? 'down' : 'up'}.` : 'Then stay at 0 up.'] };
  }
  if (level === 3) {
    const [m, c, x] = until(() => [pick(rng, [1, 2, 3, -1]), int(rng, -3, 3), int(rng, -3, 3)] as const, ([p, q, r]) => r !== 0 && inside(p * r + q));
    const y = m * x + c;
    return { ...town, at: spot(x, y), order: `The house is on the line ${line(m, c)}. Its x is ${x}. Take the letter there.`, hint: `Put ${x} in place of x to find y.`, steps: [`${m === 1 ? '' : m === -1 ? '-1 × ' : `${m} × `}${inBrackets(x)}${c ? ` ${c < 0 ? '-' : '+'} ${Math.abs(c)}` : ''} = ${y}`, `The house is at (${x}, ${y}).`] };
  }
  const [m, c, k, x] = until(() => [pick(rng, [1, 2, 3]), int(rng, -4, 4), pick(rng, [-1, -2, 1]), int(rng, -3, 3)] as const, ([p, q, r, s]) => p !== r && s !== 0 && inside(p * s + q) && Math.abs(p * s + q - r * s) <= 6);
  const y = m * x + c;
  const d = y - k * x;
  return { ...town, at: spot(x, y), order: `The house is where ${line(m, c)} and ${line(k, d)} cross. Take the letter there.`, hint: 'At the crossing, both lines have the same x and the same y.', steps: [`${line(m, c).slice(4)} = ${line(k, d).slice(4)}`, `So x = ${x}, and y = ${y}.`, `The house is at (${x}, ${y}).`] };
}

function maori(level: Level, rng: Rng): Plan {
  const tens = level === 1 ? 0 : level === 2 ? 1 : int(rng, 2, 9);
  const x = int(rng, 1, 9);
  const across = words(level === 1 ? run(1, 10) : run(tens * 10, 11));
  const n = Number(across[x]);
  const said = maoriNumber(n);
  if (level === 1) return { across, shown: run(0, 10), at: { x, y: 0 }, order: `Take the letter to the house that says ${said}.`, hint: 'Count along the street: tahi, rua, toru, whā, rima, ono, whitu, waru, iwa, tekau.', steps: [`${said} is ${n}.`] };
  return {
    across, at: { x, y: 0 }, order: `Take the letter to the house that says ${said}.`,
    hint: `Tekau is 10, and mā means and. Look at the words on each side of mā.`,
    steps: [`${maoriNumber(tens * 10)} is ${tens * 10}, and ${maoriNumber(x)} is ${x}.`, `${said} is ${n}.`],
  };
}

function big(level: Level, rng: Rng): Plan {
  const by = [100, 1000, 100_000][level - 1]!;
  const from = until(() => int(rng, 1, 8 * 10) * by * 10, (v) => v < [9000, 900_000, 9_000_000][level - 1]!);
  const x = int(rng, 1, 9);
  const across = run(from, 11, by).map(comma);
  const start = { across, at: { x, y: 0 }, hint: `There are 10 jumps from ${across[0]} to ${across[10]}. Each jump is ${comma(by)}.` };
  if (rng() < 0.5) return { ...start, order: `Take the letter to house ${across[x]}.`, steps: [`Each jump is ${comma(by)}.`, `Count ${units(x, 'jump')} from ${across[0]} to ${across[x]}.`] };
  const odd = until(() => from + x * by + int(rng, -44, 44) * (by / 100), (v) => v % by !== 0);
  const [low, high] = [Math.floor(odd / by) * by, Math.ceil(odd / by) * by];
  return { ...start, order: `Round ${comma(odd)} to the nearest ${comma(by)}. Take the letter to that house.`, steps: [`${comma(odd)} is between ${comma(low)} and ${comma(high)}.`, `The nearest one is ${across[x]}.`] };
}

function inequalities(level: Level, rng: Rng): Plan {
  const street = { across: words(run(-5, 11)), shown: [0, 5, 10], start: { x: 5, y: 0 } };
  const [n, add, times] = until(() => [int(rng, -4, 4), until(() => int(rng, -9, 9), (v) => v !== 0), int(rng, 2, 5)] as const, ([v]) => v !== 0);
  const sign = add < 0 ? '-' : '+';
  const size = Math.abs(add);
  const tell = (biggest: boolean, rule: string): string => `${rule}. The letter is for the ${biggest ? 'biggest' : 'smallest'} whole number x can be.`;
  const biggest = rng() < 0.5;
  const strict = rng() < 0.5;
  const edge = strict ? (biggest ? n + 1 : n - 1) : n;
  const mark = biggest ? (strict ? '<' : '≤') : strict ? '>' : '≥';
  const flipped = biggest ? (strict ? '>' : '≥') : strict ? '<' : '≤';
  const last = strict ? `${edge} does not count, so x can be ${n}.` : `${edge} counts, so x can be ${n}.`;
  const at = { x: n + 5, y: 0 };
  if (level === 1) return { ...street, at, order: tell(biggest, `x ${sign} ${size} ${mark} ${edge + add}`), hint: `Do the same to both sides. ${add < 0 ? `Add ${size}.` : `Take away ${size}.`}`, steps: [`x ${mark} ${edge}`, last] };
  if (level === 2) return { ...street, at, order: tell(biggest, `${times}x ${sign} ${size} ${mark} ${times * edge + add}`), hint: `First ${add < 0 ? `add ${size} to` : `take ${size} from`} both sides.`, steps: [`${times}x ${mark} ${times * edge}`, `x ${mark} ${edge}`, last] };
  return { ...street, at, order: tell(biggest, `-${times}x ${flipped} ${-times * edge}`), hint: `Divide both sides by -${times}. What happens to the sign?`, steps: ['Dividing by a negative turns the sign around.', `x ${mark} ${edge}`, last] };
}

const MAKERS: Record<PostSkill, (level: Level, rng: Rng) => Plan> = { count, maori, place, skip, times, big, decimals, 'add-sub': addDecimals, equivalent, negatives, graphs, inequalities };

export function makeStreet(skill: PostSkill, level: Level, rng: Rng): Street {
  const plan = MAKERS[skill](level, rng);
  const town = plan.up !== undefined;
  return { skill, level, up: [''], shown: town ? plan.across.map((_, i) => i) : ends(plan.across.length), start: { x: 0, y: 0 }, ...plan };
}

export const houseName = ({ across, up }: Pick<Street, 'across' | 'up'>, { x, y }: Spot): string => (up.length > 1 ? `(${across[x]}, ${up[y]})` : across[x]!);

export function judgeDrop(street: Street, spot: Spot): Verdict {
  const correct = spot.x === street.at.x && spot.y === street.at.y;
  return { correct, message: correct ? 'Special delivery!' : `This is house ${houseName(street, spot)}.` };
}
