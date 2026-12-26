import { decimal, fraction, hcf, rat, same, type Rat } from '../rational';
import type { Story } from '../story';
import { flip, int, MANY, PAINTS, pick, plural, shuffled, slip, THINGS, until, wrongOnes, type Rng } from '../tools';
import type { Draft, Mistake, Paint, Skill, Spot, Thing } from '../types';

const not = (answer: Rat | number, mistakes: Mistake[]): Mistake[] => mistakes.filter(({ value }) => !same(value, typeof answer === 'number' ? rat(answer) : answer));
const total = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

function pictureRows(rng: Rng, story: Story, rows: number): { thing: Thing; count: number }[] {
  const things = shuffled(rng, [...new Set([...story.things, ...shuffled(rng, THINGS)])].slice(0, Math.max(rows, story.things.length))).slice(0, rows);
  const counts = until(() => things.map(() => int(rng, 1, 7)), (l) => new Set(l).size === rows);
  return things.map((thing, i) => ({ thing, count: counts[i]! }));
}

function mostOrLeast(rng: Rng, story: Story): Draft {
  const rows = pictureRows(rng, story, 4);
  const most = flip(rng);
  const sorted = [...rows].sort((a, b) => (most ? b.count - a.count : a.count - b.count));
  const { thing: answer, count } = sorted[0]!;
  return {
    kind: 'text',
    prompt: `Which row has the ${most ? 'most' : 'least'}?`,
    answer,
    wrong: sorted.slice(1).map((row) => ({ label: row.thing, why: `That row has ${row.count}. Another row has ${most ? 'more' : 'less'}.` })),
    hint: `Look for the ${most ? 'longest' : 'shortest'} row.`,
    steps: ['Count each row.', `The ${most ? 'longest' : 'shortest'} row has ${count}.`, `It is the ${answer} row`],
    picture: { type: 'chart', kind: 'pictures', rows },
  };
}

function howManyMore(rng: Rng, story: Story): Draft {
  const rows = pictureRows(rng, story, 3);
  const [a, b] = until(() => shuffled(rng, rows).slice(0, 2) as [typeof rows[0], typeof rows[0]], ([x, y]) => x.count > y.count);
  const answer = a.count - b.count;
  return {
    kind: 'number',
    prompt: `How many more ${MANY[a.thing]} than ${MANY[b.thing]} are there?`,
    answer: rat(answer),
    mistakes: not(answer, [slip(a.count, `That is all the ${MANY[a.thing]}. How many are extra?`), slip(a.count + b.count, 'That is both rows together. Find the difference.'), slip(b.count, `That is all the ${MANY[b.thing]}.`)]),
    hint: 'Match them up in pairs. How many are left over?',
    steps: [`There are ${a.count} ${MANY[a.thing]}.`, `There ${b.count === 1 ? 'is' : 'are'} ${b.count} ${b.count === 1 ? b.thing : MANY[b.thing]}.`, `${a.count} - ${b.count} = ${answer}`],
    picture: { type: 'chart', kind: 'pictures', rows },
  };
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const FULL: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };

function barGraph(rng: Rng, story: Story): Draft {
  const step = pick(rng, [2, 5]);
  const values = until(() => DAYS.map(() => int(rng, 1, 7) * step), (l) => new Set(l).size >= 4);
  const { items } = story.finders;
  const picture = { type: 'chart', kind: 'bars', names: DAYS, sets: [{ name: `${items} found each day`, values }], step } as const;
  const [i, j] = until(() => [int(rng, 0, 4), int(rng, 0, 4)] as const, ([x, y]) => values[x]! > values[y]!);
  const [a, b] = [values[i]!, values[j]!];
  if (flip(rng)) {
    return {
      kind: 'number',
      prompt: `How many ${items} were found on ${FULL[DAYS[i]!]}?`,
      answer: rat(a),
      mistakes: not(a, [slip(a / step, `Look at the numbers up the side. Each line is ${step} more.`), slip(a - step, 'Go to the very top of the bar, then straight across.'), slip(b, `That is ${FULL[DAYS[j]!]}.`)]),
      hint: 'Find the top of the bar, then go straight across to the number.',
      steps: [`Find the bar for ${FULL[DAYS[i]!]}.`, 'Go from the top of it across to the side.', `It is at ${a}`],
      picture,
    };
  }
  return {
    kind: 'number',
    prompt: `How many more ${items} were found on ${FULL[DAYS[i]!]} than on ${FULL[DAYS[j]!]}?`,
    answer: rat(a - b),
    mistakes: not(a - b, [slip(a, `That is all of ${FULL[DAYS[i]!]}. How many more is that than ${FULL[DAYS[j]!]}?`), slip(a + b, 'That is both days together. Find the difference.'), slip((a - b) / step, `Each line on the graph is ${step} more, not 1.`)]),
    hint: 'Read both bars, then find the difference.',
    steps: [`${FULL[DAYS[i]!]} is ${a}.`, `${FULL[DAYS[j]!]} is ${b}.`, `${a} - ${b} = ${a - b}`],
    picture,
  };
}

