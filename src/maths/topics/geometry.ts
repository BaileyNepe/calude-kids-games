import { mul, rat, same } from '../rational';
import type { Story } from '../story';
import { flip, int, pick, plural, shuffled, slip, THINGS, until, wrongOnes, type Rng } from '../tools';
import type { Draft, FlatShape, Mistake, Move, Skill, SolidShape, Spot, TextDraft, Thing, Way } from '../types';

const not = (answer: number, mistakes: Mistake[]): Mistake[] => mistakes.filter(({ value }) => !same(value, rat(answer)));

const FLAT: Record<FlatShape, { sides: number; tell: string }> = {
  circle: { sides: 0, tell: 'A circle is round all the way.' },
  triangle: { sides: 3, tell: 'A triangle has 3 sides.' },
  square: { sides: 4, tell: 'A square has 4 sides, all the same length.' },
  rectangle: { sides: 4, tell: 'A rectangle has 2 long sides and 2 short sides.' },
  pentagon: { sides: 5, tell: 'A pentagon has 5 sides.' },
  hexagon: { sides: 6, tell: 'A hexagon has 6 sides.' },
  heptagon: { sides: 7, tell: 'A heptagon has 7 sides.' },
  octagon: { sides: 8, tell: 'An octagon has 8 sides.' },
  nonagon: { sides: 9, tell: 'A nonagon has 9 sides.' },
  decagon: { sides: 10, tell: 'A decagon has 10 sides.' },
};
type NamedSolid = Exclude<SolidShape, 'prism'>;
const SOLID: Record<NamedSolid, string> = {
  cube: 'A cube has 6 square faces, all the same.',
  cuboid: 'A cuboid is a box with rectangle faces.',
  sphere: 'A sphere is round like a ball.',
  cylinder: 'A cylinder is shaped like a tin can.',
  cone: 'A cone has a round bottom and a point.',
  pyramid: 'A pyramid has triangle sides that meet at a point.',
};

function named<T extends string>(rng: Rng, shape: T, among: readonly T[], tell: (one: T) => string): Pick<TextDraft, 'answer' | 'wrong'> {
  return { answer: shape, wrong: wrongOnes(shape, shuffled(rng, among).map((other) => [other, tell(other)])) };
}

const nameFlat = (among: readonly FlatShape[]) => (rng: Rng): Draft => {
  const shape = pick(rng, among);
  const { sides, tell } = FLAT[shape];
  return {
    kind: 'text',
    prompt: 'What is this shape called?',
    ...named(rng, shape, among, (one) => FLAT[one].tell),
    hint: sides > 4 ? 'Count the straight sides all the way round.' : 'Count the straight sides. Are they the same length?',
    steps: [sides > 4 ? 'Count the sides, back to where you started.' : 'Look at the sides.', tell, `It is ${/^[aeiou]/.test(shape) ? 'an' : 'a'} ${shape}`],
    picture: { type: 'shape', shape },
  };
};

function countSides(rng: Rng): Draft {
  const shape = pick(rng, ['triangle', 'square', 'pentagon', 'hexagon', 'octagon'] as const);
  const { sides } = FLAT[shape];
  const corners = flip(rng);
  return {
    kind: 'number',
    prompt: `How many ${corners ? 'corners' : 'sides'} does this shape have?`,
    answer: rat(sides),
    mistakes: [slip(sides + 1, 'You may have counted one twice. Remember where you started.'), slip(sides - 1, 'One was missed. Go all the way round.')],
    hint: `Put your finger on one ${corners ? 'corner' : 'side'} and count all the way round.`,
    steps: ['Pick a place to start.', 'Count all the way round, back to the start.', `There are ${sides} ${corners ? 'corners' : 'sides'}`],
    picture: { type: 'shape', shape },
  };
}

function nameSolid(rng: Rng): Draft {
  const among = Object.keys(SOLID) as NamedSolid[];
  const shape = pick(rng, among);
  return {
    kind: 'text',
    prompt: 'What is this solid shape called?',
    ...named(rng, shape, among, (one) => SOLID[one]),
    hint: 'Does it have flat faces, curved faces, or a point?',
    steps: ['Look at the faces.', SOLID[shape], `It is a ${shape}`],
    picture: { type: 'shape', shape },
  };
}

const PARTS = {
  cube: { name: 'cube', faces: 6, edges: 12, corners: 8 },
  cuboid: { name: 'cuboid', faces: 6, edges: 12, corners: 8 },
  prism: { name: 'triangular prism', faces: 5, edges: 9, corners: 6 },
  pyramid: { name: 'square-based pyramid', faces: 5, edges: 8, corners: 5 },
} as const;
const PART_TELLS = { faces: 'Faces are the flat sides.', edges: 'Edges are the lines where two faces meet.', corners: 'Corners are the points where edges meet.' };

function solidParts(rng: Rng): Draft {
  const shape = pick(rng, Object.keys(PARTS) as (keyof typeof PARTS)[]);
  const part = pick(rng, ['faces', 'edges', 'corners'] as const);
  const solid = PARTS[shape];
  const others = (['faces', 'edges', 'corners'] as const).filter((p) => p !== part);
  return {
    kind: 'number',
    prompt: `How many ${part} does a ${solid.name} have?`,
    answer: rat(solid[part]),
    mistakes: not(solid[part], [...others.map((p) => slip(solid[p], `That is how many ${p} it has.`)), slip(solid[part] - 1, 'Some of them are hidden at the back. Count those too.')]),
    hint: PART_TELLS[part],
    steps: [PART_TELLS[part], 'Count the ones you can see, then the ones hidden at the back.', `There are ${solid[part]} ${part}`],
    picture: { type: 'shape', shape },
  };
}

