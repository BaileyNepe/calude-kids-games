import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import { int, pick, shuffled, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const PYRAMID_SKILLS = ['shapes', 'area', 'angles', 'equivalent', 'expressions'] as const;
export type PyramidSkill = (typeof PYRAMID_SKILLS)[number];
export const FITS = 3;
export const BLOCKS = 6;

export type Face =
  | { kind: 'shape'; points: [number, number][] | null }
  | { kind: 'grid'; w: number; h: number }
  | { kind: 'rectangle'; w: number; h: number }
  | { kind: 'triangle'; base: number; tall: number }
  | { kind: 'angle'; degrees: number; turn: number }
  | { kind: 'corners'; shape: 'triangle' | 'line' | 'square'; known: number[] }
  | { kind: 'text'; text: string };

export interface Block {
  face: Face;
  name: string;
  fits: boolean;
  why: string;
}

export interface Quarry extends Puzzle {
  skill: PyramidSkill;
  blocks: Block[];
}

type Plan = Pick<Quarry, 'blocks' | 'order' | 'hint' | 'steps'>;

function choose(rng: Rng, good: Block[], bad: Block[]): Block[] {
  const distinct = (list: Block[]): Block[] => list.filter((b, i) => list.findIndex((o) => JSON.stringify(o.face) === JSON.stringify(b.face)) === i);
  const [fits, misses] = [shuffled(rng, distinct(good)).slice(0, FITS), shuffled(rng, distinct(bad)).slice(0, BLOCKS - FITS)];
  if (fits.length < FITS || misses.length < BLOCKS - FITS) throw new Error('Not enough blocks');
  return shuffled(rng, [...fits, ...misses]);
}

const SIDES: Record<number, string> = { 3: 'triangle', 4: 'square', 5: 'pentagon', 6: 'hexagon', 8: 'octagon' };

function sided(n: number, turn: number, stretch = 1): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * Math.PI * 2 - Math.PI / 2 + (n % 2 ? 0 : Math.PI / n);
    return [Math.cos(a), Math.sin(a) * stretch];
  });
}

interface Drawn {
  name: string;
  sides: number;
  points: [number, number][] | null;
}

function drawing(rng: Rng, name: string): Drawn {
  const lean = range(rng, -0.45, 0.45);
  switch (name) {
    case 'circle':
      return { name, sides: 0, points: null };
    case 'triangle':
      return { name, sides: 3, points: rng() < 0.5 ? sided(3, lean) : [[-0.95, 0.7], [range(rng, -0.7, 0.7), -0.85], [0.95, 0.7]] };
    case 'rectangle': {
      const tall = range(rng, 0.42, 0.6);
      return { name, sides: 4, points: turnAll([[-1, -tall], [1, -tall], [1, tall], [-1, tall]], rng() < 0.4 ? Math.PI / 2 : 0) };
    }
    case 'kite':
      return { name, sides: 4, points: [[0, -1], [0.62, -0.3], [0, 1], [-0.62, -0.3]] };
    case 'trapezium':
      return { name, sides: 4, points: [[-0.5, -0.55], [0.5, -0.55], [1, 0.55], [-1, 0.55]] };
    default: {
      const n = Number(Object.keys(SIDES).find((k) => SIDES[Number(k)] === name));
      return { name, sides: n, points: sided(n, n === 4 ? lean * 0.6 : lean) };
    }
  }
}

const range = (rng: Rng, lo: number, hi: number): number => lo + rng() * (hi - lo);
const turnAll = (points: [number, number][], by: number): [number, number][] => points.map(([x, y]) => [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)]);
const a = (name: string): string => `${/^[aeio]/.test(name) ? 'an' : 'a'} ${name}`;