function dotPlot(rng: Rng): Draft {
  const about = pick(rng, ['pets', 'brothers and sisters', 'goals', 'books read']);
  const counts = until(() => Array.from({ length: 6 }, () => int(rng, 0, 6)), (l) => l.filter(Boolean).length >= 4 && total(l) <= 20 && new Set(l).size >= 4);
  const picture = { type: 'chart', kind: 'dots', counts, about } as const;
  const verb = about === 'goals' ? 'scored' : about === 'books read' ? 'read' : 'have';
  const noun = about === 'books read' ? 'books' : about;
  const clear = [0, 2, 3, 4, 5].filter((n) => counts[n]! > 0 && counts[n] !== n);
  if (clear.length && flip(rng)) {
    const v = pick(rng, clear);
    const answer = counts[v]!;
    return {
      kind: 'number',
      prompt: `Each dot is one child. How many children ${verb} ${v} ${noun}?`,
      answer: rat(answer),
      mistakes: not(answer, [slip(v, `That is how many ${noun}. Count the dots above it.`), slip(answer + 1, 'Count the dots again.'), slip(answer * v, `That is all their ${noun} added up. How many children is it?`)].filter(({ value }) => value.n > 0)),
      hint: `Find ${v} along the bottom. How many dots are above it?`,
      steps: [`Find ${v} along the bottom.`, 'Count the dots above it.', `There ${answer === 1 ? 'is' : 'are'} ${answer} dot${plural(answer)}`],
      picture,
    };
  }
  const v = until(() => int(rng, 2, 4), (n) => total(counts.slice(n + 1)) > 0);
  const answer = total(counts.slice(v + 1));
  return {
    kind: 'number',
    prompt: `Each dot is one child. How many children ${verb} more than ${v} ${noun}?`,
    answer: rat(answer),
    mistakes: not(answer, [slip(total(counts.slice(v)), `More than ${v} does not count ${v} itself.`), slip(counts[v]!, `That is just the ones with ${v}.`), slip(total(counts), 'That is all of the children.')].filter(({ value }) => value.n > 0)),
    hint: `Count all the dots past ${v}.`,
    steps: [`More than ${v} means ${Array.from({ length: 5 - v }, (_, i) => v + 1 + i).join(' or ')}.`, 'Count the dots above those numbers.', `There ${answer === 1 ? 'is' : 'are'} ${answer} dot${plural(answer)}`],
    picture,
  };
}

function twoBars(rng: Rng, story: Story): Draft {
  const names = DAYS.slice(0, 4);
  const step = pick(rng, [2, 5]);
  const [kai, mira] = until(() => [names.map(() => int(rng, 1, 7) * step), names.map(() => int(rng, 1, 7) * step)] as const, ([p, q]) => p.every((v, i) => v !== q[i]) && total(p) !== total(q));
  const { items } = story.finders;
  const picture = { type: 'chart', kind: 'bars', names, sets: [{ name: 'Kai', values: kai }, { name: 'Mira', values: mira }], step } as const;
  const i = int(rng, 0, 3);
  const day = FULL[names[i]!]!;
  const [k, m] = [kai[i]!, mira[i]!];
  if (flip(rng)) {
    const [who, other, hi, lo] = k > m ? ['Kai', 'Mira', k, m] as const : ['Mira', 'Kai', m, k] as const;
    return {
      kind: 'number',
      prompt: `How many more ${items} did ${who} find than ${other} on ${day}?`,
      answer: rat(hi - lo),
      mistakes: not(hi - lo, [slip(hi, `That is all of ${who}’s. How many more is that than ${other}?`), slip(hi + lo, 'That is both of them together.'), slip((hi - lo) / step, `Each line on the graph is ${step} more, not 1.`)]),
      hint: `Find the two bars for ${day}.`,
      steps: [`${who} found ${hi} on ${day}.`, `${other} found ${lo}.`, `${hi} - ${lo} = ${hi - lo}`],
      picture,
    };
  }
  return {
    kind: 'number',
    prompt: `How many ${items} did Kai and Mira find altogether on ${day}?`,
    answer: rat(k + m),
    mistakes: not(k + m, [slip(k, 'That is just Kai’s. Add on Mira’s too.'), slip(m, 'That is just Mira’s. Add on Kai’s too.'), slip(Math.abs(k - m), 'That is the difference. Add them together.')]),
    hint: `Find the two bars for ${day}.`,
    steps: [`Kai found ${k} on ${day}.`, `Mira found ${m}.`, `${k} + ${m} = ${k + m}`],
    picture,
  };
}