function triangleKind(rng: Rng): Draft {
  const kind = pick(rng, ['equilateral', 'isosceles', 'scalene', 'right-angled'] as const);
  const [a, b] = until(() => [int(rng, 4, 12), int(rng, 3, 14)] as const, ([x, y]) => x !== y && y < 2 * x - 1 && Math.abs(y - x) > 1);
  const angle = until(() => int(rng, 20, 70), (n) => n !== 45);
  const [prompt, look, said] = {
    equilateral: [`A triangle has sides of ${a} cm, ${a} cm and ${a} cm.`, 'All three sides match.', 'equilateral'],
    isosceles: [`A triangle has sides of ${a} cm, ${b} cm and ${a} cm.`, 'Two sides match and one is different.', 'isosceles'],
    scalene: [`A triangle has angles of ${angle > 45 ? 48 : 52}°, 61° and ${180 - 61 - (angle > 45 ? 48 : 52)}°.`, 'All three angles are different, and none of them is 90°.', 'scalene'],
    'right-angled': [`A triangle has angles of ${angle}°, 90° and ${90 - angle}°.`, 'One of the angles is 90°.', 'right-angled'],
  }[kind];
  const tells: Record<string, string> = { equilateral: 'Equilateral means all three sides match.', isosceles: 'Isosceles means two sides match.', scalene: 'Scalene means nothing matches.', 'right-angled': 'A right-angled triangle has an angle of 90°.', 'obtuse-angled': 'An obtuse-angled triangle has an angle bigger than 90°.' };
  const alsoTrue = { equilateral: 'isosceles', isosceles: 'obtuse-angled', scalene: 'obtuse-angled', 'right-angled': 'scalene' }[kind];
  return {
    kind: 'text',
    prompt: `${prompt} What kind of triangle is it?`,
    answer: said!,
    wrong: wrongOnes(said!, Object.entries(tells).filter(([name]) => name !== alsoTrue)),
    hint: /sides/.test(prompt!) ? 'How many of the sides match?' : 'Is one of the angles special? Do any of them match?',
    steps: [`Look at the ${/sides/.test(prompt!) ? 'sides' : 'angles'}.`, look!, `So it is ${said}`],
  };
}

export const shapes: Skill = {
  id: 'shapes', name: 'Naming shapes', strand: 'Geometry',
  levels: [
    { year: 1, make: nameFlat(['circle', 'triangle', 'square', 'rectangle']), idea: 'Count the straight sides to find a shape’s name. If there are no straight sides, it is round.' },
    { year: 2, make: countSides, idea: 'Put a finger where you start, so you know when to stop. Then count all the way round.' },
    { year: 2, make: nameSolid, idea: 'Solid shapes are ones you can pick up. Look for flat faces, curved faces and points.' },
    { year: 3, make: nameFlat(['pentagon', 'hexagon', 'heptagon', 'octagon', 'nonagon', 'decagon']), idea: 'The name tells you how many sides. Think of an octopus: octagon means 8.' },
    { year: 5, make: solidParts, idea: 'Faces are flat, edges are lines, and corners are points. Don’t forget the ones hiding at the back.' },
    { year: 7, make: triangleKind, idea: 'Look for matches. Three the same is equilateral, two is isosceles, and none is scalene. Check for 90° too.' },
  ],
};

const ANGLES: readonly (readonly [name: string, low: number, high: number, tell: string])[] = [
  ['acute', 20, 75, 'An acute angle is smaller than a right angle.'],
  ['right', 90, 90, 'A right angle is a square corner, exactly 90°.'],
  ['obtuse', 105, 160, 'An obtuse angle is between 90° and 180°.'],
  ['straight', 180, 180, 'A straight angle is a straight line, exactly 180°.'],
  ['reflex', 200, 330, 'A reflex angle is bigger than 180°.'],
];

function angleKind(rng: Rng): Draft {
  const [answer, low, high, tell] = pick(rng, ANGLES);
  const degrees = int(rng, low, high);
  const nearest = [...ANGLES].filter(([name]) => name !== answer).sort((a, b) => Math.abs(a[1] - degrees) - Math.abs(b[1] - degrees));
  return {
    kind: 'text',
    prompt: 'What kind of angle is this?',
    answer,
    wrong: wrongOnes(answer, nearest.map(([name, , , why]) => [name, why])),
    hint: 'Compare it with a square corner. Is it smaller or bigger?',
    steps: ['A square corner is 90° and a straight line is 180°.', tell, `So it is ${answer}`],
    picture: { type: 'angle', degrees },
  };
}

