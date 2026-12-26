import { decimal, div, mul, num, rat, same, write, type Rat } from '../rational';
import type { Story } from '../story';
import { bracketed, flip, int, PAINTS, pick, plural, shuffled, slip, until, wrongOnes, type Rng } from '../tools';
import type { Draft, Mistake, Skill } from '../types';

const not = (answer: Rat, mistakes: Mistake[]): Mistake[] => mistakes.filter(({ value }) => !same(value, answer));

const RECTANGLE_ROWS = 'Count one row, then see how many rows there are. It’s quicker than counting every square.';

function countSquares(rng: Rng): Draft {
  const [w, h] = until(() => [int(rng, 2, 6), int(rng, 2, 5)] as const, ([x, y]) => x > y && x * y !== 2 * (x + y));
  return {
    kind: 'number',
    prompt: 'How many squares cover this shape?',
    answer: rat(w * h),
    mistakes: not(rat(w * h), [slip(w + h, 'That is one row and one column. Count every square.'), slip(2 * (w + h), 'That is the distance around the edge.'), slip(w * h - w, 'One row was missed.')]),
    hint: 'Count one row. How many rows are there?',
    steps: [`Each row has ${w} squares.`, `There are ${h} rows.`, `${h} × ${w} = ${w * h}`],
    picture: { type: 'tiles', wide: w, high: h, squares: true },
  };
}

const aroundEdge = (easy: boolean) => (rng: Rng, story: Story): Draft => {
  const [w, h] = until(() => (easy ? [int(rng, 2, 9), int(rng, 2, 5)] : [int(rng, 4, 14), int(rng, 3, 9)]) as [number, number], ([x, y]) => x > y && x * y !== 2 * (x + y));
  const answer = 2 * (w + h);
  return {
    kind: 'number',
    prompt: `A ${pick(rng, story.plots)} is ${w} m long and ${h} m wide. ${easy ? 'How far is it all the way around the edge?' : 'What is its perimeter?'}`,
    answer: rat(answer),
    unit: 'm',
    mistakes: not(rat(answer), [slip(w + h, 'That is only two of the four sides.'), slip(w * h, 'That is the area inside. Go around the edge instead.')]),
    hint: easy ? 'There are four sides to add up.' : 'Perimeter means all the way around the edge. There are four sides.',
    steps: [`One long side and one short side: ${w} + ${h} = ${w + h}`, 'There are two of each.', `${w + h} × 2 = ${answer} m`],
    picture: { type: 'tiles', wide: w, high: h, labels: [`${w} m`, `${h} m`] },
  };
};

function rectangleArea(rng: Rng, story: Story): Draft {
  const [w, h] = until(() => [int(rng, 3, 12), int(rng, 2, 9)] as const, ([x, y]) => x > y && x * y !== 2 * (x + y));
  return {
    kind: 'number',
    prompt: `A ${pick(rng, story.plots)} is ${w} m long and ${h} m wide. What is its area?`,
    answer: rat(w * h),
    unit: 'm²',
    mistakes: not(rat(w * h), [slip(2 * (w + h), 'That is the distance around the edge. Area is the space inside.'), slip(w + h, 'Area is length times width, not added.')]),
    hint: 'How many 1 m squares fit in one row? How many rows?',
    steps: [`Each row has ${w} squares.`, `There are ${h} rows.`, `${w} × ${h} = ${w * h} m²`],
    picture: { type: 'tiles', wide: w, high: h, labels: [`${w} m`, `${h} m`] },
  };
}

function triangleArea(rng: Rng): Draft {
  const [b, h] = until(() => [int(rng, 3, 12), int(rng, 3, 10)] as const, ([x, y]) => x !== y && (x * y) % 2 === 0);
  return {
    kind: 'number',
    prompt: `A right-angled sail is ${b} m along the bottom and ${h} m high. What is its area?`,
    answer: rat((b * h) / 2),
    unit: 'm²',
    mistakes: not(rat((b * h) / 2), [slip(b * h, 'That is the whole rectangle. A triangle is half of it.'), slip(b + h, 'Multiply the sides, then halve.')]),
    hint: 'Two of these sails make a rectangle.',
    steps: [`The rectangle would be ${b} × ${h} = ${b * h} m²`, 'The sail is half of that.', `${b * h} ÷ 2 = ${(b * h) / 2} m²`],
    picture: { type: 'right-triangle', a: `${h} m`, b: `${b} m`, c: '' },
  };
}

function missingSide(rng: Rng): Draft {
  const [w, h] = until(() => [int(rng, 4, 15), int(rng, 3, 9)] as const, ([x, y]) => x > y);
  return {
    kind: 'number',
    prompt: `A rectangle has an area of ${w * h} m². It is ${h} m wide. How long is it?`,
    answer: rat(w),
    unit: 'm',
    mistakes: not(rat(w), [slip(w * h - h, 'Area is length times width, so undo it by dividing.'), slip(rat(w * h, 2 * h), 'Only halve it for a triangle.'), slip(w * h * h, 'Divide the area by the side you know.')]),
    hint: `What times ${h} makes ${w * h}?`,
    steps: ['Area = length × width', `${w * h} ÷ ${h}`, `It is ${w} m long`],
    picture: { type: 'tiles', wide: w, high: h, labels: ['?', `${h} m`] },
  };
}

function cutCorner(rng: Rng): Draft {
  const [W, H] = [int(rng, 6, 12), int(rng, 5, 9)];
  const [cw, ch] = [int(rng, 2, 4), int(rng, 2, 3)];
  const answer = W * H - cw * ch;
  return {
    kind: 'number',
    prompt: `A deck is ${W} m by ${H} m. A ${cw} m by ${ch} m corner is cut out for a tree. What area is left?`,
    answer: rat(answer),
    unit: 'm²',
    mistakes: not(rat(answer), [slip(W * H, 'That is the whole deck. Take away the corner.'), slip((W - cw) * (H - ch), 'Only one corner is gone, not a whole strip off each side.'), slip(W * H + cw * ch, 'The corner is cut out, so take it away.')]),
    hint: 'Find the whole deck first. Then take away the corner.',
    steps: [`Whole deck: ${W} × ${H} = ${W * H} m²`, `Corner: ${cw} × ${ch} = ${cw * ch} m²`, `${W * H} - ${cw * ch} = ${answer} m²`],
    picture: { type: 'tiles', wide: W, high: H, labels: [`${W} m`, `${H} m`], missing: [cw, ch] },
  };
}

function slantedArea(rng: Rng): Draft {
  if (flip(rng)) {
    const [b, h] = until(() => [int(rng, 5, 12), int(rng, 3, 9)] as const, ([x, y]) => x > y);
    return {
      kind: 'number',
      prompt: `A parallelogram has a base of ${b} cm and a height of ${h} cm. What is its area?`,
      answer: rat(b * h),
      unit: 'cm²',
      mistakes: not(rat(b * h), [slip(rat(b * h, 2), 'Only halve it for a triangle.'), slip(2 * (b + h), 'That is about the edge. Area is the space inside.'), slip(b + h, 'Multiply them. Do not add.')]),
      hint: 'Cut a triangle off one end and slide it to the other. What shape do you get?',
      steps: ['Slide the end piece across and it makes a rectangle.', 'So area = base × height.', `${b} × ${h} = ${b * h} cm²`],
      picture: { type: 'slanted', shape: 'parallelogram', base: `${b} cm`, high: `${h} cm`, top: '' },
    };
  }
  const [a, b, h] = until(() => [int(rng, 3, 8), int(rng, 6, 14), int(rng, 3, 10)] as const, ([x, y, z]) => y - x >= 2 && ((x + y) * z) % 2 === 0);
  const answer = ((a + b) * h) / 2;
  return {
    kind: 'number',
    prompt: `A trapezium has parallel sides of ${a} cm and ${b} cm. It is ${h} cm high. What is its area?`,
    answer: rat(answer),
    unit: 'cm²',
    mistakes: not(rat(answer), [slip((a + b) * h, 'That is two of them put together. Now halve it.'), slip(b * h, `The top is only ${a} cm, so it is less than that.`), slip(a * h, `The bottom is ${b} cm, so it is more than that.`)]),
    hint: 'Two of these fit together to make a parallelogram.',
    steps: [`Add the parallel sides: ${a} + ${b} = ${a + b}`, `Times the height: ${a + b} × ${h} = ${(a + b) * h}`, `Halve it: ${(a + b) * h} ÷ 2 = ${answer} cm²`],
    picture: { type: 'slanted', shape: 'trapezium', base: `${b} cm`, high: `${h} cm`, top: `${a} cm` },
  };
}