function shapes(level: Level, rng: Rng): Plan {
  const block = (name: string, fits: (d: Drawn) => boolean, why: (d: Drawn) => string): Block => {
    const d = drawing(rng, name);
    return { face: { kind: 'shape', points: d.points }, name: a(name), fits: fits(d), why: why(d) };
  };
  const many = (names: readonly string[], fits: (d: Drawn) => boolean, why: (d: Drawn) => string): Block[] => names.flatMap((n) => Array.from({ length: 6 }, () => block(n, fits, why)));
  const deal = (good: Block[], bad: Block[]): Block[] => {
    const spread = shuffled(rng, bad).filter((b, i, all) => all.findIndex((o) => o.name === b.name) === i);
    return shuffled(rng, [...good.slice(0, FITS), ...(spread.length >= BLOCKS - FITS ? spread : bad).slice(0, BLOCKS - FITS)]);
  };
  const says = (d: Drawn): string => (d.sides ? `That ${d.name} has ${d.sides} sides.` : 'A circle has no straight sides.');
  if (level === 1) {
    const want = pick(rng, ['triangle', 'square', 'circle'] as const);
    const others = ['triangle', 'square', 'circle', 'rectangle', 'hexagon'].filter((n) => n !== want && !(want === 'square' && n === 'rectangle'));
    const is = (d: Drawn): boolean => d.name === want;
    const about = { triangle: 'A triangle has 3 sides.', square: 'A square has 4 sides, all the same length.', circle: 'A circle is round, with no corners.' }[want];
    const good = want === 'circle' ? Array.from({ length: FITS }, () => block('circle', is, says)) : many([want], is, says);
    return { blocks: deal(good, many(others, is, (d) => `That one is ${a(d.name)}.`)), order: `Pick the ${FITS} blocks with ${a(want)} on them.`, hint: about, steps: [about, `Find all ${FITS} ${want}s.`] };
  }
  const names = ['triangle', 'square', 'rectangle', 'kite', 'trapezium', 'pentagon', 'hexagon', 'octagon'];
  const sidesOf = (n: string): number => drawing(rng, n).sides;
  if (level === 2) {
    const want = pick(rng, [3, 4, 4, 5, 6]);
    const is = (d: Drawn): boolean => d.sides === want;
    const right = shuffled(rng, names.filter((n) => sidesOf(n) === want));
    const good = Array.from({ length: FITS }, (_, i) => block(right[i % right.length]!, is, says));
    return { blocks: deal(good, many(names.filter((n) => sidesOf(n) !== want), is, says)), order: `Pick the ${FITS} blocks with a shape that has ${want} sides.`, hint: 'Touch each side as you count it.', steps: ['Count the sides of each shape.', `Find the ${FITS} shapes with ${want} sides.`] };
  }
  const more = rng() < 0.5;
  const is = (d: Drawn): boolean => (more ? d.sides > 4 : d.sides > 0 && d.sides < 5);
  const right = names.filter((n) => (more ? sidesOf(n) > 4 : sidesOf(n) < 5));
  const good = shuffled(rng, right).slice(0, FITS).map((n) => block(n, is, says));
  return { blocks: deal(good, many(names.filter((n) => !right.includes(n)), is, says)), order: `Pick the ${FITS} blocks with a shape that has ${more ? 'more than 4' : 'fewer than 5'} sides.`, hint: more ? '5, 6 and 8 are all more than 4.' : '3 and 4 are fewer than 5.', steps: ['Count the sides of each shape.', `Find the ${FITS} shapes with ${more ? '5 or more' : '3 or 4'} sides.`] };
}

const pairs = (n: number, most: number): [number, number][] => Array.from({ length: most }, (_, i) => i + 1).flatMap((w): [number, number][] => (n % w === 0 && n / w <= most ? [[w, n / w]] : []));

