import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { answerText, makeQuestion } from './questions';
import { num, parse } from './rational';
import { levelsOf, SKILLS, skillById } from './skills';
import { lowered } from './tools';
import type { Level, Picture, Question, Spot } from './types';

const CASES = SKILLS.flatMap((s) => levelsOf(s).map((level) => ({ id: s.id, level })));

function sample(id: string, level: Level, runs = 500): Question[] {
  const rng = makeRng(id.length * 77 + id.charCodeAt(1) + level);
  return Array.from({ length: runs }, () => makeQuestion(id, level, rng));
}
const everyLevel = (id: string, runs?: number): Question[] => levelsOf(skillById(id)).flatMap((level) => sample(id, level, runs));

const RAISED = '⁰¹²³⁴-⁹⁻';
const add = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
const list = (text: string): number[] => text.split(', ').map(Number);
const plain = (text: string): string => text.replace(/(\d),(?=\d{3})/g, '$1');
const hcf = (a: number, b: number): number => (b ? hcf(b, a % b) : Math.abs(a));
const ordered = (numbers: readonly number[]): number[] => [...numbers].sort((a, b) => a - b);
const middle = (numbers: readonly number[]): number => {
  const all = ordered(numbers);
  return (all[Math.floor((all.length - 1) / 2)]! + all[Math.ceil((all.length - 1) / 2)]!) / 2;
};
const nearest = (n: number, to: number): number => Math.floor(n / to + 0.5 + 1e-9) * to;

type Sum = (...letters: number[]) => number;
const READ = new Map<string, Sum>();

function compile(text: string, names: readonly string[]): Sum {
  const code = plain(text)
    .replace(/−/g, '-')
    .replace(/([\d)a-z])(?=[(a-z])/g, '$1*')
    .replace(/√(\d+)/g, 'Math.sqrt($1)')
    .replace(/(\d+)\/(\d+)/g, '($1/$2)')
    .replace(new RegExp(`[${RAISED}]+`, 'g'), (power) => `**(${lowered(power).replace('−', '-')})`)
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/(?<![<>])=/g, '===')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=');
  return Function(...names, `return ${code}`) as Sum;
}

function work(text: string, letters: Record<string, number> = {}): number {
  const names = Object.keys(letters);
  const key = `${names.join()}|${text}`;
  const sum = READ.get(key) ?? compile(text, names);
  READ.set(key, sum);
  return sum(...Object.values(letters));
}
const holds = (text: string, x: number): boolean => {
  const [left, right] = text.split(/ [<>=≤≥] /) as [string, string];
  const gap = work(left, { x }) - work(right, { x });
  const sign = /[<>=≤≥]/.exec(text)![0];
  return Math.abs(gap) < 1e-9 ? '=≤≥'.includes(sign) : sign === '=' ? false : gap < 0 === '<≤'.includes(sign);
};
const close = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * Math.max(1e-6, Math.abs(a), Math.abs(b));

const TE_REO = ['kore', 'tahi', 'rua', 'toru', 'whā', 'rima', 'ono', 'whitu', 'waru', 'iwa'];
function fromTeReo(words: string): number {
  const [tens, ones] = /^(.*?)tekau(?: mā (.*))?$/.exec(words)?.slice(1) ?? [undefined, words];
  const value = (word: string | undefined, none: number): number => (word?.trim() ? TE_REO.indexOf(word.trim()) : none);
  return (tens === undefined ? 0 : value(tens, 1) * 10) + value(ones, 0);
}

function next(numbers: readonly number[]): number {
  const [a, b, c, d] = numbers as [number, number, number, number];
  if (Math.abs(b - a - (c - b)) < 1e-9 && Math.abs(c - b - (d - c)) < 1e-9) return 2 * d - c;
  if (a && close(b / a, c / b) && close(c / b, d / c)) return (d * d) / c;
  const gaps = [[a, b, c, d]];
  while (gaps.at(-1)!.length > 1) gaps.push(gaps.at(-1)!.slice(1).map((n, i) => n - gaps.at(-1)![i]!));
  return add(gaps.map((row) => row.at(-1)!));
}

const SIZES: readonly Record<string, number>[] = [
  { mm: 1, millimetres: 1, cm: 10, centimetres: 10, m: 1000, metres: 1000, km: 1e6, kilometres: 1e6 },
  { g: 1, grams: 1, kg: 1000, kilograms: 1000 },
  { mL: 1, millilitres: 1, 'mm³': 0.001, 'cm³': 1, L: 1000, litres: 1000, 'm³': 1e6 },
  { 'mm²': 1, 'cm²': 100, 'm²': 1e6 },
  { second: 1, minute: 60, hour: 3600, day: 86400, week: 604800 },
  { month: 1, year: 12 },
];
function convert(amount: string, to: string): number {
  const name = (unit: string): string => (/^(second|minute|hour|day|week|month|year)s$/.test(unit) ? unit.slice(0, -1) : unit);
  const scale = SIZES.find((s) => name(to) in s)!;
  return add([...amount.matchAll(/([\d.]+) ([^\s\d]+)/g)].map(([, n, unit]) => Number(n) * scale[name(unit!)]!)) / scale[name(to)]!;
}

const clock = (text: string): number => {
  const [, h, m, half] = /^(\d+):(\d\d)(?: ([ap])\.m\.)?$/.exec(text)!;
  return (half ? (Number(h) % 12) + (half === 'p' ? 12 : 0) : Number(h)) * 60 + Number(m);
};
const lasting = (text: string): number => Number(/(\d+) h/.exec(text)?.[1] ?? 0) * 60 + Number(/(\d+) min/.exec(text)?.[1] ?? 0);

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const DAYS = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri' } as Record<string, string>;
const SOLIDS: Record<string, [faces: number, edges: number, corners: number]> = { cube: [6, 12, 8], cuboid: [6, 12, 8], 'square-based pyramid': [5, 8, 5], 'triangular prism': [5, 9, 6] };
const SIDES: Record<string, number> = { circle: 0, triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, heptagon: 7, octagon: 8, nonagon: 9, decagon: 10 };