export const area: Skill = {
  id: 'area', name: 'Area and perimeter', strand: 'Measurement',
  levels: [
    { year: 3, make: (rng, story) => (flip(rng) ? countSquares(rng) : aroundEdge(true)(rng, story)), idea: [[/squares/, RECTANGLE_ROWS], [/./, 'Imagine walking all the way round the edge. Opposite sides match, so you walk each length twice.']] },
    { year: 4, make: (rng, story) => (flip(rng) ? rectangleArea : aroundEdge(false))(rng, story), idea: [[/area/, 'Area is how much space is inside. Long times wide counts all the squares in one go.'], [/./, 'Perimeter is the walk around the edge. Add one long side and one short side, then double it.']] },
    { year: 6, make: triangleArea, idea: 'A right-angled triangle is half of a rectangle. Find the area of the rectangle, then halve it.' },
    { year: 7, make: (rng) => (flip(rng) ? missingSide : cutCorner)(rng), idea: [[/corner/, 'Pretend the missing corner is still there. Find the whole area, then take the corner away.'], [/./, 'Area is long times wide. If you know the area and one side, divide to find the other side.']] },
    { year: 8, make: slantedArea, idea: [[/parallelogram/, 'Cut a piece off one end and slide it to the other. Now it is a rectangle, so times base by height.'], [/./, 'Two matching trapeziums make a parallelogram. Add the parallel sides, times by the height, then halve.']] },
  ],
};

const hourAfter = (h: number): number => (h % 12) + 1;
const clockTime = (h: number, m: number): string => `${h}:${`${m}`.padStart(2, '0')}`;

function onTheHour(rng: Rng): Draft {
  const hour = int(rng, 1, 12);
  const next = hourAfter(hour);
  const other = until(() => int(rng, 1, 12), (h) => h !== hour && h !== next && h !== 12);
  return {
    kind: 'text',
    prompt: 'What time is it?',
    answer: `${hour} o’clock`,
    wrong: wrongOnes(`${hour} o’clock`, [['12 o’clock', 'The long hand is on 12. The short hand shows the hour.'], [`${next} o’clock`, 'Look at the short hand. It shows the hour.'], [`${other} o’clock`, 'Look at the short hand. It shows the hour.'], [`${hourAfter(next)} o’clock`, 'Look at the short hand. It shows the hour.'], [`${hourAfter(hourAfter(next))} o’clock`, 'Look at the short hand. It shows the hour.']]),
    hint: 'Which number is the short hand pointing to?',
    steps: ['The long hand points up, so it is o’clock.', `The short hand points to ${hour}.`, `It is ${hour} o’clock`],
    picture: { type: 'clock', hour, minute: 0 },
  };
}

function halvesAndQuarters(rng: Rng): Draft {
  const hour = int(rng, 1, 12);
  const next = hourAfter(hour);
  const minute = pick(rng, [15, 30, 45]);
  const notYet = `The short hand has not reached ${next} yet.`;
  const down = 'For half past, the long hand points straight down.';
  const [answer, wrong, steps] = {
    15: [`quarter past ${hour}`, [[`quarter to ${hour}`, 'The long hand is on the right side, so it is past.'], [`half past ${hour}`, down], [`quarter past ${next}`, notYet]], ['The long hand is on the 3, so it is quarter past.', `The short hand is just after ${hour}.`]] as const,
    30: [`half past ${hour}`, [[`half past ${next}`, notYet], [`${hour} o’clock`, 'For o’clock, the long hand points straight up.'], [`quarter past ${hour}`, 'For quarter past, the long hand is on the 3.']], ['The long hand points down, so it is half past.', `The short hand is halfway past ${hour}.`]] as const,
    45: [`quarter to ${next}`, [[`quarter to ${hour}`, `The short hand has gone past ${hour}. It is nearly at ${next}.`], [`quarter past ${next}`, 'The long hand is on the left side, so it is quarter to.'], [`half past ${hour}`, down]], ['The long hand is on the 9, so it is quarter to.', `The short hand is just before ${next}.`]] as const,
  }[minute as 15 | 30 | 45];
  return {
    kind: 'text',
    prompt: 'What time is it?',
    answer,
    wrong: wrongOnes(answer, wrong),
    hint: 'If the long hand is on the right, it is past. On the left, it is to.',
    steps: [...steps, `It is ${answer}`],
    picture: { type: 'clock', hour, minute },
  };
}

function fiveMinutes(rng: Rng): Draft {
  const hour = int(rng, 1, 12);
  const next = hourAfter(hour);
  const five = until(() => int(rng, 1, 11), (f) => f !== 6 && f !== hour && f !== next);
  const minute = five * 5;
  const answer = clockTime(hour, minute);
  return {
    kind: 'text',
    prompt: 'What time is it?',
    answer,
    wrong: wrongOnes(answer, [
      [clockTime(five, hour === 12 ? 0 : hour * 5), 'The hands are swapped. The short hand shows the hour.'],
      [clockTime(hour, five), `When the long hand is on ${five}, count in fives.`],
      [clockTime(next, minute), `The short hand has not reached ${next} yet.`],
    ]),
    hint: 'Read the short hand first. Then count in fives for the long hand.',
    steps: [`The short hand has not reached ${next} yet, so the hour is ${hour}.`, `The long hand is on ${five}: ${five} × 5 = ${minute} minutes.`, `It is ${answer}`],
    picture: { type: 'clock', hour, minute },
  };
}

function toTheMinute(rng: Rng): Draft {
  const hour = int(rng, 1, 12);
  const next = hourAfter(hour);
  const minute = until(() => int(rng, 3, 57), (m) => m % 5 !== 0 && Math.floor(m / 5) !== hour);
  const five = Math.floor(minute / 5);
  const extra = minute % 5;
  const answer = clockTime(hour, minute);
  return {
    kind: 'text',
    prompt: 'What time is it?',
    answer,
    wrong: wrongOnes(answer, [
      [clockTime(hour, five * 5), `The long hand has gone ${extra} little mark${plural(extra)} past the ${five || 12}.`],
      [clockTime(next, minute), `The short hand has not reached ${next} yet.`],
      [clockTime(hour, five * 5 + 5), `The long hand has not reached the ${five + 1} yet.`],
      [clockTime(hour, minute === 58 ? 56 : minute + 1), 'Count the little marks again.'],
    ].filter(([label]) => !label!.endsWith(':60')) as [string, string][]),
    hint: 'Count in fives to the last big number, then count the little marks.',
    steps: [`The hour is ${hour}, because the short hand is between ${hour} and ${next}.`, `The long hand is ${five ? `past the ${five}: ${five * 5}` : 'past the 12: 0'} and ${extra} more minute${plural(extra)}.`, `It is ${answer}`],
    picture: { type: 'clock', hour, minute },
  };
}

export const clock: Skill = {
  id: 'clock', name: 'Telling the time', strand: 'Measurement',
  levels: [
    { year: 1, make: onTheHour, idea: 'The short hand shows the hour. If the long hand points straight up, it’s something o’clock.' },
    { year: 2, make: halvesAndQuarters, idea: 'If the long hand is on the right side, we say past. If it’s on the left side, we say to, because the next hour is coming.' },
    { year: 3, make: fiveMinutes, idea: 'Each big number on the clock is 5 minutes. Read the short hand first, then count in fives for the long hand.' },
    { year: 4, make: toTheMinute, idea: 'Every little mark is one minute. Count in fives to the last big number, then add the little marks.' },
  ],
};