function lineOrPoint(rng: Rng): Draft {
  if (flip(rng)) {
    const a = until(() => int(rng, 25, 155), (n) => n !== 90);
    return {
      kind: 'number',
      prompt: `Two angles sit on a straight line. One is ${a}°. What is the other?`,
      answer: rat(180 - a),
      unit: '°',
      mistakes: not(180 - a, [slip(360 - a, 'A straight line is half a turn: 180°, not 360°.'), a < 90 ? slip(90 - a, 'A straight line is 180°, not 90°.') : slip(a, 'They only match if both are 90°.')]),
      hint: 'How many degrees are on a straight line?',
      steps: ['Angles on a straight line add to 180°.', `180 - ${a}`, `= ${180 - a}°`],
      picture: { type: 'angles', shape: 'line', labels: [`${a}°`, '?'] },
    };
  }
  const [a, b] = until(() => [int(rng, 7, 16) * 10, int(rng, 7, 16) * 10] as const, ([x, y]) => x !== y && x + y >= 170 && x + y <= 290 && 360 - x - y !== x && 360 - x - y !== y);
  const answer = 360 - a - b;
  return {
    kind: 'number',
    prompt: `Three angles meet at a point. Two of them are ${a}° and ${b}°. What is the third?`,
    answer: rat(answer),
    unit: '°',
    mistakes: not(answer, [slip(a + b, 'That is the two you know. Take it from 360°.'), slip(360 - a, `Take away the ${b}° as well.`), ...(a + b < 180 ? [slip(180 - a - b, 'All the way round is 360°, not 180°.')] : [slip(answer + 10, 'Check your taking away.')])]),
    hint: 'How many degrees are in a full turn?',
    steps: ['A full turn is 360°.', `${a} + ${b} = ${a + b}`, `360 - ${a + b} = ${answer}°`],
    picture: { type: 'angles', shape: 'point', labels: [`${a}°`, `${b}°`, '?'] },
  };
}

function inTriangle(rng: Rng): Draft {
  if (flip(rng)) {
    const top = until(() => int(rng, 10, 70) * 2, (n) => n !== 60);
    const answer = (180 - top) / 2;
    return {
      kind: 'number',
      prompt: `An isosceles triangle has a top angle of ${top}°. How big is each of the two matching angles?`,
      answer: rat(answer),
      unit: '°',
      mistakes: not(answer, [slip(180 - top, 'That is both matching angles together. Share it between them.'), slip(top, 'The two matching angles are the bottom ones.'), slip(top / 2, 'Take the top angle from 180° first.')]),
      hint: 'What do the three angles of a triangle add up to?',
      steps: [`180 - ${top} = ${180 - top}`, 'The two bottom angles are equal, so halve it.', `${180 - top} ÷ 2 = ${answer}°`],
      picture: { type: 'angles', shape: 'triangle', labels: [`${top}°`, '?', '?'] },
    };
  }
  const [a, b] = until<[number, number]>(() => [int(rng, 25, 100), int(rng, 25, 100)], ([p, q]) => p + q < 160 && p !== q && p + q !== 90);
  return {
    kind: 'number',
    prompt: `A triangle has angles of ${a}° and ${b}°. What is the third angle?`,
    answer: rat(180 - a - b),
    unit: '°',
    mistakes: not(180 - a - b, [slip(360 - a - b, 'Angles in a triangle add to 180°, not 360°.'), slip(a + b, 'That is the two you know. Take it from 180°.')]),
    hint: 'What do the three angles of a triangle add up to?',
    steps: [`${a} + ${b} = ${a + b}`, 'The three angles add to 180°.', `180 - ${a + b} = ${180 - a - b}°`],
    picture: { type: 'angles', shape: 'triangle', labels: [`${a}°`, `${b}°`, '?'] },
  };
}

const PAIRS = {
  corresponding: ['They sit in the same corner at each crossing, so they are equal.', 'Slide one crossing along on top of the other. What matches?'],
  alternate: ['They make a Z shape, so they are equal.', 'Can you see a Z shape? What is special about its corners?'],
  'co-interior': ['They are inside the parallel lines on the same side, so they add to 180°.', 'Can you see a C shape? Its two corners add up to something special.'],
} as const;

function parallelLines(rng: Rng): Draft {
  const pair = pick(rng, ['corresponding', 'alternate', 'co-interior'] as const);
  const a = until(() => int(rng, 48, 76), (n) => n !== 60);
  const answer = pair === 'co-interior' ? 180 - a : a;
  const [tell, hint] = PAIRS[pair];
  return {
    kind: 'number',
    prompt: `The two lines with arrows are parallel. What is the missing angle, marked with a question mark?`,
    answer: rat(answer),
    unit: '°',
    mistakes: not(answer, [slip(180 - answer, pair === 'co-interior' ? 'These two do not match. They add up to 180°.' : 'These two match. They do not add up to 180°.'), slip(90 - a, 'There is no right angle here.'), slip(360 - a, 'That is all the way round the point.')]),
    hint,
    steps: [`The angle you know is ${a}°.`, tell, pair === 'co-interior' ? `180 - ${a} = ${answer}°` : `So it is ${answer}°`],
    picture: { type: 'parallel', pair, labels: [`${a}°`, '?'] },
  };
}

function regularShape(rng: Rng): Draft {
  const n = pick(rng, [5, 6, 8, 9, 10, 12]);
  const name = { 5: 'pentagon', 6: 'hexagon', 8: 'octagon', 9: 'nonagon', 10: 'decagon', 12: 'dodecagon' }[n]!;
  const answer = 180 - 360 / n;
  return {
    kind: 'number',
    prompt: `How big is each inside angle of a regular ${name} (${n} sides)?`,
    answer: rat(answer),
    unit: '°',
    mistakes: not(answer, [slip(360 / n, 'That is the outside angle. The inside one makes a straight line with it.'), slip((n - 2) * 180, `That is all ${n} angles together.`), slip(rat(180 * n - 180, n), 'The outside angles add to 360°, not 180°.')]),
    hint: 'Walk around the edge: you turn 360° in total.',
    steps: [`Each outside angle: 360 ÷ ${n} = ${360 / n}°`, 'Inside + outside = 180°', `180 - ${360 / n} = ${answer}°`],
  };
}