function lineGraph(rng: Rng): Draft {
  const names = ['9 am', '10 am', '11 am', '12 pm', '1 pm', '2 pm'];
  const values = until(
    () => {
      const list = [int(rng, 4, 7) * 2];
      while (list.length < 6) list.push(list.at(-1)! + pick(rng, [2, 2, 4, 6, 0, -2]));
      return list;
    },
    (l) => Math.min(...l) >= 4 && Math.max(...l) <= 24 && l.slice(1).filter((v, i) => v - l[i]! === Math.max(...l.slice(1).map((w, j) => w - l[j]!))).length === 1,
  );
  const rises = values.slice(1).map((v, i) => v - values[i]!);
  const warmer = names.flatMap((_, i) => names.flatMap((_, j) => (j > i + 1 && values[j]! > values[i]! ? [[i, j] as const] : [])));
  const best = rises.indexOf(Math.max(...rises));
  const picture = { type: 'chart', kind: 'line', names, values, step: 2, about: 'temperature (°C)' } as const;
  const between = (i: number): string => `${names[i]} and ${names[i + 1]}`;
  if (warmer.length && flip(rng)) {
    const [i, j] = pick(rng, warmer);
    const answer = values[j]! - values[i]!;
    return {
      kind: 'number',
      prompt: `How much warmer was it at ${names[j]} than at ${names[i]}?`,
      answer: rat(answer),
      unit: '°C',
      mistakes: not(answer, [slip(values[j]!, `That is how warm it was at ${names[j]}. How much did it go up?`), slip(answer / 2, 'Each line on the graph is 2 degrees.'), slip(j - i, 'That is how many hours went by.')]),
      hint: 'Read both points, then find the difference.',
      steps: [`At ${names[j]} it was ${values[j]}°C.`, `At ${names[i]} it was ${values[i]}°C.`, `${values[j]} - ${values[i]} = ${answer}°C`],
      picture,
    };
  }
  return {
    kind: 'text',
    prompt: 'When did the temperature go up the fastest?',
    answer: between(best),
    wrong: wrongOnes(between(best), shuffled(rng, rises.map((_, i) => i)).map((i) => [between(i), rises[i]! > 0 ? `It went up by ${rises[i]}°C then. Look for a steeper part.` : 'It did not go up then.'])),
    hint: 'Look for the steepest part of the line going up.',
    steps: ['The steeper the line, the faster it changes.', `It went up ${rises[best]}°C there.`, `That is between ${between(best)}`],
    picture,
  };
}

const LINKS: readonly (readonly [across: string, up: string, more: string, less: string, says: 1 | -1 | 0])[] = [
  ['temperature', 'ice creams sold', 'Hotter days sell more', 'Hotter days sell fewer', 1],
  ['hours of practice', 'goals scored', 'More practice, more goals', 'More practice, fewer goals', 1],
  ['temperature', 'hot drinks sold', 'Hotter days sell more', 'Hotter days sell fewer', -1],
  ['age of the car', 'price', 'Older cars cost more', 'Older cars cost less', -1],
  ['shoe size', 'spelling score', 'Bigger shoes, higher scores', 'Bigger shoes, lower scores', 0],
];

function scatter(rng: Rng): Draft {
  const [across, up, more, less, says] = pick(rng, LINKS);
  const xs = Array.from({ length: 12 }, (_, i) => 0.8 + i * 0.75);
  const wobble = (): number => (rng() - 0.5) * 2.2;
  const points = until(
    () => xs.map((x): Spot => [x, says === 0 ? 1 + rng() * 8 : says > 0 ? Math.min(9.6, Math.max(0.4, x + wobble())) : Math.min(9.6, Math.max(0.4, 10 - x + wobble()))]),
    (list) => {
      const mx = total(list.map(([x]) => x)) / 12;
      const my = total(list.map(([, y]) => y)) / 12;
      const link = total(list.map(([x, y]) => (x - mx) * (y - my))) / Math.sqrt(total(list.map(([x]) => (x - mx) ** 2)) * total(list.map(([, y]) => (y - my) ** 2)));
      const lean = total(list.map(([, y], i) => (i < 6 ? -y : y))) / 6;
      return says === 0 ? Math.abs(link) < 0.1 && Math.abs(lean) < 1 : Math.abs(link) > 0.9;
    },
  );
  const answer = says > 0 ? more : says < 0 ? less : 'There is no link';
  return {
    kind: 'text',
    prompt: 'What does this scatter graph tell you?',
    answer,
    wrong: wrongOnes(answer, [
      [more, says ? 'As you go right, the dots go down.' : 'The dots are all over the place, so there is no pattern.'],
      [less, says ? 'As you go right, the dots go up.' : 'The dots are all over the place, so there is no pattern.'],
      ['There is no link', 'The dots make a clear pattern. Which way does it go?'],
      ['They are always the same', 'The dots are not on a flat line.'],
    ]),
    hint: 'As you go to the right, do the dots go up, down, or neither?',
    steps: ['Look at the dots from left to right.', says > 0 ? 'They go up.' : says < 0 ? 'They go down.' : 'They are spread out everywhere, with no pattern.', answer],
    picture: { type: 'chart', kind: 'scatter', points, across, up },
  };
}