function compareRibbons(rng: Rng): Draft {
  const longest = flip(rng);
  const lengths = until(() => PAINTS.map(() => int(rng, 3, 12)), (l) => {
    const sorted = [...l].sort((a, b) => a - b);
    return new Set(l).size === 4 && sorted[3]! - sorted[2]! >= 2 && sorted[1]! - sorted[0]! >= 2;
  });
  const ribbons = shuffled(rng, PAINTS).map((color, i) => ({ color, long: lengths[i]! }));
  const { color: answer } = [...ribbons].sort((a, b) => (longest ? b.long - a.long : a.long - b.long))[0]!;
  return {
    kind: 'text',
    prompt: `Which ribbon is the ${longest ? 'longest' : 'shortest'}?`,
    answer,
    wrong: ribbons.filter(({ color }) => color !== answer).map(({ color }) => ({ label: color, why: `The ${answer} one is ${longest ? 'longer' : 'shorter'} than that.` })),
    hint: `They all start in the same place. Which one goes the ${longest ? 'furthest' : 'least far'}?`,
    steps: ['They all start in the same place.', `Look at where each one ends.`, `The ${longest ? 'longest' : 'shortest'} is ${answer}`],
    picture: { type: 'ribbons', ribbons },
  };
}

function readRuler(rng: Rng): Draft {
  const long = int(rng, 3, 11);
  return {
    kind: 'number',
    prompt: 'How long is the pencil?',
    answer: rat(long),
    unit: 'cm',
    mistakes: [slip(long + 1, 'Count the spaces, not the lines. Start from 0.'), slip(long - 1, 'Look at where the tip of the pencil stops.'), slip(12, 'That is how long the ruler is.')],
    hint: 'Look at the number under the tip of the pencil.',
    steps: ['The pencil starts at 0.', 'Look at the number under the tip.', `It is ${long} cm long`],
    picture: { type: 'ruler', long, most: 12 },
  };
}

const TOOLS: readonly (readonly [what: string, unit: string, why: string])[] = [
  ['how long a pencil is', 'centimetres', 'length'], ['how long a leaf is', 'centimetres', 'length'], ['how tall a house is', 'metres', 'length'], ['how long a playground is', 'metres', 'length'],
  ['how heavy a dog is', 'kilograms', 'weight'], ['how heavy a grape is', 'grams', 'weight'], ['how heavy a feather is', 'grams', 'weight'], ['how much water is in a bath', 'litres', 'liquid'], ['how much medicine is on a spoon', 'millilitres', 'liquid'],
];
const UNIT_KIND: Record<string, string> = { centimetres: 'length', metres: 'length', kilograms: 'weight', grams: 'weight', litres: 'liquid', millilitres: 'liquid' };
const SAYS: Record<string, string> = { length: 'how long things are', weight: 'how heavy things are', liquid: 'how much liquid there is' };

function sensibleUnit(rng: Rng): Draft {
  if (flip(rng)) return wholeUnits(rng);
  const [what, answer, kind] = pick(rng, TOOLS);
  const units = Object.keys(UNIT_KIND);
  const twin = units.find((u) => u !== answer && UNIT_KIND[u] === kind)!;
  const big = ['metres', 'kilograms', 'litres'].includes(twin);
  return {
    kind: 'text',
    prompt: `Which would you use to measure ${what}?`,
    answer,
    wrong: wrongOnes(answer, [[twin, `One ${twin.slice(0, -1)} is too ${big ? 'big' : 'small'} for that.`], ...shuffled(rng, units.filter((u) => UNIT_KIND[u] !== kind)).map((u) => [u, `We use ${u} for ${SAYS[UNIT_KIND[u]!]}.`] as const)]),
    hint: `Is it about length, weight or liquid? Is it big or small?`,
    steps: [`This is about ${SAYS[kind]}.`, `It is ${big ? 'small' : 'big'}, so use a ${big ? 'small' : 'big'} unit.`, `Use ${answer}`],
  };
}

function wholeUnits(rng: Rng): Draft {
  const [bigger, smaller, k, unit] = pick(rng, [['metre', 'centimetres', 100, 'cm'], ['kilogram', 'grams', 1000, 'g'], ['litre', 'millilitres', 1000, 'mL']] as const);
  const n = int(rng, 2, 9);
  return {
    kind: 'number',
    prompt: `How many ${smaller} are in ${n} ${bigger}s?`,
    answer: rat(n * k),
    unit,
    mistakes: [slip(n * (k === 100 ? 1000 : 100), `There are ${k} ${smaller} in one ${bigger}.`), slip(n * 10, `There are ${k} ${smaller} in one ${bigger}, not 10.`), slip(k, `That is just one ${bigger}. There are ${n}.`)],
    hint: `How many ${smaller} are in one ${bigger}?`,
    steps: [`1 ${bigger} is ${k} ${smaller}.`, `There are ${n} of them.`, `${n} × ${k} = ${n * k}`],
  };
}

function mixedUnits(rng: Rng): Draft {
  const [bigger, smaller, name, k] = pick(rng, [['m', 'cm', 'centimetres', 100], ['kg', 'g', 'grams', 1000], ['L', 'mL', 'millilitres', 1000], ['km', 'm', 'metres', 1000]] as const);
  const n = int(rng, 1, 9);
  const extra = k === 100 ? int(rng, 5, 95) : int(rng, 1, 18) * 50;
  const total = n * k + extra;
  return {
    kind: 'number',
    prompt: `Write ${n} ${bigger} ${extra} ${smaller} in ${name}.`,
    answer: rat(total),
    unit: smaller,
    mistakes: not(rat(total), [slip(n * (k === 100 ? 1000 : 100) + extra, `There are ${k} ${smaller} in 1 ${bigger}.`), slip(n + extra, `The ${n} is in ${bigger}, so change it to ${smaller} first.`), slip(n * k, `Do not forget the extra ${extra} ${smaller}.`)]),
    hint: `Change the ${n} ${bigger} into ${smaller} first.`,
    steps: [`1 ${bigger} = ${k} ${smaller}`, `${n} ${bigger} = ${n * k} ${smaller}`, `${n * k} + ${extra} = ${total} ${smaller}`],
  };
}

type Swap = readonly [bigger: string, smaller: string, name: string, bigName: string, k: number];
const LENGTHS: readonly Swap[] = [['m', 'cm', 'centimetres', 'metres', 100], ['cm', 'mm', 'millimetres', 'centimetres', 10]];
const HEAVY: readonly Swap[] = [['kg', 'g', 'grams', 'kilograms', 1000], ['L', 'mL', 'millilitres', 'litres', 1000], ['km', 'm', 'metres', 'kilometres', 1000]];