export const angles: Skill = {
  id: 'angles', name: 'Angles', strand: 'Geometry',
  levels: [
    { year: 5, make: angleKind, idea: 'A square corner is a right angle. Smaller than that is acute, and bigger is obtuse. Past a straight line is reflex.' },
    { year: 6, make: lineOrPoint, idea: [[/line/, 'A straight line is half a turn, and that’s 180°. The two angles have to share it.'], [/./, 'All the way round a point is a full turn, and that’s 360°. The angles have to share it.']] },
    { year: 7, make: inTriangle, idea: [[/isosceles/, 'The three angles in a triangle always make 180°. Take away the top one, then share what’s left equally.'], [/./, 'The three angles in a triangle always make 180°. Add the two you know, then see what’s left.']] },
    { year: 7, make: parallelLines, idea: 'When a line crosses two parallel lines, it makes the same angles both times. Look for a Z, an F or a C shape.' },
    { year: 8, make: regularShape, idea: 'Walk all the way round any shape and you turn 360°. In a regular shape, every corner turns by the same amount.' },
  ],
};

const STEP: Record<Way, Spot> = { up: [0, 1], right: [1, 0], down: [0, -1], left: [-1, 0] };
const WAYS: readonly Way[] = ['up', 'right', 'down', 'left'];
const SAY_WAY: Record<Way, string> = { up: 'above', right: 'to the right of', down: 'below', left: 'to the left of' };
const placesOf = (rng: Rng, story: Story): Thing[] => [...shuffled(rng, story.things), ...shuffled(rng, THINGS.filter((t) => !story.things.includes(t)))];

function whereIsIt(rng: Rng, story: Story): Draft {
  const [middle, ...around] = placesOf(rng, story);
  const way = pick(rng, WAYS);
  const answer = around[WAYS.indexOf(way)]!;
  return {
    kind: 'text',
    prompt: `What is ${SAY_WAY[way]} the ${middle}?`,
    answer,
    wrong: WAYS.filter((w) => w !== way).map((w) => ({ label: around[WAYS.indexOf(w)]!, why: `That is ${SAY_WAY[w]} the ${middle}.` })),
    hint: `Put your finger on the ${middle}. Then move ${way}.`,
    steps: [`Find the ${middle} in the middle.`, `Move your finger ${way}.`, `You get to the ${answer}`],
    picture: { type: 'map', wide: 3, high: 3, things: [{ thing: middle!, at: [1, 1] }, ...WAYS.map((w, i) => ({ thing: around[i]!, at: [1 + STEP[w][0], 1 + STEP[w][1]] as Spot }))] },
  };
}

function arrowTurn(rng: Rng): Draft {
  const way = pick(rng, WAYS);
  const [turn, by] = pick(rng, [['a quarter turn to the right', 1], ['a quarter turn to the left', 3], ['a half turn', 2], ['a full turn', 4]] as const);
  const at = (n: number): Way => WAYS[(WAYS.indexOf(way) + n) % 4]!;
  const answer = at(by);
  const why = (n: number): string => (n % 4 === 0 ? 'That is where it points now.' : n % 4 === 2 ? 'That would be a half turn.' : `That would be a quarter turn to the ${n % 4 === 1 ? 'right' : 'left'}.`);
  return {
    kind: 'text',
    prompt: `The arrow makes ${turn}. Which way will it point?`,
    answer,
    wrong: [1, 2, 3, 4].filter((n) => at(n) !== answer).map((n) => ({ label: at(n), why: why(n) })),
    hint: by === 4 ? 'A full turn goes all the way round.' : by === 2 ? 'A half turn makes it face the other way.' : 'Turn your hand like the hands of a clock. That way is to the right.',
    steps: [`It points ${way} now.`, by === 4 ? 'A full turn brings it back to the start.' : by === 2 ? 'A half turn is two quarter turns.' : 'A quarter turn is like one square corner.', `Now it points ${answer}`],
    picture: { type: 'arrow', way },
  };
}

interface Walked { things: { thing: Thing; at: Spot }[]; start: Spot; along: number; up: number; end: Thing }

function walk(rng: Rng, story: Story, wide: number, high: number): Walked {
  const [start, along, up] = until(() => [[int(rng, 0, wide - 1), int(rng, 0, high - 1)] as Spot, int(rng, -3, 3), int(rng, -2, 2)] as const, ([[x, y], a, b]) => a !== 0 && b !== 0 && Math.abs(a) !== Math.abs(b) && x + a >= 0 && x + a < wide && y + b >= 0 && y + b < high);
  const end: Spot = [start[0] + along, start[1] + up];
  const inside = ([x, y]: Spot): boolean => x >= 0 && x < wide && y >= 0 && y < high;
  const tempting: Spot[] = [[start[0] - along, start[1] + up], [start[0] + along, start[1] - up], [start[0] + up, start[1] + along], [start[0] + along, start[1]]];
  const anywhere = shuffled(rng, Array.from({ length: wide * high }, (_, i): Spot => [i % wide, Math.floor(i / wide)]));
  const spots: Spot[] = [end];
  for (const spot of [...tempting, ...anywhere]) if (spots.length < 5 && inside(spot) && ![start, ...spots].some(([x, y]) => x === spot[0] && y === spot[1])) spots.push(spot);
  const names = placesOf(rng, story);
  return { things: spots.map((at, i) => ({ thing: names[i]!, at })), start, along, up, end: names[0]! };
}