export const charts: Skill = {
  id: 'charts', name: 'Reading graphs', strand: 'Statistics',
  levels: [
    { year: 1, make: mostOrLeast, idea: 'Each picture stands for one thing. The longest row has the most, and the shortest row has the least.' },
    { year: 2, make: howManyMore, idea: 'Match the two rows up, one for one. The ones with no partner tell you how many more.' },
    { year: 3, make: barGraph, idea: 'Go to the top of the bar, then straight across to the number. Check how much each line goes up by.' },
    { year: 4, make: dotPlot, idea: 'The numbers along the bottom are what was counted. The dots show how many times each one came up.' },
    { year: 5, make: twoBars, idea: 'The colours tell you who is who. Find the right day first, then the right colour.' },
    { year: 6, make: lineGraph, idea: 'A line graph shows how something changes over time. The steeper the line, the faster it is changing.' },
    { year: 9, make: scatter, idea: 'Each dot is one thing with two measurements. Read from left to right to see if the dots go up, down or neither.' },
  ],
};

const listWith = (rng: Rng, n: number): { list: number[]; sum: number; mean: number } => {
  const list = until(() => Array.from({ length: n }, () => int(rng, 2, 20)), (l) => total(l) % n === 0 && new Set(l).size === n);
  return { list, sum: total(list), mean: total(list) / n };
};

function findMean(rng: Rng, story: Story): Draft {
  const { list, sum, mean } = listWith(rng, 4);
  const { who, items } = story.finders;
  return {
    kind: 'number',
    prompt: `Four ${who} find ${list.join(', ')} ${items}. What is the mean (average)?`,
    answer: rat(mean),
    mistakes: not(mean, [slip(sum, 'That is the total. Now share it out equally.'), slip(rat(sum, 2), `There are 4 ${who}, so divide by 4.`), slip(Math.max(...list) - Math.min(...list), 'That is the range. The mean shares everything out equally.')]),
    hint: `Imagine putting all the ${items} in a pile and sharing them equally.`,
    steps: [`Add them: ${list.join(' + ')} = ${sum}`, 'There are 4 numbers.', `${sum} ÷ 4 = ${mean}`],
  };
}

function missingFromMean(rng: Rng): Draft {
  const { list, sum, mean } = listWith(rng, 5);
  const missing = list[4]!;
  const got = sum - missing;
  return {
    kind: 'number',
    prompt: `The mean of five numbers is ${mean}. Four of them are ${list.slice(0, 4).join(', ')}. What is the fifth?`,
    answer: rat(missing),
    mistakes: not(missing, [slip(mean, 'That only works if the other four already average the same.'), slip(rat(got, 4), 'That is the mean of the four you know.'), slip(Math.abs(got - mean), 'Find what all five add up to first.')]),
    hint: 'What must all five numbers add up to?',
    steps: [`All five add to 5 × ${mean} = ${sum}`, `The four you know add to ${got}`, `${sum} - ${got} = ${missing}`],
  };
}

export const data: Skill = {
  id: 'data', name: 'Finding the mean', strand: 'Statistics',
  levels: [
    { year: 6, make: findMean, idea: 'The mean is the fair share. Put everything in one pile, then share it out equally.' },
    { year: 8, make: missingFromMean, idea: 'Work backwards from the mean. It tells you what all the numbers have to add up to.' },
  ],
};

const ordered = (list: readonly number[]): number[] => [...list].sort((a, b) => a - b);