type Solve = (n: number[], m: RegExpMatchArray) => number;
const FROM_WORDS: readonly [RegExp, Solve][] = [
  [/^What number is (.+)\?$/, (_, m) => fromTeReo(m[1]!)],
  [/^(\d+) people need .* holds (\d+)\. How many boats/, ([a, b]) => Math.ceil(a! / b!)],
  [/^A baker has (\d+) buns\. Each bag holds (\d+)\. How many full bags/, ([a, b]) => Math.floor(a! / b!)],
  [/^In ([\d.]+), what is the (\d) worth/, (_, m) => {
    const [text, digit] = [m[1]!, m[2]!];
    const at = text.indexOf(digit);
    expect(text.lastIndexOf(digit), text).toBe(at);
    const dot = text.includes('.') ? text.indexOf('.') : text.length;
    return Number(digit) * 10 ** (at < dot ? dot - at - 1 : dot - at);
  }],
  [/^Round ([\d.]+) to 1 decimal/, ([a]) => nearest(a! * 10, 1) / 10],
  [/^Round ([\d.]+) to (\d) significant/, ([a, n]) => {
    const unit = Math.floor(Math.log10(a!)) + 1 - n!;
    return unit < 0 ? nearest(a! * 10 ** -unit, 1) / 10 ** -unit : nearest(a!, 10 ** unit);
  }],
  [/^Round (\d+) to the nearest (\d+)\./, ([a, to]) => nearest(a!, to!)],
  [/^Write (\d+) (\d+)\/(\d+) as a single/, ([w, a, b]) => w! + a! / b!],
  [/^Write (.+) as a (?:decimal|fraction)\.$/, (_, m) => (m[1]!.endsWith('%') ? parseFloat(m[1]!) / 100 : work(m[1]!))],
  [/^Write (.+) as a percentage\.$/, (_, m) => work(m[1]!) * 100],
  [/^Write (.+) as an ordinary number\.$/, (_, m) => work(m[1]!)],
  [/^What percentage of (\d+) is (\d+)/, ([all, part]) => (part! / all!) * 100],
  [/^(\d+)\/(\d+) of a number is (\d+)\./, ([a, b, c]) => (c! * b!) / a!],
  [/^(\d+)\/(\d+) of (\d+)$/, ([a, b, c]) => (c! * a!) / b!],
  [/^(\d+)% of a number is (\d+)\./, ([p, part]) => (part! * 100) / p!],
  [/^(\d+)% of (\d+)$/, ([p, b]) => (p! * b!) / 100],
  [/costs \$(\d+)\. The price goes up by (\d+)%/, ([b, p]) => (b! * (100 + p!)) / 100],
  [/costs \$(\d+)\. It is (\d+)% off/, ([b, p]) => (b! * (100 - p!)) / 100],
  [/price goes (?:up|down) from \$(\d+) to \$(\d+)\. What is the percentage change/, ([from, to]) => (Math.abs(to! - from!) / from!) * 100],
  [/costs \$(\d+) before GST\. GST is 15%\. What is the price with GST/, ([a]) => (a! * 115) / 100],
  [/^You save \$(\d+)\. The bank pays (\d+)% simple interest each year\. How much interest do you get in (\d+) years/, ([s, r, y]) => (s! * r! * y!) / 100],
  [/^You save \$(\d+)\. Each year the bank adds (\d+)% of what is there\. How much is there after (\d+) years/, ([s, r, y]) => s! * (1 + r! / 100) ** y!],
  [/uses (\d+) drops? of moonwater for every (\d+) drops of fern oil.*with (\d+) drops/, ([a, b, c]) => (b! * c!) / a!],
  [/^Share (\d+) pearls between Kai and Mira in the ratio (\d+):(\d+)\. How many does (\w+)/, ([t, a, b], m) => (t! * (m[4] === 'Kai' ? a! : b!)) / (a! + b!)],
  [/in the ratio (\d+):(\d+)\. There are (\d+) more gold/, ([a, b, gap]) => (gap! / (a! - b!)) * (a! + b!)],
  [/^A submarine is at (-?\d+) m\. It (rises|sinks) (\d+)/, (_, m) => Number(m[1]) + (m[2] === 'rises' ? 1 : -1) * Number(m[3])],
  [/^(\d+) and which other number make a factor pair of (\d+)/, ([a, n]) => n! / a!],
  [/^What is the least common multiple of (\d+) and (\d+)/, ([a, b]) => (a! * b!) / hcf(a!, b!)],
  [/^What is the highest common factor of (\d+) and (\d+)/, ([a, b]) => hcf(a!, b!)],
  [/^What is the cube root of (\d+)/, ([n]) => Math.round(Math.cbrt(n!))],
  [/^If n = (\d+), what is (.+)\?$/, ([n], m) => work(m[2]!, { n: n! })],
  [/straight line\. One is (\d+)/, ([a]) => 180 - a!],
  [/meet at a point\. Two of them are (\d+)° and (\d+)°/, ([a, b]) => 360 - a! - b!],
  [/top angle of (\d+)/, ([a]) => (180 - a!) / 2],
  [/angles of (\d+)° and (\d+)°/, ([a, b]) => 180 - a! - b!],
  [/regular \w+ \((\d+) sides/, ([n]) => ((n! - 2) * 180) / n!],
  [/rule y = (.+)\. What is y when x = (-?\d+)/, (_, m) => work(m[1]!, { x: Number(m[2]) })],
  [/rule y = (.+)\. What is y where it crosses the y-axis/, (_, m) => work(m[1]!, { x: 0 })],
  [/rule y = (.+)\. What is its gradient/, (_, m) => work(m[1]!, { x: 1 }) - work(m[1]!, { x: 0 })],
  [/through \((-?\d+), (-?\d+)\) and \((-?\d+), (-?\d+)\)/, ([a, b, c, d]) => (d! - b!) / (c! - a!)],
  [/^What comes next\? ([-\d., ]+), \.\.\./, (_, m) => next(list(m[1]!))],
  [/^([-\d, ]+), \.\.\. What is the (\d+)th/, (_, m) => {
    const [a, b] = list(m[1]!) as [number, number];
    return a + (Number(m[2]) - 1) * (b - a);
  }],
  [/short sides of (\d+) m and (\d+) m/, ([a, b]) => Math.hypot(a!, b!)],
  [/^A (\d+) m ladder .* foot (\d+) m/, ([c, a]) => Math.sqrt(c! * c! - a! * a!)],
  [/^How far is it from \((-?\d+), (-?\d+)\) to \((-?\d+), (-?\d+)\)/, ([a, b, c, d]) => Math.hypot(c! - a!, d! - b!)],
  [/ find ([\d, ]+) \w+\. What is the mean/, (_, m) => add(list(m[1]!)) / list(m[1]!).length],
  [/ find ([\d, ]+) \w+\. What is the range/, (_, m) => Math.max(...list(m[1]!)) - Math.min(...list(m[1]!))],
  [/mean of five numbers is (\d+)\. Four of them are ([\d, ]+)\./, (_, m) => 5 * Number(m[1]) - add(list(m[2]!))],
  [/^What is the median of ([\d, ]+)\?/, (_, m) => middle(list(m[1]!))],
  [/^What is the mode of ([\d, ]+)\?/, (_, m) => {
    const all = list(m[1]!);
    const times = (n: number): number => all.filter((v) => v === n).length;
    const top = [...new Set(all)].filter((n) => times(n) === Math.max(...all.map(times)));
    expect(top, m[0]).toHaveLength(1);
    return top[0]!;
  }],
  [/in order: ([\d, ]+)\. What is the (upper quartile|lower quartile|interquartile range)/, (_, m) => {
    const all = list(m[1]!);
    expect(all).toEqual(ordered(all));
    const half = Math.floor(all.length / 2);
    const [low, high] = [middle(all.slice(0, half)), middle(all.slice(-half))];
    return m[2] === 'upper quartile' ? high : m[2] === 'lower quartile' ? low : high - low;
  }],
  [/has (\d+) red, (\d+) blue and (\d+) green/, ([r, b, g]) => (b! + g!) / (r! + b! + g!)],
  [/^The chance of .+ is (\d+)%\. What is the chance .+ (?:not|no) /, ([p]) => 100 - p!],
  [/has (\d+) red and (\d+) blue\. You take one, (keep it|put it back), and then take another\. .* both are red/, (_, m) => {
    const [r, b] = [Number(m[1]), Number(m[2])];
    const less = m[3] === 'keep it' ? 1 : 0;
    return (r / (r + b)) * ((r - less) / (r + b - less));
  }],
  [/^You (?:flip a coin|roll a dice).* How many different results/, (_, m) => (m[0].includes('coin') ? 2 : 1) * (m[0].includes('dice') ? 6 : 1) * Number(/spinner with (\d+)/.exec(m[0])?.[1] ?? 1)],
  [/^You flip two coins\. What is the probability of (.+)\?$/, (_, m) => {
    const wins: Record<string, (heads: number) => boolean> = { 'one head and one tail': (h) => h === 1, 'two heads': (h) => h === 2, 'no heads': (h) => h === 0, 'at least one head': (h) => h > 0 };
    return [0, 1, 1, 2].filter(wins[m[1]!]!).length / 4;
  }],
  [/^You flip a coin and roll a dice\. What is the probability of a (?:head|tail) and (an even number|a \d)\?/, (_, m) => (m[1]!.includes('even') ? 3 : 1) / 12],
  [/^Estimate (\d+) ([×+-]) (\d+) by rounding both numbers to the nearest (\d+)/, (_, m) => work(`${nearest(Number(m[1]), Number(m[4]))} ${m[2]} ${nearest(Number(m[3]), Number(m[4]))}`)],
  [/^Which number comes just (after|before) (\d+)/, (_, m) => Number(m[2]) + (m[1] === 'after' ? 1 : -1)],
  [/^(\d+) and how many more make 5/, ([a]) => 5 - a!],
  [/^What is the (\d) worth in (\d)(\d)\?/, ([digit, tens]) => (digit === tens ? digit! * 10 : digit!)],
  [/^What is (\d+) (more|less) than (\d+)/, (_, m) => Number(m[3]) + (m[2] === 'more' ? 1 : -1) * Number(m[1])],
  [/^Double (\d+)$/, ([a]) => a! * 2],
  [/^There are (\d+) \w+ with (\d+) \w+ in each/, ([a, b]) => a! * b!],
  [/^Share (\d+) pearls between (\d+) friends/, ([a, b]) => a! / b!],
  [/^(Half|A third|A quarter) of (\d+)$/, (_, m) => Number(m[2]) / { Half: 2, 'A third': 3, 'A quarter': 4 }[m[1]!]!],
  [/costs \$([\d.]+) and .+ costs \$([\d.]+)\. You pay with \$(\d+)/, ([a, b, paid]) => paid! - a! - b!],
  [/costs \$([\d.]+)\. You pay with \$(\d+)/, ([price, paid]) => paid! - price!],
  [/(\d+) m long and (\d+) m wide\. (What is its area|How far|What is its perimeter)/, ([a, b], m) => (m[3] === 'What is its area' ? a! * b! : 2 * (a! + b!))],
  [/area of (\d+) m²\. It is (\d+) m wide/, ([a, b]) => a! / b!],
  [/sail is (\d+) m along the bottom and (\d+) m high/, ([a, b]) => (a! * b!) / 2],
  [/^A deck is (\d+) m by (\d+) m\. A (\d+) m by (\d+) m corner/, ([a, b, c, d]) => a! * b! - c! * d!],
  [/^A trapezium has parallel sides of (\d+) cm and (\d+) cm\. It is (\d+) cm high/, ([a, b, h]) => ((a! + b!) * h!) / 2],
  [/^A parallelogram has a base of (\d+) cm and a height of (\d+) cm/, ([a, h]) => a! * h!],
  [/^A box is filled with 1 cm cubes\. Each layer has (\d+) rows of (\d+), and there are (\d+) layers/, ([a, b, c]) => a! * b! * c!],
  [/^A box is (\d+) (?:cm|m) long, (\d+) (?:cm|m) wide and (\d+) (?:cm|m) high\. What is its volume/, ([a, b, c]) => a! * b! * c!],
  [/^A cube has a volume of (\d+) cm³\. How long/, ([v]) => Math.round(Math.cbrt(v!))],
  [/^A box has a volume of (\d+) cm³\. It is (\d+) cm long and (\d+) cm wide\. How high/, ([v, a, b]) => v! / a! / b!],
  [/triangular prism\. The front is (\d+) m wide and (\d+) m high, and the tent is (\d+) m long/, ([a, b, c]) => (a! * b! * c!) / 2],
  [/^A (cylinder|prism|pyramid|cone) has a base area of (\d+) cm² and is (\d+) cm high/, (_, m) => (Number(m[2]) * Number(m[3])) / (m[1] === 'pyramid' || m[1] === 'cone' ? 3 : 1)],
  [/^A circle has a radius of (\d+) cm\. What is its diameter/, ([r]) => r! * 2],
  [/^A circle has a diameter of (\d+) cm\. What is its radius/, ([d]) => d! / 2],
  [/^A circle has a (radius|diameter) of (\d+) cm\. (How far is it around the edge|What is its area)\? Use 3\.14/, (_, m) => {
    const r = Number(m[2]) / (m[1] === 'radius' ? 1 : 2);
    return m[3]!.startsWith('How far') ? 2 * 3.14 * r : 3.14 * r * r;
  }],
  [/ goes at (\d+) km\/h for ([\d.]+) hours\. How far/, ([v, t]) => v! * t!],
  [/ goes (\d+) km at (\d+) km\/h\. How many hours/, ([s, v]) => s! / v!],
  [/ goes (\d+) km in (\d+) minutes\. How fast is that in km\/h/, ([s, t]) => (s! * 60) / t!],
  [/^You are going to .+\. Say \$1 buys ([\d.]+) .+ for \$(\d+)\?$/, ([rate, paid]) => rate! * paid!],
  [/^(\d+) \w+ of \S+ costs \$(\d+)\. How much does (\d+) \w+ cost/, ([a, cost, b]) => (cost! / a!) * b!],
  [/^How many (\S+) are in (.+)\?$/, (_, m) => convert(m[2]!, m[1]!)],
  [/^Write (.+) in ((?:milli|centi|kilo)?(?:metres|grams|litres))\.$/, (_, m) => convert(m[1]!, m[2]!)],
  [/^How many (faces|edges|corners) does an? (.+) have/, (_, m) => SOLIDS[m[2]!]![['faces', 'edges', 'corners'].indexOf(m[1]!)]!],
  [/^On a map, 1 cm stands for (\d+) (?:m|km)\. It is (\d+) cm .+ in real life/, ([k, d]) => k! * d!],
  [/^On a map, 1 cm stands for (\d+) (?:m|km)\. It is really (\d+) (?:m|km) .+ on the map/, ([k, d]) => d! / k!],
  [/^How many degrees do you turn (clockwise|anticlockwise) to go from (\S+) to (\S+)\?/, (_, m) => {
    const turn = (COMPASS.indexOf(m[3]!) - COMPASS.indexOf(m[2]!) + 8) % 8;
    return (m[1] === 'clockwise' ? turn : (8 - turn) % 8) * 45;
  }],
  [/^A photo is (\d+) cm long\. A bigger copy is (\d+) cm long\. What is the scale factor/, ([a, b]) => b! / a!],
  [/^A photo is \d+ cm wide and (\d+) cm long\. It is enlarged by a scale factor of (\d+)\. How long/, ([a, k]) => a! * k!],
  [/^These two rectangles are similar\. The small one is (\d+) cm by (\d+) cm\. The big one is (\d+) cm long/, ([a, b, big]) => (b! * big!) / a!],
  [/^A shape has an area of (\d+) cm²\. Every side is made (\d+) times as long/, ([a, k]) => a! * k! ** 2],
  [/^A box has a volume of (\d+) cm³\. Every side is made (\d+) times as long/, ([a, k]) => a! * k! ** 3],
];

function fromChart(prompt: string, picture: Extract<Picture, { type: 'chart' }>): number | null {
  if (picture.kind === 'pictures') {
    const [, more, less] = /^How many more (\w+) than (\w+) are there/.exec(prompt)!;
    const count = (word: string): number => picture.rows.find(({ thing }) => word === thing || word === `${thing}s`)!.count;
    return count(more!) - count(less!);
  }
  if (picture.kind === 'bars') {
    const on = (day: string, set = 0): number => picture.sets[set]!.values[picture.names.indexOf(DAYS[day]!)]!;
    const who = (name: string): number => picture.sets.findIndex((s) => s.name === name);
    const [, first, second, day] = /did (\w+) (?:and|find than) (\w+)(?: find altogether)? on (\w+)/.exec(prompt) ?? [];
    if (first) return prompt.includes('altogether') ? on(day!, who(first)) + on(day!, who(second!)) : on(day!, who(first)) - on(day!, who(second!));
    const days = [...prompt.matchAll(/on (\w+day)/g)].map((m) => on(m[1]!));
    return days.length > 1 ? days[0]! - days[1]! : days[0]!;
  }
  if (picture.kind === 'dots') {
    const [, more, n] = /(more than )?(\d+)/.exec(prompt.split('?')[0]!.split('. ')[1]!)!;
    return more ? add(picture.counts.slice(Number(n) + 1)) : picture.counts[Number(n)]!;
  }
  if (picture.kind === 'line') {
    const [, late, early] = /at (\d+ [ap]m) than at (\d+ [ap]m)/.exec(prompt)!;
    return picture.values[picture.names.indexOf(late!)]! - picture.values[picture.names.indexOf(early!)]!;
  }
  return null;
}

function fromTable(prompt: string, { rows }: Extract<Picture, { type: 'table' }>): number {
  const cell = (row: string, column: number): number => Number(rows.find((r) => r[0] === row)![column]);
  if (/^You pick someone/.test(prompt)) {
    const year = /Year (?:9|10)/.exec(prompt)![0];
    for (const row of rows) expect(Number(row[1]) + Number(row[2])).toBe(Number(row[3]));
    return prompt.includes('whole table') ? cell(year, 1) / cell('Total', 3) : cell(year, 1) / cell(year, 3);
  }
  const [, from, at, to] = /get on at the (\w+) at (\d+:\d\d)\. .* to the (\w+)\?/.exec(prompt)!;
  const row = (stop: string): string[] => rows.find((r) => r[0]!.toLowerCase() === stop)!;
  return clock(row(to!)[row(from!).indexOf(at!)]!) - clock(at!);
}

function fromPicture(prompt: string, picture: Picture | undefined): number | null {
  if (picture?.type === 'chart') return fromChart(prompt, picture);
  if (picture?.type === 'table') return fromTable(prompt, picture);
  if (picture?.type === 'things' && /^How many .* can you see/.test(prompt)) return add(picture.groups);
  if (picture?.type === 'frame' && prompt.startsWith('How many dots')) return picture.filled;
  if (picture?.type === 'blocks') return picture.tens * 10 + picture.ones;
  if (picture?.type === 'cut') return picture.shaded / picture.parts;
  if (picture?.type === 'coins') return add(picture.cents) / (picture.cents.some((c) => c >= 100) ? 100 : 1);
  if (picture?.type === 'tiles' && prompt.startsWith('How many squares')) return picture.wide * picture.high;
  if (picture?.type === 'box' && prompt.startsWith('How many little cubes')) return picture.long * picture.wide * picture.high;
  if (picture?.type === 'ruler') return picture.long;
  if (picture?.type === 'spinner') return picture.parts.filter((p) => p === /probability of (\w+)/.exec(prompt)![1]).length / picture.parts.length;
  if (picture?.type === 'parallel') return picture.pair === 'co-interior' ? 180 - parseInt(picture.labels[0]) : parseInt(picture.labels[0]);
  if (picture?.type === 'shape' && /lines of symmetry|all the way round once/.test(prompt)) return picture.shape === 'rectangle' ? 2 : SIDES[picture.shape]!;
  if (picture?.type === 'shape' && /does this shape have/.test(prompt)) return SIDES[picture.shape]!;
  return null;
}

function fromEquation(prompt: string): number | null {
  const x = /^(.+ = .+)\. What is x/.exec(prompt)?.[1];
  const text = x ?? (/^[^a-z]*\?[^a-z]* = |^[^a-z]* = [^a-z]*\?/i.test(prompt) ? prompt.replace('?', 'x') : null);
  if (!text) return null;
  const works = Array.from({ length: 801 }, (_, i) => i / 2 - 200).filter((n) => n !== 0 || !text.includes('÷ x')).filter((n) => holds(text, n));
  expect(works, prompt).toHaveLength(1);
  return works[0]!;
}

function solve(q: Question): number | null {
  const prompt = plain(q.prompt);
  const seen = fromPicture(prompt, q.picture) ?? fromEquation(prompt);
  if (seen !== null) return seen;
  for (const [shape, find] of FROM_WORDS) {
    const m = prompt.match(shape);
    if (m) return find(m.slice(1).map(Number), m);
  }
  return new RegExp(`^[\\d\\s().+\\-×÷/${RAISED}√]+$`).test(prompt) ? work(prompt) : null;
}

type Fits = (label: string, q: Question) => boolean;
const sameSum = (start: string): Fits => (label) => [1.7, -2.3, 3.1].every((x) => close(work(label, { x, y: x + 0.6, n: Math.abs(x) }), work(start, { x, y: x + 0.6, n: Math.abs(x) })));
const primesOnly = (label: string): boolean => label.split(' × ').every((part) => [2, 3, 5, 7, 11, 13].includes(parseInt(part)));
const isPrime = (n: number): boolean => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d);
const on = <T extends Picture['type']>(q: Question, type: T): Extract<Picture, { type: T }> => {
  if (q.picture?.type !== type) throw new Error(`${q.prompt} needs a ${type}`);
  return q.picture as Extract<Picture, { type: T }>;
};
const thingAt = (q: Question, at: Spot): string | undefined => on(q, 'map').things.find((t) => t.at.join() === at.join())?.thing;
const STEPS: Record<string, Spot> = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1], west: [-1, 0], east: [1, 0], north: [0, 1], south: [0, -1] };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WAYS = ['up', 'right', 'down', 'left'];
const TOOLS: Record<string, string> = { 'how long a pencil': 'centimetres', 'how long a leaf': 'centimetres', 'how tall a house': 'metres', 'how long a playground': 'metres', 'how heavy a dog': 'kilograms', 'how heavy a feather': 'grams', 'how heavy a grape': 'grams', 'how much water is in a bath': 'litres', 'how much medicine is on a spoon': 'millilitres' };