const followSteps = (compass: boolean) => (rng: Rng, story: Story): Draft => {
  const { things, start, along, up, end } = walk(rng, story, 6, 5);
  const across = compass ? (along > 0 ? 'east' : 'west') : along > 0 ? 'right' : 'left';
  const upDown = compass ? (up > 0 ? 'north' : 'south') : up > 0 ? 'up' : 'down';
  const say = (n: number, way: string): string => `${Math.abs(n)} square${plural(Math.abs(n))} ${way}`;
  return {
    kind: 'text',
    prompt: `Start at the dot. Go ${say(along, across)} and ${say(up, upDown)}. What do you find?`,
    answer: end,
    wrong: wrongOnes(end, things.slice(1).map(({ thing }) => [thing, compass ? 'Check the compass, then count the squares again.' : 'Put your finger on the dot and count the squares again.'])),
    hint: compass ? 'North is up. Say Never Eat Soggy Weet-Bix: north, east, south, west.' : `Do one part at a time. Go ${across} first.`,
    steps: [`From the dot, go ${say(along, across)}.`, `Then go ${say(up, upDown)}.`, `You find the ${end}`],
    picture: { type: 'map', wide: 6, high: 5, things, start, compass },
  };
};

function gridReference(rng: Rng, story: Story): Draft {
  const { things } = walk(rng, story, 6, 5);
  const target = pick(rng, things);
  const ref = ([x, y]: Spot): string => `${'ABCDEF'[x]}${y + 1}`;
  const steps = [`Go up from the letter ${'ABCDEF'[target.at[0]]}.`, `Go across from the number ${target.at[1] + 1}.`];
  const picture = { type: 'map', wide: 6, high: 5, things, names: true } as const;
  if (flip(rng)) {
    const answer = ref(target.at);
    const [x, y] = target.at;
    const near = ([[y, x], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1], [x - 1, y + 1], [x + 1, y - 1], [x - 1, y - 1], [x + 1, y + 1]] as Spot[]).filter(([a, b]) => a >= 0 && a < 6 && b >= 0 && b < 5);
    return {
      kind: 'text', prompt: `Which square is the ${target.thing} in?`, answer,
      wrong: wrongOnes(answer, near.map((spot) => [ref(spot), 'Go straight down for the letter, then straight across for the number.'])),
      hint: 'Letter first, then number.', steps: [`Go down from the ${target.thing} to find the letter: ${answer[0]}.`, `Go across to find the number: ${answer[1]}.`, `It is in ${answer}`], picture,
    };
  }
  return {
    kind: 'text', prompt: `What is in square ${ref(target.at)}?`, answer: target.thing,
    wrong: wrongOnes(target.thing, things.filter((t) => t !== target).map(({ thing, at }) => [thing, `That is in ${ref(at)}.`])),
    hint: 'Letter first, then number.', steps: [...steps, `They meet at the ${target.thing}`], picture,
  };
}

function mapScale(rng: Rng): Draft {
  const [k, unit] = pick(rng, [[2, 'km'], [5, 'km'], [10, 'km'], [20, 'km'], [50, 'm'], [100, 'm'], [4, 'km'], [25, 'm']] as const);
  const n = until(() => int(rng, 3, 12), (v) => v !== k);
  const [a, b] = until(() => shuffled(rng, ['the beach', 'the school', 'the marae', 'the shops', 'the lighthouse', 'the lake']).slice(0, 2) as [string, string], ([x, y]) => x !== y);
  if (rng() < 0.65) {
    return {
      kind: 'number',
      prompt: `On a map, 1 cm stands for ${k} ${unit}. It is ${n} cm from ${a} to ${b}. How far is that in real life?`,
      answer: rat(n * k),
      unit,
      mistakes: not(n * k, [slip(n + k, `Every centimetre is ${k} ${unit}, so multiply.`), slip(rat(n, k), 'Real life is bigger than the map, so multiply.'), slip(n * k * 10, 'Check the size of your answer.')]),
      hint: `Each centimetre is worth ${k} ${unit}.`,
      steps: [`1 cm is ${k} ${unit}.`, `There are ${n} of them.`, `${n} × ${k} = ${n * k} ${unit}`],
    };
  }
  return {
    kind: 'number',
    prompt: `On a map, 1 cm stands for ${k} ${unit}. It is really ${n * k} ${unit} from ${a} to ${b}. How far is that on the map?`,
    answer: rat(n),
    unit: 'cm',
    mistakes: not(n, [slip(n * k * k, 'The map is smaller than real life, so divide.'), slip(n * k - k, `How many lots of ${k} fit into ${n * k}? Divide.`), slip(n + 1, `${n + 1} cm would be ${(n + 1) * k} ${unit}.`)]),
    hint: `How many lots of ${k} ${unit} are in ${n * k} ${unit}?`,
    steps: [`1 cm is ${k} ${unit}.`, `See how many fit into ${n * k}.`, `${n * k} ÷ ${k} = ${n} cm`],
  };
}

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