function findRange(rng: Rng, story: Story): Draft {
  const list = until(() => Array.from({ length: 5 }, () => int(rng, 2, 40)), (l) => new Set(l).size === 5 && Math.max(...l) - Math.min(...l) > 6 && Math.abs(l[4]! - l[0]!) !== Math.max(...l) - Math.min(...l));
  const [low, high] = [Math.min(...list), Math.max(...list)];
  const { who, items } = story.finders;
  return {
    kind: 'number',
    prompt: `Five ${who} find ${list.join(', ')} ${items}. What is the range?`,
    answer: rat(high - low),
    mistakes: not(high - low, [slip(high, 'That is the biggest. Take the smallest away from it.'), slip(Math.abs(list[4]! - list[0]!), 'Use the biggest and smallest, not the first and last.'), slip(high + low, 'The range is the gap, so take away.')]),
    hint: 'Find the biggest and the smallest.',
    steps: [`The biggest is ${high}.`, `The smallest is ${low}.`, `${high} - ${low} = ${high - low}`],
  };
}

function findMedian(rng: Rng): Draft {
  const n = pick(rng, [5, 7]);
  const mid = (n - 1) / 2;
  const list = until(() => Array.from({ length: n }, () => int(rng, 2, 40)), (l) => new Set(l).size === n && l[mid] !== ordered(l)[mid]);
  const inOrder = ordered(list);
  const answer = inOrder[mid]!;
  return {
    kind: 'number',
    prompt: `What is the median of ${list.join(', ')}?`,
    answer: rat(answer),
    mistakes: not(answer, [slip(list[mid]!, 'Put them in order before you find the middle.'), slip(inOrder[mid + 1]!, 'That is one past the middle. Count in from both ends.'), slip(inOrder[n - 1]! - inOrder[0]!, 'That is the range. The median is the middle number.')]),
    hint: 'Put them in order first. Which one is in the middle?',
    steps: ['Put them in order, smallest first.', inOrder.join(', '), `The one in the middle is ${answer}`],
  };
}

function modeOrMiddle(rng: Rng): Draft {
  if (flip(rng)) {
    const answer = int(rng, 3, 20);
    const twice = until(() => int(rng, 2, 20), (n) => n !== answer);
    const once = until(() => [int(rng, 2, 25), int(rng, 2, 25)] as const, ([a, b]) => a !== b && ![a, b].some((v) => v === answer || v === twice));
    const list = shuffled(rng, [answer, answer, answer, twice, twice, ...once]);
    return {
      kind: 'number',
      prompt: `What is the mode of ${list.join(', ')}?`,
      answer: rat(answer),
      mistakes: not(answer, [slip(3, 'That is how many times it comes up. Which number is it?'), slip(twice, `${twice} comes up twice, but one comes up more.`), slip(ordered(list)[3]!, 'That is the median. The mode is the most common.'), slip(Math.max(...list), 'That is the biggest. The mode is the most common.')]),
      hint: 'Which number comes up the most?',
      steps: ['The mode is the most common number.', `${answer} comes up 3 times.`, `The mode is ${answer}`],
    };
  }
  const list = until(() => Array.from({ length: 6 }, () => int(rng, 2, 30)), (l) => new Set(l).size === 6 && ordered(l)[3]! - ordered(l)[2]! > 1);
  const inOrder = ordered(list);
  const [a, b] = [inOrder[2]!, inOrder[3]!];
  const answer = rat(a + b, 2);
  return {
    kind: 'number',
    prompt: `What is the median of ${list.join(', ')}?`,
    answer,
    mistakes: not(answer, [slip(a, `There are two in the middle, ${a} and ${b}. Go halfway between them.`), slip(b, `There are two in the middle, ${a} and ${b}. Go halfway between them.`), slip(rat(list[2]! + list[3]!, 2), 'Put them in order before you find the middle.'), slip(a + b, 'Now halve it to find the middle of the two.')]),
    hint: 'There is an even number of them, so two are in the middle.',
    steps: [`In order: ${inOrder.join(', ')}`, `The two in the middle are ${a} and ${b}.`, `Halfway between them is ${decimal(answer)}`],
  };
}