function area(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const want = pick(rng, [6, 8, 12]);
    const grid = (w: number, h: number): Block => ({ face: { kind: 'grid', w, h }, name: `${w} by ${h} squares`, fits: w * h === want, why: `That one covers ${w * h} squares.` });
    const good = pairs(want, 8).map(([w, h]) => grid(w, h));
    const bad = Array.from({ length: 40 }, () => grid(int(rng, 2, 6), int(rng, 2, 5))).filter((b) => !b.fits);
    return { blocks: choose(rng, good, bad), order: `Pick the ${FITS} blocks with an area of ${want} squares.`, hint: 'Count the squares in one row. Then count the rows.', steps: ['Times the squares in a row by the number of rows.', `Find the ${FITS} shapes that make ${want}.`] };
  }
  const want = pick(rng, level === 2 ? [12, 18, 20, 24, 30, 36, 40] : [12, 18, 20, 24, 30, 36]);
  const box = (w: number, h: number): Block => ({ face: { kind: 'rectangle', w, h }, name: `rectangle, ${w} m by ${h} m`, fits: w * h === want, why: `${w} × ${h} = ${w * h}, so its area is ${w * h} m².` });
  const three = (base: number, tall: number): Block => ({ face: { kind: 'triangle', base, tall }, name: `triangle, ${base} m across and ${tall} m tall`, fits: (base * tall) / 2 === want, why: `Half of ${base} × ${tall} is ${(base * tall) / 2}, so its area is ${(base * tall) / 2} m².` });
  const flat = (list: [number, number][]): [number, number][] => list.filter(([w, h]) => w >= h && h > 1);
  if (level === 2) {
    const good = flat(pairs(want, 20)).map(([w, h]) => box(w, h));
    const tempting = good.flatMap(({ face }) => (face.kind === 'rectangle' ? [box(face.w + 1, face.h), box(face.w, face.h + 1), box(face.w - 1, face.h)] : []));
    const spare = good.length < FITS ? [box(want, 1)] : [];
    return { blocks: choose(rng, [...good, ...spare], tempting.filter((b) => !b.fits)), order: `Pick the ${FITS} blocks with an area of ${want} m².`, hint: 'Area of a rectangle is one side times the other.', steps: ['Times the two sides together.', `Find the ${FITS} that make ${want}.`] };
  }
  const triangles = pairs(want * 2, 20).filter(([w, h]) => w > 2 && h > 2).map(([w, h]) => three(w, h));
  const good = [...shuffled(rng, triangles).slice(0, 2), ...shuffled(rng, flat(pairs(want, 20))).slice(0, 1).map(([w, h]) => box(w, h))];
  const bad = [...pairs(want, 20).filter(([w, h]) => w > 1 && h > 1).map(([w, h]) => three(w, h)), ...flat(pairs(want * 2, 20)).slice(0, 2).map(([w, h]) => box(w, h)), ...triangles.flatMap(({ face }) => (face.kind === 'triangle' ? [three(face.base + 2, face.tall)] : []))];
  return { blocks: choose(rng, good, bad.filter((b) => !b.fits)), order: `Pick the ${FITS} blocks with an area of ${want} m².`, hint: 'A triangle is half of base times height.', steps: ['Rectangle: times the two sides together.', 'Triangle: base times height, then halve it.', `Find the ${FITS} that make ${want}.`] };
}

function angles(level: Level, rng: Rng): Plan {
  if (level === 1) {
    const want = pick(rng, ['acute', 'obtuse'] as const);
    const make = (degrees: number): Block => {
      const type = degrees < 90 ? 'acute' : degrees === 90 ? 'right' : 'obtuse';
      return { face: { kind: 'angle', degrees, turn: int(rng, -3, 3) * 5 }, name: `${type} angle`, fits: type === want, why: degrees === 90 ? 'That one is a right angle, exactly 90°.' : `That one is ${degrees < 90 ? 'smaller' : 'bigger'} than a right angle.` };
    };
    const [acute, obtuse] = [[25, 30, 35, 40, 45, 50, 55, 60, 65, 70], [110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160]].map((sizes) => shuffled(rng, sizes).map(make)) as [Block[], Block[]];
    const [good, bad] = want === 'acute' ? [acute, obtuse] : [obtuse, acute];
    const about = want === 'acute' ? 'An acute angle is smaller than a right angle.' : 'An obtuse angle is bigger than a right angle.';
    return { blocks: choose(rng, good, [make(90), ...bad.slice(0, 2)]), order: `Pick the ${FITS} blocks with ${a(want)} angle.`, hint: about, steps: ['A right angle is a square corner, 90°.', about] };
  }
  const want = int(rng, 6, 22) * 5;
  const all = { triangle: 180, line: 180, square: 360 };
  const make = (shape: 'triangle' | 'line' | 'square', x: number): Block => {
    const count = { triangle: 2, line: 1, square: 3 }[shape];
    const known = until(() => {
      const list = Array.from({ length: count - 1 }, () => int(rng, 5, 25) * 5);
      return [...list, all[shape] - x - list.reduce((p, q) => p + q, 0)];
    }, (k) => k.every((n) => n >= 20 && n <= 160));
    const sum = known.reduce((p, q) => p + q, 0);
    return { face: { kind: 'corners', shape, known }, name: `${{ triangle: 'triangle', line: 'straight line', square: '4-sided shape' }[shape]} with ${known.map((k) => `${k}°`).join(', ')}`, fits: x === want, why: `${all[shape]} - ${sum} = ${x}, so the missing angle is ${x}°.` };
  };
  const kinds = level === 2 ? (['triangle', 'line'] as const) : (['triangle', 'line', 'square'] as const);
  const near = shuffled(rng, [-20, -10, 10, 20, 30]).map((d) => want + d).filter((x) => x >= 20 && x <= 140);
  const roomy = (shape: (typeof kinds)[number]): boolean => shape !== 'triangle' || want <= 130;
  const good = Array.from({ length: 18 }, (_, i) => kinds[i % kinds.length]!).filter(roomy).map((k) => make(k, want));
  const bad = Array.from({ length: 18 }, (_, i) => make(near[i % near.length]! <= 130 ? kinds[i % kinds.length]! : 'line', near[i % near.length]!));
  const blocks = until(() => choose(rng, good, bad), (b) => new Set(b.filter((x) => x.fits).map((x) => (x.face.kind === 'corners' ? x.face.shape : ''))).size > 1);
  return { blocks, order: `Pick the ${FITS} blocks where the missing angle is ${want}°.`, hint: level === 2 ? 'A straight line is 180°. So are the 3 angles in a triangle.' : 'A line and a triangle make 180°. A shape with 4 sides makes 360°.', steps: ['Add the angles you know.', `Take them from 180°${level === 3 ? ', or 360° for 4 sides' : ''}.`, `Find the ${FITS} that leave ${want}°.`] };
}