function halfwayCompass(rng: Rng): Draft {
  const from = pick(rng, [0, 2, 4, 6]);
  const by = pick(rng, [1, 2, 3, 5, 6]);
  const right = flip(rng);
  const at = (n: number): string => POINTS[(((from + n) % 8) + 8) % 8]!;
  if (flip(rng)) {
    const answer = at(right ? by : -by);
    return {
      kind: 'text',
      prompt: `You face ${at(0)} and turn ${by * 45}° ${right ? 'clockwise' : 'anticlockwise'}. Which way do you face now?`,
      answer,
      wrong: wrongOnes(answer, [[at(right ? -by : by), `That is turning ${right ? 'anticlockwise' : 'clockwise'}.`], [at((right ? 1 : -1) * (by + 1)), 'That is 45° too far.'], [at((right ? 1 : -1) * (by - 1)), 'You have not turned far enough.'], [at(4), 'That would be a turn of 180°.'], [at((right ? 1 : -1) * (by + 2)), 'That is 90° too far.']]),
      hint: 'A full turn is 360°, and it passes eight compass points.',
      steps: ['There are 8 compass points, and each step is 45°.', `${by * 45}° is ${by} step${plural(by)}.`, `You face ${answer}`],
    };
  }
  return {
    kind: 'number',
    prompt: `How many degrees do you turn clockwise to go from ${at(0)} to ${at(by)}?`,
    answer: rat(by * 45),
    unit: '°',
    mistakes: not(by * 45, [slip(360 - by * 45, 'That is going anticlockwise.'), slip(by * 90, 'Each step to the next compass point is 45°, not 90°.'), slip((by + 1) * 45, 'That is one step too far.')]),
    hint: 'A full turn is 360°, and it passes eight compass points.',
    steps: ['There are 8 compass points, and each step is 45°.', `From ${at(0)} to ${at(by)} is ${by} step${plural(by)}.`, `${by} × 45 = ${by * 45}°`],
  };
}

export const turns: Skill = {
  id: 'turns', name: 'Turns and directions', strand: 'Geometry',
  levels: [
    { year: 1, make: whereIsIt, idea: 'Above means higher up, and below means lower down. Left and right are to the sides.' },
    { year: 2, make: arrowTurn, idea: 'A quarter turn is one square corner. Two of them make a half turn, and four bring you back to the start.' },
    { year: 3, make: followSteps(false), idea: 'Do one part of the path at a time. Count each square as you move into it.' },
    { year: 4, make: gridReference, idea: 'Go along the bottom to find the letter, then up the side to find the number. The letter always comes first.' },
    { year: 5, make: followSteps(true), idea: 'Going round like a clock, it’s north, east, south, west. On a map, north is nearly always up.' },
    { year: 6, make: mapScale, idea: 'A map is a small picture of a big place. The scale tells you what each centimetre is worth in real life.' },
    { year: 7, make: halfwayCompass, idea: 'Halfway between north and east is north-east. That makes 8 points, and 360° ÷ 8 is 45° for each step.' },
  ],
};

function mirrorSquare(rng: Rng): Draft {
  const [wide, high] = [8, 5];
  const half = wide / 2;
  const [x, y] = until((): Spot => [int(rng, 0, half - 1), int(rng, 0, high - 1)], ([a, b]) => a < half - 1 || b !== 2);
  const at: Spot = [wide - 1 - x, y];
  const others = shuffled(rng, ([[half + x, y], [wide - 1 - x, high - 1 - y], [half + x, high - 1 - y], [wide - 1 - x, Math.min(high - 1, y + 1)], [Math.min(wide - 1, at[0] + 1), y], [Math.max(half, at[0] - 1), y]] as Spot[]).filter(([a, b], i, all) => (a !== at[0] || b !== at[1]) && all.findIndex(([p, q]) => p === a && q === b) === i)).slice(0, 3);
  const spots = shuffled(rng, [at, ...others]).map((spot, i) => ({ letter: 'ABCD'[i]!, at: spot }));
  const answer = spots.find(({ at: spot }) => spot === at)!.letter;
  const away = half - x;
  return {
    kind: 'text',
    prompt: 'Fold the grid along the dotted line. Which square does the pink one land on?',
    answer,
    wrong: spots.filter(({ letter }) => letter !== answer).map(({ letter, at: [, b] }) => ({ label: letter, why: b === y ? 'It has to be just as far from the line on the other side.' : 'It has to stay in the same row.' })),
    hint: 'How many squares is the pink one from the line?',
    steps: ['It stays in the same row.', `The pink square is ${away} square${plural(away)} from the line.`, `Count ${away} on the other side. That is ${answer}`],
    picture: { type: 'mirror', wide, high, pink: [x, y], spots },
  };
}

const FOLDS: readonly (readonly [shape: FlatShape, lines: number, tell: string])[] = [
  ['triangle', 3, 'All its sides match, so there is a fold through each corner.'],
  ['square', 4, 'It folds two ways through the sides and two ways through the corners.'],
  ['rectangle', 2, 'It only folds down the middle and across the middle. The corners do not match up.'],
  ['pentagon', 5, 'All its sides match, so there is a fold through each corner.'],
  ['hexagon', 6, 'There are three folds through the corners and three through the sides.'],
  ['octagon', 8, 'There are four folds through the corners and four through the sides.'],
];