function quartiles(rng: Rng): Draft {
  const list = until(() => ordered(Array.from({ length: 7 }, () => int(rng, 2, 40))), (l) => new Set(l).size === 7 && l[5]! - l[1]! > 4 && l[5]! - l[1]! !== l[6]! - l[0]!);
  const [q1, q3] = [list[1]!, list[5]!];
  const kind = pick(rng, ['iqr', 'iqr', 'q1', 'q3'] as const);
  const answer = kind === 'iqr' ? q3 - q1 : kind === 'q1' ? q1 : q3;
  const name = kind === 'q1' ? 'lower quartile' : 'upper quartile';
  return {
    kind: 'number',
    prompt: `Here are some numbers in order: ${list.join(', ')}. What is the ${kind === 'iqr' ? 'interquartile range' : name}?`,
    answer: rat(answer),
    mistakes: not(answer, kind === 'iqr'
      ? [slip(list[6]! - list[0]!, 'That is the whole range. Only use the middle half.'), slip(q3, 'That is the upper quartile. Take the lower quartile away from it.'), slip(list[3]!, 'That is the median.')]
      : [slip(list[3]!, 'That is the median. Now find the middle of one half.'), slip(kind === 'q1' ? q3 : q1, `That is the ${kind === 'q1' ? 'upper' : 'lower'} quartile.`), slip(kind === 'q1' ? list[0]! : list[6]!, `That is the ${kind === 'q1' ? 'smallest' : 'biggest'} number.`)]),
    hint: 'Find the median first. That splits the numbers into two halves.',
    steps: [`The median is ${list[3]}, with three numbers on each side.`, `The middle of each side: ${q1} and ${q3}`, kind === 'iqr' ? `${q3} - ${q1} = ${answer}` : `The ${name} is ${answer}`],
  };
}

export const spread: Skill = {
  id: 'spread', name: 'Median, mode and range', strand: 'Statistics',
  levels: [
    { year: 6, make: findRange, idea: 'The range tells you how spread out the numbers are. It’s the gap from the smallest to the biggest.' },
    { year: 7, make: findMedian, idea: 'Median means the one in the middle. Line the numbers up in order first, then count in from both ends.' },
    { year: 7, make: modeOrMiddle, idea: [[/mode/, 'Mode means the one that turns up most often. Count how many of each there are.'], [/./, 'With an even number of numbers, there are two in the middle. The median is halfway between them.']] },
    { year: 9, make: quartiles, idea: 'The median cuts the list in half. The quartiles cut each half in half again.' },
  ],
};

const LIKELY = ['impossible', 'unlikely', 'even chance', 'likely', 'certain'];

function howLikely(rng: Rng, story: Story): Draft {
  const at = int(rng, 0, 4);
  const many = int(rng, 7, 9);
  const half = int(rng, 3, 6);
  const [red, blue] = ([[0, many], [1, many], [half, half], [many, 1], [many, 0]] as const)[at]!;
  const answer = LIKELY[at]!;
  const bag = red && blue ? `${red} red and ${blue} blue` : `${red || blue} ${red ? 'red' : 'blue'}, and no other colours`;
  const nearest = LIKELY.map((label, i) => ({ label, far: Math.abs(i - at) })).filter(({ far }) => far > 0).sort((a, b) => a.far - b.far);
  const tells = ['There are no red ones at all.', 'Only a few of them are red.', 'Half of them are red.', 'Most of them are red.', 'Every one of them is red.'];
  return {
    kind: 'text',
    prompt: `A bag of ${story.bag} has ${bag}. You take one without looking. How likely are you to get a red one?`,
    answer,
    wrong: wrongOnes(answer, nearest.map(({ label }) => [label, tells[at]!])),
    hint: 'How many are red? Is that none, a few, half, most or all?',
    steps: [`${red} out of ${red + blue} are red.`, tells[at]!, `So it is ${answer === 'even chance' ? 'an even chance' : answer}`],
  };
}

function spinner(rng: Rng): Draft {
  const size = pick(rng, [5, 6, 8, 10]);
  const [want, ...others] = shuffled(rng, PAINTS);
  const n = int(rng, 1, size - 2);
  const parts = until(() => Array.from({ length: size }, (_, i): Paint => (i < n ? want! : pick(rng, others))), (l) => new Set(l).size >= 3 || n >= size - 2);
  return {
    kind: 'number',
    prompt: `You spin the spinner once. What is the probability of ${want}?`,
    answer: rat(n, size),
    format: 'fraction',
    mistakes: not(rat(n, size), [slip(rat(n, size - n), 'The bottom number is all the parts, not just the other ones.'), slip(rat(1, new Set(parts).size), 'Count the parts, not the colours.'), slip(rat(size - n, size), `That is the chance of not getting ${want}.`)]),
    hint: `How many parts are ${want}? How many parts are there altogether?`,
    steps: [`${n} part${plural(n)} ${n === 1 ? 'is' : 'are'} ${want}.`, `There are ${size} parts altogether.`, `The probability is ${n}/${size}${hcf(n, size) > 1 ? ` = ${fraction(rat(n, size))}` : ''}`],
    picture: { type: 'spinner', parts: shuffled(rng, parts) },
  };
}