const convert = (kinds: readonly Swap[]) => (rng: Rng): Draft => {
  const [bigger, smaller, name, bigName, k] = pick(rng, kinds);
  const value = until(() => rat(int(rng, k === 1000 ? 3 : 12, 98) * (k > 10 && flip(rng) ? 10 : 1), k > 10 && flip(rng) ? 100 : 10), (v) => v.d > 1);
  const small = mul(value, rat(k));
  const down = flip(rng);
  const other = rat(k === 1000 ? 100 : k * 10);
  return down
    ? {
        kind: 'number', prompt: `Write ${decimal(value)} ${bigger} in ${name}.`, answer: small, unit: smaller,
        mistakes: not(small, [slip(mul(value, other), `There are ${k} ${smaller} in 1 ${bigger}.`), slip(div(value, rat(k)), `${name[0]!.toUpperCase()}${name.slice(1)} are smaller, so you need more of them.`), slip(mul(value, rat(k === 10 ? 1000 : 10)), `There are ${k} ${smaller} in 1 ${bigger}.`)]),
        hint: `How many ${name} are in 1 ${bigger}?`,
        steps: [`1 ${bigger} = ${k} ${smaller}`, `Smaller units, so there are more of them. Multiply by ${k}.`, `${decimal(value)} × ${k} = ${write(small)} ${smaller}`],
      }
    : {
        kind: 'number', prompt: `Write ${write(small)} ${smaller} in ${bigName}.`, answer: value, unit: bigger,
        mistakes: not(value, [slip(div(small, other), `There are ${k} ${smaller} in 1 ${bigger}.`), slip(mul(small, rat(k)), `${bigName[0]!.toUpperCase()}${bigName.slice(1)} are bigger, so you need fewer of them.`), slip(div(small, rat(k === 10 ? 1000 : 10)), `There are ${k} ${smaller} in 1 ${bigger}.`)]),
        hint: `How many ${name} are in 1 ${bigger}?`,
        steps: [`1 ${bigger} = ${k} ${smaller}`, `Bigger units, so there are fewer of them. Divide by ${k}.`, `${write(small)} ÷ ${k} = ${decimal(value)} ${bigger}`],
      };
};

function areaUnits(rng: Rng): Draft {
  const [bigger, smaller, k, why, short] = pick(rng, [
    ['cm²', 'mm²', 100, '1 cm is 10 mm, so 1 cm² is 10 × 10 mm²', 10],
    ['m²', 'cm²', 10000, '1 m is 100 cm, so 1 m² is 100 × 100 cm²', 100],
    ['cm³', 'mm³', 1000, '1 cm is 10 mm, so 1 cm³ is 10 × 10 × 10 mm³', 10],
    ['L', 'cm³', 1000, '1 L is 1000 mL, and 1 mL fills 1 cm³', 100],
    ['m³', 'L', 1000, '1 m³ is 1,000,000 cm³, and 1000 cm³ is 1 L', 100],
  ] as const);
  const n = int(rng, 2, 9);
  return {
    kind: 'number',
    prompt: `How many ${smaller} are in ${n} ${bigger}?`,
    answer: rat(n * k),
    unit: smaller,
    mistakes: [slip(n * short, `${why}.`), slip(n * k * 10, `${why}.`), slip(k, `That is just 1 ${bigger}. There are ${n}.`)],
    hint: bigger === 'L' ? 'How many mL are in a litre? How big is 1 mL?' : bigger === 'm³' ? 'How many litres fit in a box 1 m long, 1 m wide and 1 m high?' : `Picture 1 ${bigger}. How many ${smaller} fit along each side?`,
    steps: [`${why}.`, `So 1 ${bigger} = ${write(k)} ${smaller}`, `${n} × ${write(k)} = ${write(n * k)} ${smaller}`],
  };
}

const SMALLER = 'Going to a smaller unit means more of them, so times. Going to a bigger unit means fewer, so divide.';