const foldsOrTurns = (turning: boolean) => (rng: Rng): Draft => {
  const [shape, n, tell] = pick(rng, FOLDS);
  const { sides } = FLAT[shape];
  return {
    kind: 'number',
    prompt: turning ? 'Turn this shape all the way round once. How many times does it look just the same as when you started?' : 'How many lines of symmetry does this shape have?',
    answer: rat(n),
    mistakes: not(n, turning
      ? [slip(1, 'It fits on itself before it gets all the way round.'), ...(shape === 'rectangle' ? [slip(4, 'After a quarter turn, the long sides are where the short sides were.')] : [slip(n - 1, 'Count the last one too, when it gets back to the start.')]), slip(n * 2, 'Each corner only needs to visit each place once.')]
      : [...(shape === 'rectangle' ? [slip(4, 'Fold it corner to corner and the edges do not match up.')] : [slip(sides / (sides % 2 ? 1 : 2), 'There are folds through the corners and through the sides.')]), slip(1, 'There is more than one way to fold it.'), slip(n * 2, 'Each fold line goes right across, so do not count both ends.')]),
    hint: turning ? 'Watch one corner. How many places can it stop?' : 'Where could you fold it so both halves match?',
    steps: turning ? [shape === 'rectangle' ? 'It has 2 long sides and 2 short sides.' : `It has ${sides} sides, all the same.`, `Each stop is a turn of ${360 / n}°.`, `It looks the same ${n} times`] : ['Look for folds where both halves match.', tell, `There are ${n} lines of symmetry`],
    picture: { type: 'shape', shape },
  };
};

const MOVES: Record<Move, readonly [name: string, tell: string]> = {
  translation: ['translation (slide)', 'A slide moves it without turning or flipping it.'],
  reflection: ['reflection (flip)', 'A flip makes a mirror picture of it.'],
  rotation: ['rotation (turn)', 'A turn spins it round.'],
  enlargement: ['enlargement (bigger)', 'An enlargement makes it bigger but keeps the same shape.'],
};

function nameMove(rng: Rng): Draft {
  const how = pick(rng, Object.keys(MOVES) as Move[]);
  const [answer, tell] = MOVES[how];
  return {
    kind: 'text',
    prompt: 'The blue flag moved to make the pink flag. What happened to it?',
    answer,
    wrong: wrongOnes(answer, Object.values(MOVES)),
    hint: 'Is it the same size? Is it still the same way up? Is it facing the same way?',
    steps: ['Compare the two flags.', tell, `It is ${how === 'enlargement' ? 'an' : 'a'} ${answer}`],
    picture: { type: 'moved', how },
  };
}

function movePoint(rng: Rng): Draft {
  const [x, y] = until((): Spot => [int(rng, -5, 5), int(rng, -5, 5)], ([a, b]) => a !== 0 && b !== 0 && Math.abs(a) !== Math.abs(b));
  const [how, target, steps] = pick(rng, [
    ['Reflect it in the y-axis', [-x, y], ['The y-axis goes up and down, so it is the mirror.', 'Left and right swap. Up and down stay the same.']],
    ['Reflect it in the x-axis', [x, -y], ['The x-axis goes from side to side, so it is the mirror.', 'Up and down swap. Left and right stay the same.']],
    ['Rotate it 180° about (0, 0)', [-x, -y], ['A half turn goes straight through the middle and out the other side.', 'Both numbers swap sign.']],
    ['Rotate it 90° clockwise about (0, 0)', [y, -x], ['Draw a line from (0, 0) to the point, then turn it a quarter turn.', `It was ${Math.abs(x)} along and ${Math.abs(y)} up or down. Those two swap over.`]],
  ] as const);
  return {
    kind: 'point',
    prompt: `The point is at (${x}, ${y}). ${how}. Mark where it lands.`,
    size: 6,
    target: [target[0], target[1]],
    from: [x, y],
    hint: /Reflect/.test(how) ? 'It ends up just as far from the mirror line, on the other side.' : 'It stays the same distance from (0, 0).',
    steps: [...steps, `It lands on (${target[0]}, ${target[1]})`],
    picture: { type: 'grid', size: 6, points: [[x, y], [target[0], target[1]]] },
  };
}

export const symmetry: Skill = {
  id: 'symmetry', name: 'Symmetry and moves', strand: 'Geometry',
  levels: [
    { year: 3, make: mirrorSquare, idea: 'A fold works like a mirror. Everything lands just as far from the line, but on the other side.' },
    { year: 4, make: foldsOrTurns(false), idea: 'A line of symmetry is a fold where both halves match exactly. Try it down, across and corner to corner.' },
    { year: 5, make: nameMove, idea: 'Shapes can slide, flip, turn or grow. Look at which way it faces, and whether it is the same size.' },
    { year: 6, make: foldsOrTurns(true), idea: 'Spin the shape slowly in your mind. Count each time it fits exactly where it started.' },
    { year: 7, make: movePoint, idea: [[/Reflect/, 'A reflection lands just as far from the mirror line, on the other side. Only one of the numbers changes sign.'], [/./, 'When you rotate a point about (0, 0), it stays the same distance away. Turn the line that joins them.']] },
  ],
};