const WANTED: Record<Level, [number, number][]> = {
  1: [[1, 2], [1, 3], [1, 4], [3, 4]],
  2: [[2, 3], [2, 5], [3, 5], [3, 4], [5, 6]],
  3: [[1, 4], [3, 4], [2, 5], [3, 5], [1, 5], [7, 10]],
};

function equivalent(level: Level, rng: Rng): Plan {
  const [n, d] = pick(rng, WANTED[level]);
  const text = (t: string, value: number): Block => {
    const fits = Math.abs(value - n / d) < 1e-9;
    return { face: { kind: 'text', text: t }, name: t, fits, why: fits ? '' : `${t} is ${value > n / d ? 'more' : 'less'} than ${n}/${d}.` };
  };
  const times = shuffled(rng, [2, 3, 4, 5, 6].filter((k) => d * k <= (level === 1 ? 24 : 40)));
  const good = times.map((k) => text(`${n * k}/${d * k}`, n / d));
  const bad = times.flatMap((k) => [text(`${n * k + 1}/${d * k}`, (n * k + 1) / (d * k)), text(`${n * k}/${d * k + 1}`, (n * k) / (d * k + 1)), text(`${n + k}/${d + k}`, (n + k) / (d + k))]).filter((b) => !b.fits && b.face.kind === 'text' && !/^(\d+)\/\1$/.test(b.face.text));
  const rule = 'Times the top and the bottom by the same number.';
  if (level < 3) {
    const blocks = choose(rng, good, bad);
    return { blocks, order: `Pick the ${FITS} blocks that are equal to ${n}/${d}.`, hint: rule, steps: [rule, `${n}/${d} = ${blocks.filter((b) => b.fits).map((b) => b.name).join(' = ')}`] };
  }
  const hundredths = (100 / d) * n;
  const others = shuffled(rng, [hundredths + 10, hundredths - 10, n * 10 + d, d * 10 + n, hundredths + 5].filter((h) => h > 0 && h < 100 && h !== hundredths));
  const dot = (h: number): string => `${h / 100}`;
  return {
    blocks: shuffled(rng, [good[0]!, text(dot(hundredths), n / d), text(`${hundredths}%`, n / d), bad[0]!, text(dot(others[0]!), others[0]! / 100), text(`${others[1]!}%`, others[1]! / 100)]),
    order: `Pick the ${FITS} blocks that are equal to ${n}/${d}.`,
    hint: `Change ${n}/${d} into hundredths.`,
    steps: [`${n}/${d} = ${hundredths}/100`, `So it is ${hundredths}% and ${dot(hundredths)}.`],
  };
}