export const units: Skill = {
  id: 'units', name: 'Measuring and units', strand: 'Measurement',
  levels: [
    { year: 1, make: compareRibbons, idea: 'Line things up at one end. Then look at the other end to see which one goes further.' },
    { year: 2, make: readRuler, idea: 'Put one end at 0 on the ruler. The number at the other end tells you how long it is.' },
    { year: 3, make: sensibleUnit, idea: [[/Which/, 'First think about what you are measuring. Then pick a small unit for small things and a big one for big things.'], [/./, 'Know how many small units make one big one. Then times by how many big ones you have.']] },
    { year: 4, make: mixedUnits, idea: 'You can only add things in the same unit. Change the big unit into small ones first, then add the rest.' },
    { year: 5, make: convert(LENGTHS), idea: SMALLER },
    { year: 6, make: convert(HEAVY), idea: SMALLER },
    { year: 8, make: areaUnits, idea: 'Area goes two ways and volume goes three ways. So times the change twice for area, and three times for volume.' },
  ],
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SEASONS = ['summer', 'autumn', 'winter', 'spring'];
const seasonOf = (month: number): string => SEASONS[Math.floor(((month + 1) % 12) / 3)]!;

function monthsAndSeasons(rng: Rng): Draft {
  const m = int(rng, 0, 11);
  const name = MONTHS[m]!;
  if (flip(rng)) {
    const answer = seasonOf(m);
    const first = SEASONS.indexOf(answer) * 3 + 11;
    const three = [0, 1, 2].map((i) => MONTHS[(first + i) % 12]!);
    return {
      kind: 'text',
      prompt: `In New Zealand, which season is ${name} in?`,
      answer,
      wrong: SEASONS.filter((s) => s !== answer).map((label) => ({ label, why: `${name} is one of the three ${answer} months.` })),
      hint: 'In New Zealand, summer starts in December.',
      steps: ['Each season has three months.', `${three.join(', ')} go together.`, `${name} is in ${answer}`],
    };
  }
  const after = flip(rng);
  const at = (step: number): string => MONTHS[(m + step + 24) % 12]!;
  const answer = at(after ? 1 : -1);
  return {
    kind: 'text',
    prompt: `Which month comes just ${after ? 'after' : 'before'} ${name}?`,
    answer,
    wrong: wrongOnes(answer, [[at(after ? -1 : 1), `That one comes ${after ? 'before' : 'after'} ${name}.`], [at(after ? 2 : -2), 'That is one month too far.'], [at(after ? 3 : -3), 'That is too far. Just move one month.']]),
    hint: 'Say the months in order.',
    steps: [`Say the months in order.`, after ? `${at(-1)}, ${name} ...` : `... ${name}, ${at(1)}`, `It is ${answer}`],
  };
}

const TIMES: readonly (readonly [big: string, small: string, k: number])[] = [['week', 'days', 7], ['hour', 'minutes', 60], ['minute', 'seconds', 60], ['day', 'hours', 24], ['year', 'months', 12]];

function timeUnits(rng: Rng): Draft {
  const [big, small, k] = pick(rng, TIMES);
  const n = int(rng, 2, k === 24 ? 3 : k === 60 ? 5 : 6);
  return {
    kind: 'number',
    prompt: `How many ${small} are in ${n} ${big}s?`,
    answer: rat(n * k),
    mistakes: not(rat(n * k), [slip(n * (k === 60 ? 100 : 10), `There are ${k} ${small} in one ${big}.`), slip(k, `That is just one ${big}. There are ${n}.`), slip(n + k, `${n} lots of ${k} means times, not add.`)]),
    hint: `How many ${small} are in one ${big}?`,
    steps: [`One ${big} is ${k} ${small}.`, `There are ${n} ${big}s.`, `${n} × ${k} = ${n * k}`],
  };
}

function mixedTimes(rng: Rng): Draft {
  const [big, small, k] = pick(rng, TIMES);
  const n = int(rng, 1, k === 24 ? 3 : 4);
  const extra = int(rng, 2, k === 60 ? 11 : k - 1) * (k === 60 ? 5 : 1);
  const total = n * k + extra;
  return {
    kind: 'number',
    prompt: `How many ${small} are in ${n} ${big}${plural(n)} and ${extra} ${small}?`,
    answer: rat(total),
    mistakes: not(rat(total), [slip(n * (k === 60 ? 100 : 10) + extra, `There are ${k} ${small} in one ${big}.`), slip(n * k, `Do not forget the extra ${extra} ${small}.`), slip(n + extra, `Change the ${big}${plural(n)} into ${small} first.`)]),
    hint: `Change the ${n} ${big}${plural(n)} into ${small} first.`,
    steps: [`One ${big} is ${k} ${small}.`, `${n} × ${k} = ${n * k}`, `${n * k} + ${extra} = ${total}`],
  };
}

const ampm = (minutes: number): string => {
  const [h, m] = [Math.floor(minutes / 60) % 24, minutes % 60];
  return `${clockTime(h % 12 || 12, m)} ${h < 12 ? 'a.m.' : 'p.m.'}`;
};
const h24 = (minutes: number): string => `${`${Math.floor(minutes / 60) % 24}`.padStart(2, '0')}:${`${minutes % 60}`.padStart(2, '0')}`;

function bigClock(rng: Rng): Draft {
  const pm = rng() < 0.75;
  const hour = pm ? int(rng, 13, 23) : int(rng, 1, 9);
  const t = hour * 60 + int(rng, 1, 11) * 5;
  const to24 = flip(rng);
  const wrongTimes = [t + (pm ? -720 : 720), t - (pm ? 120 : 60), t + (pm ? -60 : 60), t + 120].filter((v) => v > 0 && v < 1440);
  const answer = to24 ? h24(t) : ampm(t);
  const why = to24 ? (pm ? 'After midday, add 12 to the hours.' : 'Before midday, the hours stay the same.') : pm ? 'Take 12 off the hours to get the p.m. time.' : 'It is before midday, so the hours stay the same.';
  return {
    kind: 'text',
    prompt: to24 ? `What is ${ampm(t)} on a 24-hour clock?` : `What is ${h24(t)} in a.m. or p.m. time?`,
    answer,
    wrong: wrongOnes(answer, wrongTimes.map((v) => [to24 ? h24(v) : ampm(v), why])),
    hint: pm ? 'After midday, a 24-hour clock keeps counting: 13, 14, 15 ...' : 'Is it before or after midday?',
    steps: [`It is ${pm ? 'after' : 'before'} midday.`, pm ? `${to24 ? `${hour - 12} + 12 = ${hour}` : `${hour} - 12 = ${hour - 12}`}` : 'So the hours stay the same.', `It is ${answer}`],
  };
}

const howLong = (minutes: number): string => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`);

function elapsed(rng: Rng): Draft {
  const what = pick(rng, ['film', 'boat trip', 'concert', 'netball game', 'hike']);
  const start = int(rng, 8, 15) * 60 + int(rng, 5, 11) * 5;
  const long = until(() => int(rng, 5, 33) * 5, (m) => (start % 60) + (m % 60) > 60 && m % 60 !== 0);
  const end = start + long;
  if (flip(rng)) {
    const answer = ampm(end);
    return {
      kind: 'text',
      prompt: `A ${what} starts at ${ampm(start)} and goes for ${howLong(long)}. When does it end?`,
      answer,
      wrong: wrongOnes(answer, [[ampm(end - 60), 'The minutes go past the hour, so the hour goes up by one more.'], [ampm(end + 40), 'There are 60 minutes in an hour, not 100.'], [ampm(end + 60), 'That is an hour too many.'], [ampm(end + 10), 'Check the minutes again.']]),
      hint: `How many minutes is it to the next hour?`,
      steps: [`${ampm(start + 60 - (start % 60))} is ${60 - (start % 60)} minutes away.`, `That leaves ${howLong(long - 60 + (start % 60))}.`, `It ends at ${answer}`],
    };
  }
  const answer = howLong(long);
  const toHour = 60 - (start % 60);
  return {
    kind: 'text',
    prompt: `How long is a ${what} that starts at ${ampm(start)} and ends at ${ampm(end)}?`,
    answer,
    wrong: wrongOnes(answer, [[howLong(long + 60), 'That is an hour too many. Count up from the start.'], [howLong(long + 40), 'There are 60 minutes in an hour, not 100.'], [howLong(Math.abs(long - 60) || 30), 'Count up from the start again.'], [howLong(long + 10), 'Check the minutes again.']]),
    hint: 'Count up to the next hour first.',
    steps: [`${ampm(start)} to ${ampm(start + toHour)} is ${toHour} min.`, `${ampm(start + toHour)} to ${ampm(end)} is ${howLong(long - toHour)}.`, `Altogether that is ${answer}`],
  };
}

const STOPS = ['Shops', 'Park', 'Beach', 'Zoo', 'Pool', 'Library'];
const at12 = (minutes: number): string => clockTime(Math.floor(minutes / 60), minutes % 60);

function timetable(rng: Rng): Draft {
  const stops = shuffled(rng, STOPS).slice(0, 4);
  const { times, trips } = until(
    () => {
      const gaps = [0, int(rng, 7, 18), int(rng, 6, 19), int(rng, 8, 17)];
      const first = 7 * 60 + int(rng, 25, 50);
      const table = stops.map((_, row) => [0, 45, 95].map((later) => first + later + gaps.slice(0, row + 1).reduce((a, b) => a + b, 0)));
      const overAnHour = [0, 1, 2].flatMap((bus) => [0, 1, 2].flatMap((from) => [1, 2, 3].filter((to) => to > from && Math.floor(table[from]![bus]! / 60) < Math.floor(table[to]![bus]! / 60) && table[from]![bus]! % 60 > 0 && table[to]![bus]! % 60 > 0).map((to) => ({ bus, from, to }))));
      return { times: table, trips: overAnHour };
    },
    ({ trips }) => trips.length > 0,
  );
  const { bus, from, to } = pick(rng, trips);
  const [leaves, gets] = [times[from]![bus]!, times[to]![bus]!];
  const long = gets - leaves;
  const toHour = 60 - (leaves % 60);
  const [start, end] = [stops[from]!.toLowerCase(), stops[to]!.toLowerCase()];
  const oClock = at12(gets - (gets % 60));
  return {
    kind: 'number',
    prompt: `You get on at the ${start} at ${at12(leaves)}. How many minutes does it take to get to the ${end}?`,
    answer: rat(long),
    unit: 'min',
    mistakes: not(rat(long), [slip(long + 40, 'There are 60 minutes in an hour, not 100.'), slip(toHour, `That is only as far as ${oClock}.`), slip(gets % 60, `That is only the part after ${oClock}.`)]),
    hint: `Go down the same column to the ${end}. Then count up from ${at12(leaves)}.`,
    steps: [`That bus gets to the ${end} at ${at12(gets)}.`, `It is ${toHour} min to ${oClock}, then ${gets % 60} more.`, `${toHour} + ${gets % 60} = ${long} min`],
    picture: { type: 'table', head: ['Stop', 'Bus 1', 'Bus 2', 'Bus 3'], rows: stops.map((stop, row) => [stop, ...times[row]!.map(at12)]) },
  };
}

export const duration: Skill = {
  id: 'duration', name: 'How long things take', strand: 'Measurement',
  levels: [
    { year: 2, make: monthsAndSeasons, idea: [[/season/, 'There are four seasons with three months each. In New Zealand, summer is December, January and February.'], [/./, 'The twelve months always come in the same order. After December, you start again at January.']] },
    { year: 3, make: timeUnits, idea: 'Learn the big four: 7 days in a week, 24 hours in a day, 60 minutes in an hour, 60 seconds in a minute.' },
    { year: 4, make: mixedTimes, idea: 'Change the big unit into small ones first. Then add on the extra ones.' },
    { year: 5, make: bigClock, idea: 'A 24-hour clock doesn’t start again at midday. It keeps going, so 1 p.m. is 13 and 2 p.m. is 14.' },
    { year: 6, make: elapsed, idea: 'Count up to the next hour first. After that, the rest is easy to add on.' },
    { year: 6, make: timetable, idea: 'Each column is one bus. Find your stop, go down the same column, then count the minutes in between.' },
  ],
};

const boxSize = (rng: Rng, lo: number, hi: number, most: number): [number, number, number] => until(() => [int(rng, lo, hi), int(rng, 2, hi - 1), int(rng, 2, hi - 1)] as [number, number, number], ([l, w, h]) => l > w && l * w * h <= most && l * w * h !== l + w + h);

function countCubes(rng: Rng): Draft {
  const [l, w, h] = until(() => [int(rng, 2, 4), int(rng, 1, 3), int(rng, 2, 3)] as const, ([a, b, c]) => a >= b && a * b * c <= 24);
  const layer = l * w;
  return {
    kind: 'number',
    prompt: 'How many little cubes make this box?',
    answer: rat(layer * h),
    mistakes: not(rat(layer * h), [slip(layer, 'That is just one layer.'), slip(l * h, 'That is only the front. There are cubes behind as well.'), slip(l * h + l * w + w * h, 'Those are the squares you can see. Some cubes are hidden.')]),
    hint: 'Count the cubes in one layer. How many layers are there?',
    steps: [`One layer has ${layer} cubes.`, `There are ${h} layers.`, `${layer} × ${h} = ${layer * h}`],
    picture: { type: 'box', long: l, wide: w, high: h },
  };
}

function layers(rng: Rng): Draft {
  const [l, w, h] = boxSize(rng, 3, 6, 120);
  const layer = l * w;
  return {
    kind: 'number',
    prompt: `A box is filled with 1 cm cubes. Each layer has ${w} rows of ${l}, and there are ${h} layers. How many cubes are there?`,
    answer: rat(layer * h),
    mistakes: not(rat(layer * h), [slip(layer, 'That is just one layer.'), slip(layer + h, `There are ${h} layers of ${layer}, so multiply.`), slip(l + w + h, 'Multiply them. Do not add.')]),
    hint: 'How many cubes are in one layer?',
    steps: [`One layer: ${w} × ${l} = ${layer}`, `There are ${h} layers.`, `${layer} × ${h} = ${layer * h}`],
    picture: { type: 'box', long: l, wide: w, high: h },
  };
}

function boxVolume(rng: Rng): Draft {
  const [l, w, h] = boxSize(rng, 3, 10, 400);
  const unit = pick(rng, ['cm', 'cm', 'm']);
  const answer = l * w * h;
  return {
    kind: 'number',
    prompt: `A box is ${l} ${unit} long, ${w} ${unit} wide and ${h} ${unit} high. What is its volume?`,
    answer: rat(answer),
    unit: `${unit}³`,
    mistakes: not(rat(answer), [slip(l * w, 'That is the area of the bottom. Now times it by the height.'), slip(l + w + h, 'Multiply them. Do not add.'), slip(2 * (l * w + w * h + l * h), 'That is the area of all the faces. Volume is the space inside.')]),
    hint: 'How many cubes cover the bottom? How many layers are there?',
    steps: [`The bottom layer: ${l} × ${w} = ${l * w}`, `There are ${h} layers.`, `${l * w} × ${h} = ${answer} ${unit}³`],
    picture: { type: 'box', long: l, wide: w, high: h, labels: [`${l} ${unit}`, `${w} ${unit}`, `${h} ${unit}`] },
  };
}

function boxMissing(rng: Rng): Draft {
  if (rng() < 0.3) {
    const s = int(rng, 2, 5);
    return {
      kind: 'number',
      prompt: `A cube has a volume of ${s ** 3} cm³. How long is each side?`,
      answer: rat(s),
      unit: 'cm',
      mistakes: not(rat(s), [slip(rat(s ** 3, 3), 'Sides are timesed together, not added. Do not divide by 3.'), slip(s * s, 'That is the area of one face.'), slip(s + 1, `${s + 1} × ${s + 1} × ${s + 1} = ${(s + 1) ** 3}, which is too big.`)]),
      hint: `What number, used three times in a times sum, makes ${s ** 3}?`,
      steps: ['All the sides of a cube are the same.', `${s} × ${s} × ${s} = ${s ** 3}`, `Each side is ${s} cm`],
    };
  }
  const [l, w, h] = boxSize(rng, 3, 9, 360);
  const volume = l * w * h;
  return {
    kind: 'number',
    prompt: `A box has a volume of ${volume} cm³. It is ${l} cm long and ${w} cm wide. How high is it?`,
    answer: rat(h),
    unit: 'cm',
    mistakes: not(rat(h), [slip(rat(volume, l), `Now divide by the width too.`), slip(volume - l * w, 'Undo times by dividing, not by taking away.'), slip(rat(volume, w), 'Now divide by the length too.')]),
    hint: 'How many cubes fit in the bottom layer?',
    steps: [`The bottom layer: ${l} × ${w} = ${l * w}`, `${volume} ÷ ${l * w} = ${h} layers`, `It is ${h} cm high`],
    picture: { type: 'box', long: l, wide: w, high: h, labels: [`${l} cm`, `${w} cm`, '?'] },
  };
}

function prismVolume(rng: Rng): Draft {
  const [b, h, l] = until(() => [int(rng, 3, 8), int(rng, 2, 6), int(rng, 4, 10)] as const, ([x, y]) => (x * y) % 2 === 0 && x !== y);
  const end = (b * h) / 2;
  return {
    kind: 'number',
    prompt: `A tent is a triangular prism. The front is ${b} m wide and ${h} m high, and the tent is ${l} m long. What is its volume?`,
    answer: rat(end * l),
    unit: 'm³',
    mistakes: not(rat(end * l), [slip(b * h * l, 'That would be a box. The front is a triangle, so halve it.'), slip(end, 'That is the area of the front. Now times it by the length.'), slip(b + h + l, 'Multiply them. Do not add.')]),
    hint: 'Find the area of the triangle at the front first.',
    steps: [`Front: ${b} × ${h} ÷ 2 = ${end} m²`, `It goes back ${l} m.`, `${end} × ${l} = ${end * l} m³`],
    picture: { type: 'solid', shape: 'prism', base: `${b} m`, high: `${h} m` },
  };
}

function fromBase(rng: Rng): Draft {
  const pointed = flip(rng);
  const [base, h] = until(() => [int(rng, 6, 30), int(rng, 3, 12)] as const, ([x, y]) => x !== y && (!pointed || x % 3 === 0 || y % 3 === 0));
  const whole = base * h;
  const answer = pointed ? whole / 3 : whole;
  const shape = pointed ? 'pyramid' : 'cylinder';
  return {
    kind: 'number',
    prompt: `A ${shape} has a base area of ${base} cm² and is ${h} cm high. What is its volume?`,
    answer: rat(answer),
    unit: 'cm³',
    mistakes: not(rat(answer), [slip(pointed ? whole : rat(whole, 3), pointed ? 'That is a prism with the same base. A pyramid is one third of it.' : 'Only divide by 3 for shapes that come to a point.'), slip(rat(whole, 2), pointed ? 'A pyramid is one third of the prism, not a half.' : 'Only halve it for a triangle.'), slip(base + h, 'Multiply them. Do not add.')]),
    hint: pointed ? 'Three pyramids fill a prism with the same base and height.' : 'A cylinder is just the base, stacked up.',
    steps: pointed ? [`Base × height: ${base} × ${h} = ${whole}`, 'A pyramid is one third of that.', `${whole} ÷ 3 = ${answer} cm³`] : ['Volume = base area × height', `${base} × ${h}`, `= ${answer} cm³`],
    picture: { type: 'solid', shape, base: `${base} cm²`, high: `${h} cm` },
  };
}

const LAYERS = 'Work out one layer first by timesing long by wide. Then times it by how many layers there are.';

export const volume: Skill = {
  id: 'volume', name: 'Volume', strand: 'Measurement',
  levels: [
    { year: 4, make: countCubes, idea: 'Some of the cubes are hiding at the back. Count one layer, then count the layers.' },
    { year: 5, make: layers, idea: LAYERS },
    { year: 6, make: boxVolume, idea: LAYERS },
    { year: 7, make: boxMissing, idea: 'Volume is long times wide times high. If one is missing, divide the volume by the two you know.' },
    { year: 8, make: prismVolume, idea: 'A prism is the same shape all the way through. Find the area of the end, then times it by the length.' },
    { year: 10, make: fromBase, idea: [[/pyramid/, 'It takes three pyramids to fill a prism with the same base. So work out the prism, then divide by 3.'], [/./, 'A cylinder is a circle stacked up. Times the area of the base by the height.']] },
  ],
};

function radius(rng: Rng): Draft {
  const r = int(rng, 2, 25);
  const back = flip(rng);
  return {
    kind: 'number',
    prompt: back ? `A circle has a diameter of ${r * 2} cm. What is its radius?` : `A circle has a radius of ${r} cm. What is its diameter?`,
    answer: rat(back ? r : r * 2),
    unit: 'cm',
    mistakes: not(rat(back ? r : r * 2), [slip(back ? r * 4 : rat(r, 2), back ? 'The radius is smaller than the diameter.' : 'The diameter is bigger than the radius.'), slip(back ? r * 2 : r, 'They are not the same. One goes all the way across.'), slip(back ? r * 2 - 2 : r + 2, 'Double or halve it. Do not add or take away 2.')]),
    hint: 'The diameter goes all the way across. The radius only goes to the middle.',
    steps: ['The radius goes from the middle to the edge.', 'The diameter is two of those.', back ? `${r * 2} ÷ 2 = ${r} cm` : `${r} × 2 = ${r * 2} cm`],
    picture: { type: 'circle', across: back, label: `${back ? r * 2 : r} cm` },
  };
}

const PI = rat(314, 100);

function circumference(rng: Rng): Draft {
  const across = flip(rng);
  if (flip(rng)) {
    const d = pick(rng, [2, 3, 4, 5, 10, 20, 30, 100]);
    const answer = mul(PI, rat(d));
    const given = d % 2 === 0 && !across ? `radius of ${d / 2}` : `diameter of ${d}`;
    const byRadius = given.startsWith('radius');
    return {
      kind: 'number',
      prompt: `A circle has a ${given} cm. How far is it around the edge? Use 3.14 for π.`,
      answer,
      unit: 'cm',
      mistakes: not(answer, [slip(byRadius ? mul(PI, rat(d, 2)) : mul(answer, rat(2)), byRadius ? 'Double the radius first to get the diameter.' : 'You already have the diameter, so do not double it.'), slip(mul(PI, rat(byRadius ? (d / 2) ** 2 : d * d, byRadius ? 1 : 4)), 'That is the area inside. You want the edge.'), slip(d * 3, 'That is close, but use 3.14, not 3.')].filter(({ value }) => 1000 % value.d === 0)),
      hint: 'Circumference = π × diameter',
      steps: [byRadius ? `The diameter is ${d / 2} × 2 = ${d} cm` : `The diameter is ${d} cm`, 'Circumference = π × diameter', `3.14 × ${d} = ${decimal(answer)} cm`],
      picture: { type: 'circle', across: !byRadius, label: `${byRadius ? d / 2 : d} cm` },
    };
  }
  const r = int(rng, 3, 12);
  const answer = `${r * 2}π cm`;
  return {
    kind: 'text',
    prompt: `A circle has a ${across ? `diameter of ${r * 2}` : `radius of ${r}`} cm. What is its circumference?`,
    answer,
    wrong: wrongOnes(answer, [[`${r}π cm`, 'Use the diameter, which goes all the way across.'], [`${r * r}π cm`, 'That is the number for the area inside.'], [`${r * 4}π cm`, 'You doubled it one time too many.'], [`${r * 2 + 2}π cm`, 'Double the radius to get the diameter.']]),
    hint: 'Circumference = π × diameter',
    steps: [across ? `The diameter is ${r * 2} cm` : `The diameter is ${r} × 2 = ${r * 2} cm`, 'Circumference = π × diameter', `So it is ${answer}`],
    picture: { type: 'circle', across, label: `${across ? r * 2 : r} cm` },
  };
}

function circleArea(rng: Rng): Draft {
  const across = rng() < 0.4;
  if (flip(rng)) {
    const r = pick(rng, [1, 2, 3, 10, 20]);
    const answer = mul(PI, rat(r * r));
    return {
      kind: 'number',
      prompt: `A circle has a ${across ? `diameter of ${r * 2}` : `radius of ${r}`} cm. What is its area? Use 3.14 for π.`,
      answer,
      unit: 'cm²',
      mistakes: not(answer, [slip(mul(PI, rat(r * 2)), 'That is the distance around the edge.'), slip(mul(PI, rat(r * r * 4)), 'Use the radius, not the diameter.'), slip(r * r, 'That is the radius squared. Now times it by 3.14.')]),
      hint: 'Area = π × radius × radius',
      steps: [`The radius is ${r} cm, and ${r}² = ${r * r}`, 'Area = π × radius²', `3.14 × ${r * r} = ${write(answer)} cm²`],
      picture: { type: 'circle', across, label: `${across ? r * 2 : r} cm` },
    };
  }
  const r = int(rng, 3, 12);
  const answer = `${r * r}π cm²`;
  return {
    kind: 'text',
    prompt: `A circle has a ${across ? `diameter of ${r * 2}` : `radius of ${r}`} cm. What is its area?`,
    answer,
    wrong: wrongOnes(answer, [[`${r * 2}π cm²`, `${r}² means ${r} × ${r}, not ${r} × 2.`], [`${r * r * 4}π cm²`, 'Use the radius, not the diameter.'], [`${r}π cm²`, 'Square the radius first.'], [`${r * r} cm²`, 'Do not forget to times by π.']]),
    hint: 'Area = π × radius²',
    steps: [`The radius is ${r} cm`, `${r}² = ${r} × ${r} = ${r * r}`, `So the area is ${answer}`],
    picture: { type: 'circle', across, label: `${across ? r * 2 : r} cm` },
  };
}

export const circles: Skill = {
  id: 'circles', name: 'Circles', strand: 'Measurement',
  levels: [
    { year: 8, make: radius, idea: 'The radius goes from the middle to the edge. The diameter goes right across, so it is two of them.' },
    { year: 9, make: circumference, idea: 'The edge of any circle is a bit more than three times as long as it is wide. That bit-more-than-three is π.' },
    { year: 10, make: circleArea, idea: 'Times the radius by itself, then times by π. Be careful to use the radius and not the diameter.' },
  ],
};

const MOVERS: readonly (readonly [who: string, low: number, high: number, step: number])[] = [['A ferry', 20, 40, 5], ['A bus', 40, 80, 10], ['A train', 60, 120, 10], ['A cyclist', 12, 24, 2], ['A plane', 300, 900, 50]];
const mover = (rng: Rng): [string, number] => {
  const [who, low, high, step] = pick(rng, MOVERS);
  return [who, low + int(rng, 0, (high - low) / step) * step];
};

function howFar(rng: Rng): Draft {
  const [who, v] = mover(rng);
  const t = int(rng, 2, 9);
  const half = v % 2 === 0 && t < 6 && flip(rng);
  const hours = half ? rat(t * 2 + 1, 2) : rat(t);
  const answer = mul(rat(v), hours);
  return {
    kind: 'number',
    prompt: `${who} goes at ${v} km/h for ${decimal(hours)} hours. How far does it go?`,
    answer,
    unit: 'km',
    mistakes: not(answer, [slip(v + t, 'Speed is how far each hour, so multiply.'), slip(rat(v, t), 'Speed is how far each hour, so multiply. Do not divide.'), ...(half ? [slip(v * t, 'Do not forget the extra half hour.')] : [slip(v * (t - 1), `That is only ${t - 1} hour${plural(t - 1)}.`)])]),
    hint: `It goes ${v} km every hour.`,
    steps: [`It goes ${v} km every hour.`, 'Distance = speed × time', `${v} × ${decimal(hours)} = ${decimal(answer)} km`],
  };
}

function howManyHours(rng: Rng): Draft {
  const [who, v] = mover(rng);
  const t = v % 2 === 0 && flip(rng) ? rat(int(rng, 1, 4) * 2 + 1, 2) : rat(int(rng, 2, 9));
  const far = mul(rat(v), t);
  return {
    kind: 'number',
    prompt: `${who} goes ${decimal(far)} km at ${v} km/h. How many hours does it take?`,
    answer: t,
    unit: 'h',
    mistakes: not(t, [slip(num(far) - v, 'How many lots of the speed fit into the distance? Divide.'), slip(div(t, rat(10)), 'Check the size of your answer.'), slip(rat(t.n + t.d, t.d), `In ${decimal(rat(t.n + t.d, t.d))} hours it would go further than that.`)]),
    hint: `How many lots of ${v} make ${decimal(far)}?`,
    steps: [`It goes ${v} km every hour.`, 'Time = distance ÷ speed', `${decimal(far)} ÷ ${v} = ${decimal(t)} h`],
  };
}

function howFast(rng: Rng): Draft {
  const [who, v, minutes] = until(() => [...mover(rng), pick(rng, [10, 12, 15, 20, 30, 90, 150])] as const, ([, s, m]) => (s * m) % 60 === 0 && (s * m) / 60 !== m);
  const far = (v * minutes) / 60;
  return {
    kind: 'number',
    prompt: `${who} goes ${far} km in ${minutes} minutes. How fast is that in km/h?`,
    answer: rat(v),
    unit: 'km/h',
    mistakes: not(rat(v), [slip(rat(far, minutes), 'That is km per minute. You need km per hour.'), slip(far, `That is how far it goes in ${minutes} minutes, not in an hour.`), slip(far * minutes, 'Speed is distance divided by time.')].filter(({ value }) => 1000 % value.d === 0)),
    hint: 'How far would it go in 60 minutes?',
    steps: minutes < 60
      ? [`${60 / minutes} lots of ${minutes} minutes make an hour.`, `${far} × ${60 / minutes} = ${v}`, `It goes at ${v} km/h`]
      : [`${minutes} minutes is ${decimal(rat(minutes, 60))} hours.`, `${far} ÷ ${decimal(rat(minutes, 60))} = ${v}`, `It goes at ${v} km/h`],
  };
}

function priceForMore(rng: Rng): Draft {
  if (flip(rng)) {
    const [land, coin, r] = pick(rng, [['Australia', 'Australian dollars', rat(9, 10)], ['America', 'US dollars', rat(6, 10)], ['Fiji', 'Fiji dollars', rat(13, 10)], ['Japan', 'yen', rat(90)], ['Samoa', 'tala', rat(16, 10)]] as const);
    const nz = pick(rng, [20, 30, 40, 50, 60, 80, 200, 300]);
    const answer = mul(rat(nz), r);
    return {
      kind: 'number',
      prompt: `You are going to ${land}. Say $1 buys ${decimal(r)} ${coin}. How many ${coin} do you get for $${nz}?`,
      answer,
      mistakes: not(answer, [slip(div(rat(nz), r), 'You get that many for every dollar, so multiply.'), slip(add10(answer), 'Check the decimal point.'), slip(nz, `You get ${decimal(r)} for each dollar, not 1.`)].filter(({ value }) => 1000 % value.d === 0)),
      hint: `You get ${decimal(r)} for every dollar.`,
      steps: [`$1 gives you ${decimal(r)}.`, `You have ${nz} of them.`, `${nz} × ${decimal(r)} = ${write(answer)}`],
    };
  }
  const [thing, each] = pick(rng, [['kg of apples', 4], ['kg of flour', 3], ['m of rope', 5], ['m of ribbon', 2], ['L of paint', 12], ['kg of kūmara', 6]] as const);
  const [a, b] = until(() => [int(rng, 2, 9), int(rng, 2, 12)] as const, ([x, y]) => x !== y);
  const cost = a * each;
  return {
    kind: 'number',
    prompt: `${a} ${thing} costs $${cost}. How much does ${b} ${thing.split(' ')[0]} cost?`,
    answer: rat(b * each),
    unit: '$',
    mistakes: not(rat(b * each), [slip(each, `That is the price for 1 ${thing.split(' ')[0]}. You want ${b}.`), slip(cost + b - a, 'Find the price of one first. You can’t just add.'), slip(cost * b, `$${cost} is already for ${a}. Find the price of one first.`)].filter(({ value }) => value.n > 0)),
    hint: `How much is 1 ${thing.split(' ')[0]}?`,
    steps: [`One: $${cost} ÷ ${a} = $${each}`, `You want ${b}.`, `$${each} × ${b} = $${b * each}`],
  };
}

const add10 = (v: Rat): Rat => mul(v, rat(10));

export const speed: Skill = {
  id: 'speed', name: 'Speed and rates', strand: 'Measurement',
  levels: [
    { year: 9, make: howFar, idea: 'km/h tells you how far you go in each hour. So times it by the number of hours.' },
    { year: 9, make: howManyHours, idea: 'See how many lots of the speed fit into the distance. That is how many hours it takes.' },
    { year: 10, make: howFast, idea: 'Speed in km/h means how far you would go in one whole hour. Scale your minutes up to 60.' },
    { year: 10, make: priceForMore, idea: 'Find what you get for just one first. Then times it by how many you want.' },
  ],
};

const TRIPLES = [[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13], [9, 12, 15], [8, 15, 17]] as const;

function longSide(rng: Rng): Draft {
  const [a, b, c] = pick(rng, TRIPLES);
  return {
    kind: 'number',
    prompt: `A right-angled sail has short sides of ${a} m and ${b} m. How long is the longest side?`,
    answer: rat(c),
    unit: 'm',
    mistakes: [slip(a + b, 'Going straight across is shorter than going round the corner.'), slip(c * c, 'That is the square of the answer. Now take the square root.')],
    hint: 'In a right-angled triangle, a² + b² = c², where c is the longest side.',
    steps: [`${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}`, 'Take the square root.', `√${c * c} = ${c} m`],
    picture: { type: 'right-triangle', a: `${a} m`, b: `${b} m`, c: '?' },
  };
}

function shortSide(rng: Rng): Draft {
  const [a, b, c] = pick(rng, TRIPLES);
  return {
    kind: 'number',
    prompt: `A ${c} m ladder leans on a wall with its foot ${a} m from the wall. How high up does it reach?`,
    answer: rat(b),
    unit: 'm',
    mistakes: not(rat(b), [slip(c - a, 'Square the lengths before you take one from the other.'), slip(b * b, 'That is the square of the answer. Now take the square root.'), slip(c + a, 'The ladder is the longest side, so the wall is shorter.')]),
    hint: 'The ladder is the longest side. Square it, then take away the other square.',
    steps: [`${c}² - ${a}² = ${c * c} - ${a * a} = ${b * b}`, 'Take the square root.', `√${b * b} = ${b} m`],
    picture: { type: 'right-triangle', a: '?', b: `${a} m`, c: `${c} m` },
  };
}

function pointToPoint(rng: Rng): Draft {
  const [a, b, c] = pick(rng, TRIPLES.slice(0, 6));
  const [x, y] = [int(rng, -4, 3), int(rng, -4, 3)];
  const up = flip(rng) ? 1 : -1;
  const [X, Y] = [x + a, y + b * up];
  return {
    kind: 'number',
    prompt: `How far is it from (${x}, ${y}) to (${X}, ${Y})?`,
    answer: rat(c),
    mistakes: [slip(a + b, 'That is along and then up. Go straight across instead.'), slip(c * c, 'That is the square of the answer. Now take the square root.'), slip(Math.abs(a - b) || 1, 'Square both parts and add them.')],
    hint: 'How far along is it? How far up or down? Now you have a right-angled triangle.',
    steps: [`Along: ${X} - ${bracketed(x)} = ${a}. Up or down: ${b}.`, `${a}² + ${b}² = ${c * c}`, `√${c * c} = ${c}`],
  };
}

export const pythagoras: Skill = {
  id: 'pythagoras', name: 'Pythagoras', strand: 'Measurement',
  levels: [
    { year: 9, make: longSide, idea: 'Square the two short sides and add them. Then the square root gives you the longest side.' },
    { year: 10, make: shortSide, idea: 'If you know the longest side, square it and take away the other square. Then find the square root.' },
    { year: 10, make: pointToPoint, idea: 'Two points make a right-angled triangle. Find how far along and how far up, then use Pythagoras.' },
  ],
};