function enlarge(rng: Rng): Draft {
  const [a, b] = until(() => [int(rng, 2, 9), int(rng, 3, 12)] as const, ([x, y]) => x < y);
  const k = until(() => int(rng, 2, 6), (n) => n !== a && n !== b);
  if (flip(rng)) {
    return {
      kind: 'number',
      prompt: `A photo is ${a} cm wide and ${b} cm long. It is enlarged by a scale factor of ${k}. How long is it now?`,
      answer: rat(b * k),
      unit: 'cm',
      mistakes: not(b * k, [slip(b + k, 'A scale factor means multiply, not add.'), slip(a * k, 'That is how wide it is now.'), slip(b * k * k, 'Only multiply by the scale factor once for a length.')]),
      hint: `Every side gets ${k} times as long.`,
      steps: [`Every side is multiplied by ${k}.`, `It was ${b} cm long.`, `${b} × ${k} = ${b * k} cm`],
      picture: { type: 'similar', small: [`${b} cm`, `${a} cm`], big: ['?', ''] },
    };
  }
  return {
    kind: 'number',
    prompt: `A photo is ${b} cm long. A bigger copy is ${b * k} cm long. What is the scale factor?`,
    answer: rat(k),
    mistakes: not(k, [slip(b * k - b, 'A scale factor tells you what to multiply by, not what to add.'), slip(k + 1, `${b} × ${k + 1} = ${b * (k + 1)}, which is too long.`), slip(k - 1, `${b} × ${k - 1} = ${b * (k - 1)}, which is too short.`)]),
    hint: `What times ${b} makes ${b * k}?`,
    steps: ['The scale factor tells you what to multiply by.', `${b} × ? = ${b * k}`, `${b * k} ÷ ${b} = ${k}`],
    picture: { type: 'similar', small: [`${b} cm`, ''], big: [`${b * k} cm`, ''] },
  };
}

function similarSide(rng: Rng): Draft {
  const [a, b] = until(() => [int(rng, 2, 9), int(rng, 3, 12)] as const, ([x, y]) => x < y);
  const k = pick(rng, [rat(2), rat(3), rat(4), rat(5), rat(3, 2), rat(5, 2)].filter((v) => (a * v.n) % v.d === 0 && (b * v.n) % v.d === 0));
  const [A, B] = [mul(rat(a), k).n, mul(rat(b), k).n];
  return {
    kind: 'number',
    prompt: `These two rectangles are similar. The small one is ${b} cm by ${a} cm. The big one is ${B} cm long. How wide is it?`,
    answer: rat(A),
    unit: 'cm',
    mistakes: not(A, [slip(a + B - b, 'Similar shapes multiply. You added the same amount to both sides.'), slip(rat(a * k.d, k.n), 'The big one should be wider than the small one.'), slip(a * B, `Find the scale factor first: ${B} ÷ ${b}.`)]),
    hint: `How many times longer is ${B} than ${b}?`,
    steps: [`Scale factor: ${B} ÷ ${b} = ${k.d === 1 ? k.n : k.n / k.d}`, 'Every side is multiplied by the same amount.', `${a} × ${k.d === 1 ? k.n : k.n / k.d} = ${A} cm`],
    picture: { type: 'similar', small: [`${b} cm`, `${a} cm`], big: [`${B} cm`, '?'] },
  };
}

function areaScale(rng: Rng): Draft {
  const solid = rng() < 0.4;
  const k = int(rng, 2, solid ? 4 : 6);
  const base = until(() => int(rng, 3, 12), (n) => n !== k);
  const power = solid ? 3 : 2;
  const by = k ** power;
  const unit = solid ? 'cm³' : 'cm²';
  return {
    kind: 'number',
    prompt: `A ${solid ? 'box has a volume' : 'shape has an area'} of ${base} ${unit}. Every side is made ${k} times as long. What is its new ${solid ? 'volume' : 'area'}?`,
    answer: rat(base * by),
    unit,
    mistakes: not(base * by, [slip(base * k, `The sides are ${k} times as long, but it grows ${solid ? 'three' : 'two'} ways.`), slip(base * k * power, `Multiply by ${k} ${solid ? 'three times' : 'twice'}. Do not multiply by ${k * power}.`), slip(base * k ** (solid ? 2 : 3), solid ? 'That is how an area grows. Volume grows three ways.' : 'That is how a volume grows. Area grows two ways.')]),
    hint: solid ? 'It gets longer, wider and higher.' : 'It gets longer and it gets wider.',
    steps: [`It grows ${solid ? 'three' : 'two'} ways, by ${k} each time.`, `${Array.from({ length: power }, () => k).join(' × ')} = ${by}`, `${base} × ${by} = ${base * by} ${unit}`],
  };
}

export const similar: Skill = {
  id: 'similar', name: 'Similar shapes', strand: 'Geometry',
  levels: [
    { year: 8, make: enlarge, idea: 'A scale factor multiplies every side by the same amount. The shape stays the same, just bigger.' },
    { year: 10, make: similarSide, idea: 'Find a side you know on both shapes. That tells you the scale factor, and it works for every other side.' },
    { year: 10, make: areaScale, idea: 'If the sides double, the area is 2 × 2 = 4 times as big, and the volume is 2 × 2 × 2 = 8 times.' },
  ],
};