function expressions(level: Level, rng: Rng): Plan {
  const term = (k: number, v = 'n'): string => (k === 1 ? v : `${k}${v}`);
  const plus = (k: number): string => (k < 0 ? `- ${-k}` : `+ ${k}`);
  const block = (text: string, m: number, c: number, want: [number, number], whole: string): Block => {
    const at = [2, 3, 4].find((n) => m * n + c !== want[0] * n + want[1])!;
    const fits = m === want[0] && c === want[1];
    return { face: { kind: 'text', text }, name: text, fits, why: fits ? '' : `When n is ${at}, ${text} is ${m * at + c} but ${whole} is ${want[0] * at + want[1]}.` };
  };
  if (level === 1) {
    const k = int(rng, 3, 7);
    const want: [number, number] = [k, 0];
    const p = int(rng, 1, k - 1);
    const q = int(rng, 1, 4);
    return {
      blocks: choose(rng, [block(`${k} × n`, k, 0, want, `${k}n`), block(`${term(p)} + ${term(k - p)}`, k, 0, want, `${k}n`), block(`${term(k + q)} - ${term(q)}`, k, 0, want, `${k}n`)], [block(`n + ${k}`, 1, k, want, `${k}n`), block(`${term(p)} + ${k - p}`, p, k - p, want, `${k}n`), block(`${term(k)} + n`, k + 1, 0, want, `${k}n`), block(`${term(k)} - n`, k - 1, 0, want, `${k}n`)]),
      order: `Pick the ${FITS} blocks that mean the same as ${k}n.`, hint: `${k}n means ${k} lots of n.`, steps: ['Add up how many lots of n each block has.', `Find the ${FITS} with ${k} lots of n.`],
    };
  }
  const [k, m, c] = until(() => [int(rng, 2, 5), level === 2 ? 1 : int(rng, 1, 3), level === 2 ? int(rng, 1, 6) : pick(rng, [-5, -4, -3, -2, 2, 3, 4, 5])] as const, ([x, y, z]) => x !== Math.abs(z) && y !== Math.abs(z));
  const want: [number, number] = [k * m, k * c];
  const inner = `${term(m)} ${plus(c)}`;
  const open = `${term(k * m)} ${plus(k * c)}`;
  const q = int(rng, 1, 4);
  return {
    blocks: choose(rng, [
      block(open, k * m, k * c, want, `${k}(${inner})`),
      block(`${term(k * m - 1)} ${plus(k * c)} + n`, k * m, k * c, want, `${k}(${inner})`),
      block(`${term(k * m + q)} ${plus(k * c)} - ${term(q)}`, k * m, k * c, want, `${k}(${inner})`),
    ], [
      block(`${term(k * m)} ${plus(c)}`, k * m, c, want, `${k}(${inner})`),
      block(`${term(m)} ${plus(k * c)}`, m, k * c, want, `${k}(${inner})`),
      block(`${term(k + m)} ${plus(k + c)}`, k + m, k + c, want, `${k}(${inner})`),
      block(`${term(k * m)} ${plus(-k * c)}`, k * m, -k * c, want, `${k}(${inner})`),
    ].filter((b) => !b.fits && !/[+-] 0$/.test(b.name))),
    order: `Pick the ${FITS} blocks that mean the same as ${k}(${inner}).`,
    hint: `Times everything in the brackets by ${k}.`,
    steps: [`${k} × ${term(m)} = ${term(k * m)}`, `${k} × ${c < 0 ? `(${c})` : c} = ${k * c}`, `${k}(${inner}) = ${open}`],
  };
}

const MAKERS: Record<PyramidSkill, (level: Level, rng: Rng) => Plan> = { shapes, area, angles, equivalent, expressions };

export const makeQuarry = (skill: PyramidSkill, level: Level, rng: Rng): Quarry => ({ skill, level, ...MAKERS[skill](level, rng) });

export function judgeBlocks({ blocks }: Quarry, picked: readonly number[]): Verdict {
  const wrong = picked.map((i) => blocks[i]!).find((b) => !b.fits);
  if (wrong) return { correct: false, message: wrong.why };
  if (!picked.length) return { correct: false, message: `Pick ${FITS} blocks.` };
  const left = FITS - picked.length;
  if (left > 0) return { correct: false, message: `${left === 1 ? 'Those fit' : 'That one fits'}. Find ${left} more.` };
  return { correct: true, message: 'Another layer done!' };
}