function notHappening(rng: Rng, story: Story): Draft {
  if (rng() < 0.35) {
    const p = until(() => int(rng, 1, 19) * 5, (n) => n !== 50);
    const what = pick(rng, [['rain', 'it will not rain'], ['a goal', 'there will be no goal'], ['snow', 'it will not snow'], ['a win', 'there will be no win']] as const);
    return {
      kind: 'number',
      prompt: `The chance of ${what[0]} is ${p}%. What is the chance that ${what[1]}?`,
      answer: rat(100 - p),
      unit: '%',
      mistakes: not(100 - p, [slip(p, `That is the chance of ${what[0]}.`), slip(100, 'That would mean it is certain.'), slip(100 - p + 10, 'The two chances have to make 100%.')]),
      hint: 'One of the two has to happen. What do the chances add up to?',
      steps: ['It either happens or it does not.', 'The two chances add to 100%.', `100 - ${p} = ${100 - p}%`],
    };
  }
  const r = int(rng, 2, 7);
  const b = until(() => int(rng, 2, 8), (n) => n !== r);
  const g = int(rng, 1, 5);
  const t = r + b + g;
  return {
    kind: 'number',
    prompt: `A bag of ${story.bag} has ${r} red, ${b} blue and ${g} green. You take one without looking. What is the probability it is not red?`,
    answer: rat(t - r, t),
    format: 'fraction',
    mistakes: not(rat(t - r, t), [slip(rat(r, t), 'That is the chance that it is red.'), slip(rat(b, t), 'The green ones are not red either.'), slip(rat(r, b + g), 'Divide by everything in the bag.')]),
    hint: 'How many are not red? How many are there altogether?',
    steps: [`Not red: ${b} + ${g} = ${b + g}`, `Altogether: ${t}`, `${b + g}/${t}${hcf(b + g, t) > 1 ? ` = ${fraction(rat(b + g, t))}` : ''}`],
  };
}

function twoThings(rng: Rng): Draft {
  const kind = pick(rng, ['count', 'both', 'coins'] as const);
  if (kind === 'coins') {
    const [ask, answer, tell] = pick(rng, [['two heads', rat(1, 4), 'Only HH has two heads.'], ['one head and one tail', rat(1, 2), 'HT and TH both work.'], ['no heads', rat(1, 4), 'Only TT has no heads.'], ['at least one head', rat(3, 4), 'HH, HT and TH all work.']] as const);
    return {
      kind: 'number',
      prompt: `You flip two coins. What is the probability of ${ask}?`,
      answer,
      format: 'fraction',
      mistakes: not(answer, [slip(rat(1, 3), 'HT and TH are different, so there are 4 results, not 3.'), slip(rat(1, 2), 'That is the chance for just one coin.'), slip(rat(1, 4), 'More than one of the four results works.')]),
      hint: 'Write down all four results. The first is HH.',
      steps: ['The results are HH, HT, TH and TT.', tell, `So the probability is ${fraction(answer)}`],
    };
  }
  const n = pick(rng, [3, 4, 5, 8]);
  if (kind === 'count') {
    const [a, b] = pick(rng, [[`flip a coin and spin a spinner with ${n} numbers`, 2 * n], [`roll a dice and spin a spinner with ${n} numbers`, 6 * n], ['flip a coin and roll a dice', 12]] as const);
    const [x, y] = b === 12 && a.endsWith('dice') ? [2, 6] : [b / n, n];
    return {
      kind: 'number',
      prompt: `You ${a}. How many different results can you get?`,
      answer: rat(b),
      mistakes: not(b, [slip(x + y, `Each of the ${x} goes with each of the ${y}, so multiply.`), slip(y, `That is just one of them. There are ${x} ways for the other.`), slip(b * 2, 'You counted each result twice.')]),
      hint: 'For each result of the first one, how many can the second one have?',
      steps: [`The first one can land ${x} ways.`, `For each of those, the second can land ${y} ways.`, `${x} × ${y} = ${b}`],
    };
  }
  const six = int(rng, 1, 6);
  const [side, face] = [pick(rng, ['a head', 'a tail']), flip(rng) ? [`a ${six}`, 1, 6] as const : ['an even number', 3, 6] as const];
  const answer = rat(face[1], 12);
  return {
    kind: 'number',
    prompt: `You flip a coin and roll a dice. What is the probability of ${side} and ${face[0]}?`,
    answer,
    format: 'fraction',
    mistakes: not(answer, [slip(rat(face[1], 6), 'That is just the dice. The coin has to be right too.'), slip(rat(1, 2), 'That is just the coin. The dice has to be right too.'), slip(rat(face[1] + 3, 6), 'Both have to happen, so multiply the chances.'), slip(rat(face[1], 8), 'There are 2 × 6 = 12 results, not 2 + 6.')]),
    hint: 'How many results are there altogether? How many of them work?',
    steps: ['There are 2 × 6 = 12 results.', face[1] === 1 ? 'Only 1 of them works.' : `${face[1]} of them work.`, `The probability is ${face[1]}/12${face[1] === 3 ? ' = 1/4' : ''}`],
  };
}