const CHOICES: readonly [RegExp, (m: RegExpMatchArray) => Fits][] = [
  [/^How do you say (\d+) in te reo/, (m) => (label) => fromTeReo(label) === Number(m[1])],
  [/^Write (\d+)\/(\d+) in its simplest form/, (m) => (label) => close(work(label), Number(m[1]) / Number(m[2])) && hcf(...(label.split('/').map(Number) as [number, number])) === 1],
  [/^Write (.+) as a fraction in its simplest form/, (m) => (label) => close(work(label), num(parse(m[1]!)!) / (m[1]!.includes('%') ? 100 : 1)) && hcf(...(label.split('/').map(Number) as [number, number])) === 1],
  [/^Which fraction is the same as ([\d.]+)/, (m) => (label) => close(work(label), Number(m[1]))],
  [/^Write the ratio (\d+):(\d+) in its simplest form/, (m) => (label) => {
    const [a, b] = label.split(':').map(Number) as [number, number];
    return a * Number(m[2]) === b * Number(m[1]) && hcf(a, b) === 1;
  }],
  [/^Which of these is a factor of (\d+)/, (m) => (label) => Number(m[1]) % Number(label) === 0],
  [/^Which of these is a prime number/, () => (label) => isPrime(Number(label))],
  [/^Which of these divides by (\d+) with nothing left over/, (m) => (label) => Number(label) % Number(m[1]) === 0],
  [/^Write (\d+) as a product of prime factors/, (m) => (label) => work(label) === Number(m[1]) && primesOnly(label)],
  [/^Write ([\d.]+) in scientific notation/, (m) => (label) => close(work(label), Number(m[1])) && parseFloat(label) >= 1 && parseFloat(label) < 10],
  [/^Work out (.+)$/, (m) => (label) => close(work(label), work(m[1]!))],
  [/^√(\d+) is between which two whole numbers/, (m) => (label) => {
    const [a, b] = label.split(' and ').map(Number) as [number, number];
    return b === a + 1 && a * a < Number(m[1]) && Number(m[1]) < b * b;
  }],
  [/^Write (.+) as one power/, (m) => sameSum(m[1]!)],
  [/^Which of these is true/, () => (label) => holds(label, 0)],
  [/^(?:Simplify|Expand) (.+)$/, (m) => sameSum(m[1]!)],
  [/^Factorise (.+) fully$/, (m) => (label, q) => sameSum(m[1]!)(label, q) && /^\d+\((\d*)x [+-] (\d+)\)$/.test(label) && hcf(...(/\((\d*)x [+-] (\d+)/.exec(label)!.slice(1).map((n) => Number(n || 1)) as [number, number])) === 1],
  [/^Factorise (.+)$/, (m) => sameSum(m[1]!)],
  [/^Solve (.+ = 0)$/, (m) => (label) => {
    const roots = [...label.matchAll(/x = (-?\d+)/g)].map((r) => Number(r[1]));
    return Array.from({ length: 101 }, (_, i) => i - 50).filter((x) => holds(m[1]!, x)).join() === ordered(roots).join();
  }],
  [/^Solve (.+)$/, (m) => (label) => Array.from({ length: 481 }, (_, i) => i / 4 - 60).every((x) => holds(label, x) === holds(m[1]!, x))],
  [/^Which rule makes ([-\d, ]+), \.\.\./, (m) => (label) => list(m[1]!).every((y, i) => work(label, { n: i + 1 }) === y)],
  [/^Which rule matches this line/, () => (label, q) => {
    const { line } = on(q, 'grid');
    return [-2, 0, 3].every((x) => work(label.replace('y = ', ''), { x }) === line!.m * x + line!.c);
  }],
  [/^(?:What comes next\?|This pattern keeps going\. What will the (\d+)(?:st|nd|rd|th) one be\?)$/, (m) => (label, q) => {
    const { things } = on(q, 'row');
    const repeat = Array.from({ length: things.length }, (_, i) => i + 1).find((size) => things.every((t, i) => t === things[i % size]))!;
    expect(repeat).toBeLessThan(things.length);
    return things[((m[1] ? Number(m[1]) : things.length + 1) - 1) % repeat] === label;
  }],
  [/^Which ribbon is the (longest|shortest)/, (m) => (label, q) => {
    const { ribbons } = on(q, 'ribbons');
    const longs = ribbons.map((r) => r.long);
    expect(new Set(longs).size).toBe(longs.length);
    return ribbons.find((r) => r.color === label)!.long === (m[1] === 'longest' ? Math.max(...longs) : Math.min(...longs));
  }],
  [/^Which would you use to measure (.+?)(?: is)?\?$/, (m) => (label) => {
    expect(TOOLS, m[1]).toHaveProperty([m[1]!]);
    return TOOLS[m[1]!] === label;
  }],
  [/^What time is it/, () => (label, q) => {
    const { hour, minute } = on(q, 'clock');
    const [, half, h] = /^(half past|quarter past|quarter to) (\d+)$/.exec(label) ?? [];
    const [at, past] = half ? (half === 'quarter to' ? [((Number(h) + 10) % 12) + 1, 45] : [Number(h), half === 'half past' ? 30 : 15]) : [parseInt(label), Number(/:(\d\d)/.exec(label)?.[1] ?? 0)];
    return at === hour && past === minute;
  }],
  [/^Which month comes just (after|before) (\w+)/, (m) => (label) => MONTHS.indexOf(label) === (MONTHS.indexOf(m[2]!) + (m[1] === 'after' ? 1 : 11)) % 12],
  [/^In New Zealand, which season is (\w+) in/, (m) => (label) => ['summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter', 'winter', 'winter', 'spring', 'spring', 'spring', 'summer'][MONTHS.indexOf(m[1]!)] === label],
  [/^What is (\d+:\d\d(?: [ap]\.m\.)?) (on a 24-hour clock|in a\.m\. or p\.m\. time)/, (m) => (label) => clock(label) === clock(m[1]!)],
  [/^How long is .+ that starts at (\d+:\d\d [ap]\.m\.) and ends at (\d+:\d\d [ap]\.m\.)/, (m) => (label) => lasting(label) === clock(m[2]!) - clock(m[1]!)],
  [/ starts at (\d+:\d\d [ap]\.m\.) and goes for (.+)\. When does it end/, (m) => (label) => clock(label) === clock(m[1]!) + lasting(m[2]!)],
  [/^A circle has a (radius|diameter) of (\d+) cm\. What is its (circumference|area)/, (m) => (label) => {
    const r = Number(m[2]) / (m[1] === 'radius' ? 1 : 2);
    return parseFloat(label) === (m[3] === 'area' ? r * r : 2 * r) && label.endsWith(m[3] === 'area' ? 'π cm²' : 'π cm');
  }],
  [/^What is this (?:solid )?shape called/, () => (label, q) => on(q, 'shape').shape === label],
  [/^What is (below|above|to the left of|to the right of) the (\w+)/, (m) => (label, q) => {
    const [x, y] = on(q, 'map').things.find((t) => t.thing === m[2])!.at;
    const [dx, dy] = STEPS[{ below: 'down', above: 'up', 'to the left of': 'left', 'to the right of': 'right' }[m[1]!]!]!;
    return thingAt(q, [x + dx, y + dy]) === label;
  }],
  [/^The arrow makes a (quarter|half|full) turn(?: to the (left|right))?/, (m) => (label, q) => WAYS[(WAYS.indexOf(on(q, 'arrow').way) + { quarter: m[2] === 'left' ? 3 : 1, half: 2, full: 0 }[m[1]!]!) % 4] === label],
  [/^Start at the dot\. Go (\d) squares? (\w+) and (\d) squares? (\w+)/, (m) => (label, q) => {
    const [[ax, ay], [bx, by], [x, y]] = [STEPS[m[2]!]!, STEPS[m[4]!]!, on(q, 'map').start!];
    return thingAt(q, [x + ax * Number(m[1]) + bx * Number(m[3]), y + ay * Number(m[1]) + by * Number(m[3])]) === label;
  }],
  [/^What is in square ([A-F])(\d)/, (m) => (label, q) => thingAt(q, [m[1]!.charCodeAt(0) - 65, Number(m[2]) - 1]) === label],
  [/^Which square is the (\w+) in/, (m) => (label, q) => thingAt(q, [label.charCodeAt(0) - 65, Number(label[1]) - 1]) === m[1]],
  [/^You face (\S+) and turn (\d+)° (clockwise|anticlockwise)/, (m) => (label) => COMPASS[(COMPASS.indexOf(m[1]!) + (m[3] === 'clockwise' ? 1 : 7) * (Number(m[2]) / 45)) % 8] === label],
  [/^Fold the grid along the dotted line/, () => (label, q) => {
    const { wide, pink, spots } = on(q, 'mirror');
    return spots.find((s) => s.letter === label)!.at.join() === [wide - 1 - pink[0], pink[1]].join();
  }],
  [/^The blue flag moved/, () => (label, q) => label.startsWith(on(q, 'moved').how)],
  [/^What kind of angle is this/, () => (label, q) => {
    const { degrees: d } = on(q, 'angle');
    return (d < 90 ? 'acute' : d === 90 ? 'right' : d < 180 ? 'obtuse' : d === 180 ? 'straight' : 'reflex') === label;
  }],
  [/^What kind of triangle|kind of triangle is it/, () => (label, q) => label === (q.kind === 'text' ? q.answer : '')],
  [/^Which row has the (most|least)/, (m) => (label, q) => {
    const chart = on(q, 'chart');
    if (chart.kind !== 'pictures') throw new Error('Rows need pictures');
    const counts = chart.rows.map((r) => r.count);
    expect(new Set(counts).size).toBe(counts.length);
    return chart.rows.find((r) => r.thing === label)!.count === (m[1] === 'most' ? Math.max(...counts) : Math.min(...counts));
  }],
  [/^When did the temperature go up the fastest/, () => (label, q) => {
    const chart = on(q, 'chart');
    if (chart.kind !== 'line') throw new Error('Temperature needs a line');
    const rises = chart.values.slice(1).map((v, i) => v - chart.values[i]!);
    const at = rises.indexOf(Math.max(...rises));
    return label === `${chart.names[at]} and ${chart.names[at + 1]}`;
  }],
  [/^What does this scatter graph tell you/, () => (label, q) => {
    const chart = on(q, 'chart');
    if (chart.kind !== 'scatter') throw new Error('A link needs dots');
    const half = (from: number): number => add(chart.points.slice(from, from + 6).map(([, y]) => y)) / 6;
    const climb = half(6) - half(0);
    const means = /no link/.test(label) ? 0 : /always the same/.test(label) ? NaN : /sell more|more goals|cost more|higher/.test(label) ? 1 : -1;
    return means === (Math.abs(climb) < 2 ? 0 : Math.sign(climb));
  }],
  [/^A bag of gems has (?:(\d+) red)?(?: and )?(?:(\d+) blue)?(?:, and no other colours)?\. .* How likely are you to get a red one/, (m) => (label) => {
    const share = Number(m[1] ?? 0) / (Number(m[1] ?? 0) + Number(m[2] ?? 0));
    return (share === 0 ? 'impossible' : share === 1 ? 'certain' : share === 0.5 ? 'even chance' : share < 0.5 ? 'unlikely' : 'likely') === label;
  }],
];

function fits(q: Question, label: string): boolean {
  for (const [shape, reader] of CHOICES) {
    const m = plain(q.prompt).match(shape);
    if (m) return reader(m)(label, q);
  }
  throw new Error(`cannot read: ${q.prompt}`);
}

function firstWrong(lines: readonly string[]): number {
  const [start, ...rest] = lines as [string, ...string[]];
  const solving = /^Solve (.+)$/.exec(start)?.[1];
  if (solving) {
    const x = Array.from({ length: 401 }, (_, i) => i / 2 - 100).find((n) => holds(solving, n))!;
    return rest.findIndex((line) => !holds(line, x)) + 1;
  }
  const simplify = /^Simplify (.+)$/.exec(start)?.[1];
  if (simplify) return rest.findIndex((line) => !close(work(line, { x: 1.7 }), work(simplify, { x: 1.7 }))) + 1;
  const [, top, bottom, all] = /^Find (\d+)\/(\d+) of (\d+)$/.exec(start)!.map(Number) as [number, number, number, number];
  return [Number(rest[0]!.split(' = ')[1]) === all / bottom, Number(rest[1]!.split(' = ')[1]) === (all / bottom) * top].indexOf(false) + 1;
}

const landsOn = (prompt: string, [x, y]: Spot): Spot => {
  if (prompt.includes('Reflect it in the x-axis')) return [x, -y];
  if (prompt.includes('Reflect it in the y-axis')) return [-x, y];
  if (prompt.includes('Rotate it 90° clockwise')) return [y, -x];
  if (prompt.includes('Rotate it 90° anticlockwise')) return [-y, x];
  if (prompt.includes('Rotate it 180°')) return [-x, -y];
  const [, across, side, up, way] = /Slide it (\d+) (left|right) and (\d+) (up|down)/.exec(prompt) ?? [];
  if (!side) throw new Error(`cannot read: ${prompt}`);
  return [x + (side === 'left' ? -1 : 1) * Number(across), y + (way === 'down' ? -1 : 1) * Number(up)];
};

describe('a second pair of eyes', () => {
  it.each(CASES)('$id level $level agrees with a solver that only reads the question', ({ id, level }) => {
    for (const q of sample(id, level)) {
      switch (q.kind) {
        case 'number': {
          const mine = solve(q);
          expect(mine, `cannot read: ${q.prompt}`).not.toBeNull();
          expect(close(mine!, num(q.answer)), `${q.prompt} says ${answerText(q)}, not ${mine}`).toBe(true);
          break;
        }
        case 'text':
          expect(fits(q, q.answer), `${q.prompt} ${q.answer}`).toBe(true);
          for (const w of q.wrong) expect(fits(q, w.label), `${q.prompt} ${w.label} is right too`).toBe(false);
          break;
        case 'order':
          for (const { label, value } of q.items) expect(num(parse(label)!) / (label.includes('%') ? 100 : 1), label).toBeCloseTo(num(value), 9);
          break;
        case 'line':
          expect(work(/^Where does (.+) go\?/.exec(q.prompt)![1]!.replace(/(\d) (?=\d+\/)/, '$1 + ')), q.prompt).toBeCloseTo(num(q.target), 9);
          break;
        case 'point': {
          const [at] = [...q.prompt.matchAll(/\((-?\d+), (-?\d+)\)/g)].map((m): Spot => [Number(m[1]), Number(m[2])]);
          expect(q.prompt.startsWith('Mark') ? at : landsOn(q.prompt, at!), q.prompt).toEqual(q.target);
          expect(Math.max(...q.target.map(Math.abs))).toBeLessThanOrEqual(q.size);
          break;
        }
        case 'mistake':
          expect(firstWrong(q.lines), q.lines.join(' / ')).toBe(q.wrongLine);
      }
    }
  });
});

describe('no calculator needed', () => {
  const numbers = (id: string, level: Level): Question[] => sample(id, level).filter((q) => q.kind === 'number');
  const parts = (prompt: string): number[] => (plain(prompt).match(/\d+/g) ?? []).map(Number);

  it('keeps one side of long multiplication friendly', () => {
    for (const q of everyLevel('times')) {
      const m = /^(\d\d+) × (\d\d+)$/.exec(q.prompt);
      if (!m || (Number(m[1]) <= 12 && Number(m[2]) <= 12)) continue;
      expect([11, 12, 15, 21], q.prompt).toContain(Number(m[2]));
      expect(Number(m[1])).toBeLessThanOrEqual(35);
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
    for (const q of numbers('fraction-sums', 3)) {
      const [, b, , d] = parts(q.prompt) as [number, number, number, number];
      expect((b * d) / hcf(b, d), q.prompt).toBeLessThanOrEqual(24);
    }
  });

  it('only makes right-angled triangles with small whole sides', () => {
    for (const q of everyLevel('pythagoras')) if (q.kind === 'number') {
      expect(Number.isInteger(num(q.answer)), q.prompt).toBe(true);
      expect(num(q.answer), q.prompt).toBeLessThanOrEqual(26);
    }
  });

  it('keeps patterns within 130 or so', () => {
    for (const level of [3, 4, 5, 6, 8]) for (const q of numbers('sequences', level)) if (q.kind === 'number') expect(Math.abs(num(q.answer)), q.prompt).toBeLessThanOrEqual(130);
  });

  it('never needs a part of a ten per cent', () => {
    for (const q of everyLevel('percent')) expect(q.steps.join(' '), q.prompt).not.toMatch(/\.\d/);
  });

  it('keeps every number for Years 1 and 2 within 120, apart from tens more or less', () => {
    for (const { id, levels } of SKILLS) levels.forEach(({ year }, i) => {
      if (year > 2) return;
      for (const q of numbers(id, i + 1)) if (q.kind === 'number') expect(Math.abs(num(q.answer)), `${id}: ${q.prompt}`).toBeLessThanOrEqual(120);
    });
  });
});