function treeOrTable(rng: Rng, story: Story): Draft {
  if (flip(rng)) {
    const back = flip(rng);
    const [r, b] = until(() => [int(rng, 2, 6), int(rng, 1, 5)] as const, ([x, y]) => x + y <= 10 && x !== y);
    const t = r + b;
    const [r2, t2] = back ? [r, t] : [r - 1, t - 1];
    const answer = rat(r * r2, t * t2);
    return {
      kind: 'number',
      prompt: `A bag of ${story.bag} has ${r} red and ${b} blue. You take one, ${back ? 'put it back,' : 'keep it,'} and then take another. What is the probability that both are red?`,
      answer,
      format: 'fraction',
      mistakes: not(answer, [slip(back ? rat(r * (r - 1), t * (t - 1)) : rat(r * r, t * t), back ? 'You put the first one back, so the bag is full again.' : 'You kept the first one, so there is one less red in the bag.'), slip(rat(r, t), 'That is just the first one. The second has to be red too.'), slip(rat(r + r2, t + t2), 'Both have to happen, so multiply the chances.')]),
      hint: back ? 'Is the bag the same for the second one?' : 'What is left in the bag for the second one?',
      steps: [`First one red: ${r}/${t}`, `Second one red: ${r2}/${t2}`, `${r}/${t} × ${r2}/${t2} = ${r * r2}/${t * t2}${hcf(r * r2, t * t2) > 1 ? ` = ${fraction(answer)}` : ''}`],
    };
  }
  const [a, b, c, d] = until(() => [int(rng, 3, 15), int(rng, 3, 15), int(rng, 3, 15), int(rng, 3, 15)] as const, (l) => new Set(l).size === 4 && [20, 25, 30, 40, 50].includes(total(l)));
  const t = a + b + c + d;
  const inYear = flip(rng);
  const answer = inYear ? rat(a, a + b) : rat(c, t);
  return {
    kind: 'number',
    prompt: inYear ? 'You pick someone from Year 9 without looking. What is the probability that they swim?' : 'You pick someone from the whole table without looking. What is the probability that they are in Year 10 and swim?',
    answer,
    format: 'fraction',
    mistakes: not(answer, inYear
      ? [slip(rat(a, t), 'You only pick from Year 9, so use the Year 9 total.'), slip(rat(a, a + c), 'That is out of all the swimmers. You pick from Year 9.'), slip(rat(a, b), 'The bottom number is everyone in Year 9.')]
      : [slip(rat(c, c + d), 'You pick from everyone, not just Year 10.'), slip(rat(a + c, t), 'That is all the swimmers. They have to be in Year 10 too.'), slip(rat(c + d, t), 'That is everyone in Year 10. They have to swim too.')]),
    hint: 'Who could you pick? That total goes on the bottom.',
    steps: inYear ? [`There are ${a + b} people in Year 9.`, `${a} of them swim.`, `${a}/${a + b}${hcf(a, a + b) > 1 ? ` = ${fraction(answer)}` : ''}`] : [`There are ${t} people altogether.`, `${c} of them are in Year 10 and swim.`, `${c}/${t}${hcf(c, t) > 1 ? ` = ${fraction(answer)}` : ''}`],
    picture: { type: 'table', head: ['', 'Swim', 'Don’t swim', 'Total'], rows: [['Year 9', `${a}`, `${b}`, `${a + b}`], ['Year 10', `${c}`, `${d}`, `${c + d}`], ['Total', `${a + c}`, `${b + d}`, `${t}`]] },
  };
}

export const chance: Skill = {
  id: 'chance', name: 'Chance', strand: 'Probability',
  levels: [
    { year: 5, make: howLikely, idea: 'Look at how many you want out of all of them. None is impossible, all is certain, and half is an even chance.' },
    { year: 6, make: spinner, idea: 'Probability is how many parts you want, out of how many there are. Count every part for the bottom number.' },
    { year: 7, make: notHappening, idea: 'Something either happens or it doesn’t. So the two chances always add up to one whole, or 100%.' },
    { year: 9, make: twoThings, idea: 'List every result you can get, and don’t miss any. Then count how many of them you want.' },
    { year: 10, make: treeOrTable, idea: [[/bag/, 'Follow one branch at a time and times the chances as you go. Check if the bag has changed.'], [/./, 'First work out who you are choosing from. That total goes on the bottom of the fraction.']] },
  ],
};
