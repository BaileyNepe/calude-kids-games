import { fraction, rat } from './rational';
import { carries, flip, int, noCarry, pick, shuffled, slip, smallFromBig, until, type Rng } from './tools';
import type { Draft, FlatShape, Level, Skill, SolidShape, TextOption, Thing } from './types';

const THINGS: readonly Thing[] = ['shell', 'star', 'fish', 'apple', 'flower'];
const many: Record<Thing, string> = { shell: 'shells', star: 'stars', fish: 'fish', apple: 'apples', flower: 'flowers' };
const s = (n: number): string => (n === 1 ? '' : 's');

function count(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const thing = pick(rng, THINGS);
    const n = int(rng, 2, 10);
    return {
      kind: 'number',
      prompt: `How many ${many[thing]} can you see?`,
      answer: rat(n),
      mistakes: [slip(n + 1, 'You may have counted one of them twice.'), slip(n - 1, 'One of them was missed.')],
      hint: 'Touch each one as you say the number.',
      steps: ['Touch them one at a time.', 'Say the next number each time.', `The last number you say is ${n}`],
      picture: { type: 'things', groups: [n], thing },
    };
  }
  if (level === 2) {
    const n = int(rng, 11, 20);
    return {
      kind: 'number',
      prompt: 'How many dots are there?',
      answer: rat(n),
      mistakes: [slip(n - 10, 'You counted one box. There is a full box of ten as well.'), slip(n + 1, 'Count the second box again.'), slip(n - 1, 'Count the second box again.')],
      hint: 'A full box has ten dots. Start from ten and count on.',
      steps: ['The full box has 10.', `The other box has ${n - 10}.`, `10 and ${n - 10} make ${n}`],
      picture: { type: 'frame', filled: n, size: 20 },
    };
  }
  const n = int(rng, 11, 99);
  const next = flip(rng);
  const answer = next ? n + 1 : n - 1;
  return {
    kind: 'number',
    prompt: `Which number comes just ${next ? 'after' : 'before'} ${n}?`,
    answer: rat(answer),
    mistakes: [slip(next ? n - 1 : n + 1, `That one comes ${next ? 'before' : 'after'} ${n}.`), slip(next ? n + 10 : n - 10, 'That is a jump of ten. Just move one.')],
    hint: next ? 'Count up one more.' : 'Count back one.',
    steps: [`Start at ${n}.`, next ? 'Count up 1.' : 'Count back 1.', `That gives ${answer}`],
  };
}

function bonds(level: Level, rng: Rng): Draft {
  const whole = level === 1 ? 5 : level === 2 ? 10 : pick(rng, [20, 100]);
  const by = whole === 100 ? 10 : 1;
  const have = int(rng, 1, whole / by - 1) * by;
  const need = whole - have;
  const first = level === 1 || flip(rng);
  const prompt = level === 1 ? `${have} and how many more make 5?` : first ? `${have} + ? = ${whole}` : `? + ${have} = ${whole}`;
  const mistakes = [slip(need + by, `${have} and ${need + by} make ${whole + by}. That is too many.`), slip(need - by, `${have} and ${need - by} make ${whole - by}. You need a bit more.`)];
  if (level > 1) mistakes.push(slip(whole + have, `The two numbers have to make ${whole}. You added them.`));
  return {
    kind: 'number',
    prompt,
    answer: rat(need),
    mistakes,
    hint: whole === 100 ? 'Count up in tens until you get to 100.' : level === 3 ? 'Get to ten first, then go on to twenty.' : 'Count the empty boxes.',
    steps:
      whole === 100
        ? [`${have / 10} tens and ${need / 10} tens make 10 tens.`, '10 tens is 100.', `${have} + ${need} = 100`]
        : [`Start with ${have}.`, `Count on until you get to ${whole}.`, `${have} + ${need} = ${whole}`],
    ...(whole === 100 ? {} : { picture: { type: 'frame', filled: have, size: whole as 5 | 10 | 20 } }),
  };
}

function sums(level: Level, rng: Rng): Draft {
  const plus = flip(rng);
  if (level === 1) {
    const thing = pick(rng, THINGS);
    const [a, b] = plus ? until(() => [int(rng, 1, 7), int(rng, 1, 7)] as const, ([x, y]) => x + y <= 10) : until(() => [int(rng, 3, 10), int(rng, 1, 7)] as const, ([x, y]) => x - y >= 1);
    const answer = plus ? a + b : a - b;
    return {
      kind: 'number',
      prompt: `${a} ${plus ? '+' : '-'} ${b}`,
      answer: rat(answer),
      mistakes: [slip(answer + 1, 'Count them again, one at a time.'), slip(answer - 1, 'Count them again, one at a time.'), slip(plus ? a : a + b, plus ? 'That is only the first group.' : 'Taking away makes it smaller.')],
      hint: plus ? 'Count both groups together.' : 'Count the ones that are not crossed out.',
      steps: plus ? [`Start with ${a}.`, `Count on ${b} more.`, `${a} + ${b} = ${answer}`] : [`Start with ${a}.`, `Take ${b} away.`, `${a} - ${b} = ${answer}`],
      picture: plus ? { type: 'things', groups: [a, b], thing } : { type: 'things', groups: [a], thing, gone: b },
    };
  }
  if (level === 2) {
    const [a, b] = until(() => [int(rng, plus ? 4 : 11, plus ? 9 : 18), int(rng, 3, 9)] as const, ([x, y]) => (plus ? x + y > 10 : x - y > 0 && x - y < 10));
    const answer = plus ? a + b : a - b;
    const bridge = plus ? 10 - a : a - 10;
    return {
      kind: 'number',
      prompt: `${a} ${plus ? '+' : '-'} ${b}`,
      answer: rat(answer),
      mistakes: [slip(answer - 1, 'Very close. Do not count the number you start on.'), slip(answer + 1, 'Very close. Do not count the number you start on.'), slip(plus ? Math.abs(a - b) : a + b, plus ? 'That is taking away. This one is adding.' : 'That is adding. This one is taking away.')],
      hint: plus ? `Fill up to 10 first. What goes with ${a}?` : 'Go back to 10 first, then take the rest.',
      steps: b === bridge ? [`Start at ${a}.`, `${bridge} takes you to 10.`, `${a} ${plus ? '+' : '-'} ${b} = ${answer}`] : [`${a} ${plus ? '+' : '-'} ${bridge} = 10`, `There ${b - bridge === 1 ? 'is' : 'are'} ${b - bridge} left to ${plus ? 'add' : 'take away'}.`, `10 ${plus ? '+' : '-'} ${b - bridge} = ${answer}`],
      ...(plus ? { picture: { type: 'frame', filled: a, more: b, size: 20 } } : {}),
    };
  }
  const [a, b] = until(() => [int(rng, 13, 89), int(rng, 3, 9)] as const, ([x, y]) => x % 10 !== 0 && (plus ? (x % 10) + y > 10 : (x % 10) - y < 0));
  const answer = plus ? a + b : a - b;
  const stop = plus ? a + 10 - (a % 10) : a - (a % 10);
  const bridge = Math.abs(stop - a);
  return {
    kind: 'number',
    prompt: `${a} ${plus ? '+' : '-'} ${b}`,
    answer: rat(answer),
    mistakes: [slip(answer + (plus ? -10 : 10), plus ? 'You went past a ten, so the tens go up by one.' : 'You went past a ten, so the tens go down by one.'), slip(answer + 1, 'Very close. Count the jumps again.')],
    hint: `Jump to ${stop} first.`,
    steps: [`${a} ${plus ? '+' : '-'} ${bridge} = ${stop}`, `There ${b - bridge === 1 ? 'is' : 'are'} ${b - bridge} left to ${plus ? 'add' : 'take away'}.`, `${stop} ${plus ? '+' : '-'} ${b - bridge} = ${answer}`],
  };
}

function twoDigit(level: Level, rng: Rng): Draft {
  const plus = flip(rng);
  const [a, b] = until<[number, number]>(
    () => [int(rng, plus ? 12 : 31, plus ? 78 : 98), level === 1 ? int(rng, 1, 6) * 10 : int(rng, 11, 69)],
    ([x, y]) => x % 10 !== 0 && (level === 1 || y % 10 !== 0) && (plus ? x + y < 100 : x - y > 9) && carries(x, y, plus) === (level === 3 ? 1 : 0),
  );
  const answer = plus ? a + b : a - b;
  const [tens, ones] = [b - (b % 10), b % 10];
  const middle = plus ? a + tens : a - tens;
  const sign = plus ? '+' : '-';
  const mistakes =
    level === 3
      ? [slip(plus ? noCarry(a, b) : smallFromBig(a, b), plus ? 'The ones made more than ten. Add one more ten.' : 'You cannot swap the ones around. Open up a ten instead.'), slip(answer + (plus ? 10 : -10), 'Check the tens again.')]
      : [slip(rat(plus ? a * 10 + b : a * 10 - b, 10), `The ${Math.floor(b / 10)} in ${b} means ${tens}.`), slip(answer + 10, 'Check the tens again.'), slip(plus ? answer - 10 : a + b, plus ? 'Check the tens again.' : 'That is adding. This one is taking away.')];
  return {
    kind: 'number',
    prompt: `${a} ${sign} ${b}`,
    answer: rat(answer),
    mistakes: mistakes.filter(({ value }) => value.d === 1),
    hint: ones ? `Split ${b} into ${tens} and ${ones}.` : `Count ${plus ? 'on' : 'back'} in tens. The ones stay the same.`,
    steps: ones
      ? [`Tens first: ${a} ${sign} ${tens} = ${middle}`, `Then the ones: ${middle} ${sign} ${ones}`, `The answer is ${answer}`]
      : [`${b} is ${tens / 10} ten${s(tens / 10)}.`, `Count ${plus ? 'on' : 'back'} ${tens / 10} ten${s(tens / 10)} from ${a}.`, `${a} ${sign} ${b} = ${answer}`],
  };
}

function place(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const [tens, ones] = until(() => [int(rng, 1, 5), int(rng, 1, 9)] as const, ([t, o]) => t !== o);
    const n = tens * 10 + ones;
    return {
      kind: 'number',
      prompt: 'What number do the blocks show?',
      answer: rat(n),
      mistakes: [slip(tens + ones, 'Each long block is worth ten, not one.'), slip(ones * 10 + tens, 'The tens go first, then the ones.')],
      hint: 'Each long block is ten. Each little block is one.',
      steps: [`${tens} long block${s(tens)}: ${tens * 10}`, `${ones} little block${s(ones)}: ${ones}`, `${tens * 10} and ${ones} make ${n}`],
      picture: { type: 'blocks', tens, ones },
    };
  }
  if (level === 2) {
    if (flip(rng)) {
      const [t, o] = until(() => [int(rng, 2, 9), int(rng, 1, 9)] as const, ([x, y]) => x !== y);
      return {
        kind: 'number',
        prompt: `What is the ${t} worth in ${t * 10 + o}?`,
        answer: rat(t * 10),
        mistakes: [slip(t, `The ${t} is in the tens place, so it is worth more than ${t}.`), slip(t * 10 + o, `That is the whole number. Just look at the ${t}.`), slip(o, `That is the ${o}. Look at the ${t}.`)],
        hint: 'Which place is it in, tens or ones?',
        steps: [`The ${t} is in the tens place.`, `It means ${t} tens.`, `${t} tens is ${t * 10}`],
      };
    }
    const [a, b] = until(() => [int(rng, 2, 8), int(rng, 1, 9)] as const, ([x, y]) => Math.abs(x - y) > 1);
    const values = [a * 10 + b, b * 10 + a, a * 11, (a + 1) * 10];
    return {
      kind: 'order',
      prompt: 'Put these in order, smallest first.',
      items: shuffled(rng, values).map((v) => ({ label: `${v}`, value: rat(v) })),
      hint: 'Look at the tens first. If they match, look at the ones.',
      steps: ['The number with the fewest tens comes first.', 'If the tens match, look at the ones.', [...values].sort((x, y) => x - y).join(', ')],
    };
  }
  const by = pick(rng, [10, 100]);
  const more = flip(rng);
  const n = until(() => int(rng, 121, 879), (v) => v % 10 !== 0 && ![0, 9].includes(Math.floor(v / 10) % 10));
  const answer = more ? n + by : n - by;
  const digit = by === 10 ? 'tens' : 'hundreds';
  return {
    kind: 'number',
    prompt: `What is ${by} ${more ? 'more' : 'less'} than ${n}?`,
    answer: rat(answer),
    mistakes: [slip(more ? n - by : n + by, `That is ${by} ${more ? 'less' : 'more'}.`), slip(more ? n + 110 - by : n - 110 + by, `Change the ${digit}, not the ${by === 10 ? 'hundreds' : 'tens'}.`), slip(more ? n + 1 : n - 1, `Change the ${digit}, not the ones.`)],
    hint: `Only the ${digit} need to change.`,
    steps: [`Find the ${digit} in ${n}.`, `Make it one ${by === 10 ? 'ten' : 'hundred'} ${more ? 'more' : 'less'}.`, `That gives ${answer}`],
  };
}

function skip(level: Level, rng: Rng): Draft {
  const by = pick(rng, level === 1 ? [2, 10] : level === 2 ? [5, 3, 10] : [4, 8, 6, 50, 100, 25]);
  const back = level === 2 && by === 10;
  const from = back ? int(rng, 6, 9) * 10 + int(rng, 1, 9) : level === 1 && by === 2 ? int(rng, 0, 5) * 2 : int(rng, 0, 4) * by;
  const step = back ? -by : by;
  const list = [0, 1, 2, 3].map((i) => from + step * (i + (from === 0 ? 1 : 0)));
  const last = list[3]!;
  const answer = last + step;
  return {
    kind: 'number',
    prompt: `What comes next? ${list.join(', ')}, ...`,
    answer: rat(answer),
    mistakes: [slip(last + Math.sign(step), 'Each jump is bigger than one.'), slip(answer + step, 'That is one jump too far.'), slip(last - step, 'That is going the other way.')].filter(({ value }) => value.n > 0),
    hint: 'How big is each jump?',
    steps: [`Each jump goes ${back ? 'down' : 'up'} by ${by}.`, `The last number is ${last}.`, `${last} ${back ? '-' : '+'} ${by} = ${answer}`],
  };
}

const HOLDERS = [['plate', 'bun'], ['nest', 'egg'], ['boat', 'cat'], ['bag', 'pearl']] as const;

function groups(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const thing = pick(rng, THINGS);
    if (flip(rng)) {
      const n = int(rng, 2, 10);
      return {
        kind: 'number',
        prompt: `Double ${n}`,
        answer: rat(n * 2),
        mistakes: [slip(n + 2, `Double means ${n} and another ${n}.`), slip(n, `That is just one lot of ${n}.`), slip(n * 2 + 1, 'Very close. Count them again.')],
        hint: 'Double means two lots of the same.',
        steps: [`Double means ${n} and ${n} more.`, `${n} + ${n}`, `Double ${n} is ${n * 2}`],
        picture: { type: 'things', groups: [n, n], thing },
      };
    }
    const [lots, each] = until(() => [int(rng, 2, 4), int(rng, 2, 5)] as const, ([x, y]) => x !== y);
    return {
      kind: 'number',
      prompt: `There are ${lots} groups with ${each} ${many[thing]} in each. How many altogether?`,
      answer: rat(lots * each),
      mistakes: [slip(lots + each, `Count all the ${many[thing]}. Do not add ${lots} and ${each}.`), slip(each, 'That is just one group.'), slip(lots * each - 1, 'One of them was missed.')],
      hint: `Count ${each} for each group.`,
      steps: [`Each group has ${each}.`, `Count in ${each}s: ${Array.from({ length: lots }, (_, i) => each * (i + 1)).join(', ')}`, `Altogether there are ${lots * each}`],
      picture: { type: 'things', groups: Array.from({ length: lots }, () => each), thing },
    };
  }
  const by = pick(rng, level === 2 ? [2, 5, 10] : [3, 4, 6, 8]);
  const n = until(() => int(rng, 2, 10), (v) => v !== by);
  const total = n * by;
  if (flip(rng)) {
    const [holder, item] = pick(rng, HOLDERS);
    const story = level === 2 && flip(rng);
    return {
      kind: 'number',
      prompt: story ? `There are ${n} ${holder}s with ${by} ${item}s in each. How many ${item}s are there?` : `${n} × ${by}`,
      answer: rat(total),
      mistakes: [slip(n + by, `That is adding. You need ${n} lots of ${by}.`), slip(total - by, `That is ${n - 1} lots of ${by}. You need ${n}.`), slip(total + by, `That is ${n + 1} lots of ${by}. You need ${n}.`)],
      hint: `Count in ${by}s.`,
      steps: [`Count in ${by}s, ${n} times.`, Array.from({ length: n }, (_, i) => by * (i + 1)).slice(0, -1).join(', ') + ' ...', `${n} × ${by} = ${total}`],
    };
  }
  const story = level === 2 || flip(rng);
  return {
    kind: 'number',
    prompt: story ? `Share ${total} pearls between ${by} friends. How many does each friend get?` : `${total} ÷ ${by}`,
    answer: rat(n),
    mistakes: [slip(total - by, 'That is taking away. This one is sharing.'), slip(n + 1, `${by} lots of ${n + 1} is ${by * (n + 1)}. That is too many.`), slip(n - 1, `${by} lots of ${n - 1} is ${by * (n - 1)}. There are some left to share.`)],
    hint: `What times ${by} makes ${total}?`,
    steps: [`Count in ${by}s until you reach ${total}.`, `That takes ${n} jumps.`, `${total} ÷ ${by} = ${n}`],
  };
}

function halves(level: Level, rng: Rng): Draft {
  const thing = pick(rng, THINGS);
  if (level < 3) {
    const [parts, name] = level === 1 ? ([2, 'Half'] as const) : pick(rng, [[4, 'A quarter'], [3, 'A third'], [2, 'Half']] as const);
    const share = level === 1 ? int(rng, 1, 10) : parts === 2 ? int(rng, 8, 25) : int(rng, 2, 6);
    const total = parts * share;
    return {
      kind: 'number',
      prompt: `${name} of ${total}`,
      answer: rat(share),
      mistakes: [slip(total - parts, `Share ${total} into ${parts} equal groups. Do not take ${parts} away.`), slip(total * 2, `${name} is smaller than ${total}, not bigger.`), slip(share + 1, `${parts} groups of ${share + 1} would be ${parts * (share + 1)}.`)],
      hint: `Share them into ${['two', 'three', 'four'][parts - 2]} equal groups.`,
      steps: [`${name} means ${parts} equal groups.`, `Share ${total} between them.`, `There are ${share} in each group`],
      ...(total <= 20 ? { picture: { type: 'things', groups: [total], thing } } : {}),
    };
  }
  const [n, d] = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [3, 8], [5, 8], [7, 8]] as const);
  return {
    kind: 'number',
    prompt: 'What fraction of the bar is pink?',
    answer: rat(n, d),
    format: 'fraction',
    mistakes: [slip(rat(d - n, d), 'That is the white part.'), ...(d === n + 1 ? [] : [slip(rat(n, d - n), 'The bottom number is all the parts, not just the white ones.')]), slip(rat(n, d + 1), 'Count all the parts again.')],
    hint: 'All the parts go on the bottom. The pink parts go on the top.',
    steps: [`There are ${d} equal parts, so ${d} goes on the bottom.`, `${n} ${n === 1 ? 'is' : 'are'} pink, so ${n} goes on the top.`, `The pink part is ${fraction(rat(n, d))}`],
    picture: { type: 'cut', parts: d, shaded: n },
  };
}

const FLAT: Record<FlatShape, { sides: number; tell: string }> = {
  circle: { sides: 0, tell: 'A circle is round all the way.' },
  triangle: { sides: 3, tell: 'A triangle has 3 sides.' },
  square: { sides: 4, tell: 'A square has 4 sides, all the same length.' },
  rectangle: { sides: 4, tell: 'A rectangle has 2 long sides and 2 short sides.' },
  pentagon: { sides: 5, tell: 'A pentagon has 5 sides.' },
  hexagon: { sides: 6, tell: 'A hexagon has 6 sides.' },
  octagon: { sides: 8, tell: 'An octagon has 8 sides.' },
};
const SOLID: Record<SolidShape, string> = {
  cube: 'A cube has 6 square faces, all the same.',
  cuboid: 'A cuboid is a box with rectangle faces.',
  sphere: 'A sphere is round like a ball.',
  cylinder: 'A cylinder is shaped like a tin can.',
  cone: 'A cone has a round bottom and a point.',
  pyramid: 'A pyramid has triangle sides that meet at a point.',
};

function named<T extends string>(rng: Rng, shape: T, among: readonly T[], tell: (one: T) => string): Pick<Extract<Draft, { kind: 'text' }>, 'answer' | 'wrong'> {
  const wrong: TextOption[] = shuffled(rng, among.filter((other) => other !== shape)).slice(0, 3).map((other) => ({ label: other, why: tell(other) }));
  return { answer: shape, wrong };
}

function shapes(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const among = ['circle', 'triangle', 'square', 'rectangle'] as const;
    const shape = pick(rng, among);
    return {
      kind: 'text',
      prompt: 'What is this shape called?',
      ...named(rng, shape, among, (one) => FLAT[one].tell),
      hint: 'Count the straight sides. Are they the same length?',
      steps: ['Look at the sides.', FLAT[shape].tell, `It is a ${shape}`],
      picture: { type: 'shape', shape },
    };
  }
  if (level === 2) {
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
  const among = Object.keys(SOLID) as SolidShape[];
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

const hourAfter = (h: number): number => (h % 12) + 1;

function clock(level: Level, rng: Rng): Draft {
  const hour = int(rng, 1, 12);
  const next = hourAfter(hour);
  if (level === 1) {
    const half = flip(rng);
    const other = until(() => int(rng, 1, 12), (h) => h !== hour && h !== next);
    return {
      kind: 'text',
      prompt: 'What time is it?',
      answer: half ? `half past ${hour}` : `${hour} o'clock`,
      wrong: half
        ? [{ label: `half past ${next}`, why: `The short hand has not reached ${next} yet.` }, { label: `${hour} o'clock`, why: 'For o\'clock, the long hand points straight up.' }, { label: `half past ${other}`, why: 'Look at the short hand. It shows the hour.' }]
        : [{ label: `half past ${hour}`, why: 'For half past, the long hand points straight down.' }, { label: `${next} o'clock`, why: 'Look at the short hand. It shows the hour.' }, { label: `${other} o'clock`, why: 'Look at the short hand. It shows the hour.' }],
      hint: 'The short hand shows the hour. Is the long hand up or down?',
      steps: [half ? 'The long hand points down, so it is half past.' : 'The long hand points up, so it is o\'clock.', half ? `The short hand is just past ${hour}.` : `The short hand points to ${hour}.`, half ? `It is half past ${hour}` : `It is ${hour} o'clock`],
      picture: { type: 'clock', hour, minute: half ? 30 : 0 },
    };
  }
  if (level === 2) {
    const past = flip(rng);
    return {
      kind: 'text',
      prompt: 'What time is it?',
      answer: past ? `quarter past ${hour}` : `quarter to ${next}`,
      wrong: past
        ? [{ label: `quarter to ${hour}`, why: 'The long hand is on the right side, so it is past.' }, { label: `half past ${hour}`, why: 'For half past, the long hand points straight down.' }, { label: `quarter past ${next}`, why: `The short hand has not reached ${next} yet.` }]
        : [{ label: `quarter to ${hour}`, why: `The short hand has gone past ${hour}. It is nearly at ${next}.` }, { label: `quarter past ${next}`, why: 'The long hand is on the left side, so it is quarter to.' }, { label: `half past ${hour}`, why: 'For half past, the long hand points straight down.' }],
      hint: 'If the long hand is on the right, it is past. On the left, it is to.',
      steps: [past ? 'The long hand is on the 3, so it is quarter past.' : 'The long hand is on the 9, so it is quarter to.', past ? `The short hand is just after ${hour}.` : `The short hand is just before ${next}.`, past ? `It is quarter past ${hour}` : `It is quarter to ${next}`],
      picture: { type: 'clock', hour, minute: past ? 15 : 45 },
    };
  }
  const five = until(() => int(rng, 1, 11), (f) => f !== 6 && f !== hour && f !== next);
  const time = (h: number, m: number): string => `${h}:${`${m}`.padStart(2, '0')}`;
  const minute = five * 5;
  return {
    kind: 'text',
    prompt: 'What time is it?',
    answer: time(hour, minute),
    wrong: [
      { label: time(five, hour === 12 ? 0 : hour * 5), why: 'The hands are swapped. The short hand shows the hour.' },
      { label: time(hour, five), why: `When the long hand is on ${five}, count in fives.` },
      { label: time(next, minute), why: `The short hand has not reached ${next} yet.` },
    ],
    hint: 'Read the short hand first. Then count in fives for the long hand.',
    steps: [`The short hand has not reached ${next} yet, so the hour is ${hour}.`, `The long hand is on ${five}: ${five} × 5 = ${minute} minutes.`, `It is ${time(hour, minute)}`],
    picture: { type: 'clock', hour, minute },
  };
}

const GOODS: readonly [string, number, number][] = [['kite', 3, 9], ['bucket', 2, 6], ['sun hat', 4, 9], ['toy boat', 5, 9], ['shell necklace', 2, 8]];
const dollars = (cents: number): string => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;

function money(level: Level, rng: Rng): Draft {
  if (level < 3) {
    const kinds = level === 1 ? [100, 200] : [10, 20, 50];
    const cents = until(
      () => Array.from({ length: int(rng, 2, level === 1 ? 5 : 4) }, () => pick(rng, kinds)).sort((a, b) => b - a),
      (list) => new Set(list).size > 1 && (level === 1 || list.reduce((x, y) => x + y, 0) < 200),
    );
    const total = cents.reduce((x, y) => x + y, 0) / (level === 1 ? 100 : 1);
    const running = cents.map((_, i) => cents.slice(0, i + 1).reduce((x, y) => x + y, 0) / (level === 1 ? 100 : 1));
    return {
      kind: 'number',
      prompt: 'How much money is this?',
      answer: rat(total),
      unit: level === 1 ? '$' : 'c',
      mistakes: [slip(cents.length, 'That is how many coins there are. Look at the number on each coin.'), slip(running[running.length - 2]!, 'One coin was missed.'), slip(total + cents[0]! / (level === 1 ? 100 : 1), 'One coin was counted twice.')],
      hint: 'Start with the biggest coins.',
      steps: [`Start with the biggest coin: ${level === 1 ? `$${running[0]}` : `${running[0]}c`}`, 'Add the coins one at a time.', `${running.map((v) => (level === 1 ? `$${v}` : `${v}c`)).join(', ')}`],
      picture: { type: 'coins', cents },
    };
  }
  const [item, lo, hi] = pick(rng, GOODS);
  const price = int(rng, lo, hi) * 100 + pick(rng, [0, 0, 50, 20, 80]);
  const paid = price < 500 && flip(rng) ? 500 : pick(rng, [1000, 2000]);
  const change = paid - price;
  const whole = Math.ceil(price / 100) * 100;
  return {
    kind: 'number',
    prompt: `A ${item} costs ${dollars(price)}. You pay with $${paid / 100}. How much change do you get?`,
    answer: rat(change, 100),
    unit: '$',
    mistakes: [slip(rat(paid + price, 100), 'Change is what is left, so take away.'), slip(rat(change + 100, 100), `Count up from ${dollars(price)} again. One dollar too many.`), slip(rat(price, 100), 'That is the price. How much is left over?')],
    hint: `Count up from ${dollars(price)} to $${paid / 100}.`,
    steps: price % 100 ? [`${dollars(price)} to $${whole / 100} is ${whole - price}c.`, `$${whole / 100} to $${paid / 100} is $${(paid - whole) / 100}.`, `The change is ${dollars(change)}`] : [`Start at ${dollars(price)}.`, `Count up to $${paid / 100}.`, `The change is ${dollars(change)}`],
  };
}

function area(level: Level, rng: Rng): Draft {
  const around = flip(rng);
  const [w, h] = until(() => (level === 1 ? [int(rng, 2, 6), int(rng, 2, 5)] : [int(rng, 3, 12), int(rng, 2, 9)]) as [number, number], ([x, y]) => x > y && x * y !== 2 * (x + y));
  if (level === 1 && !around)
    return {
      kind: 'number',
      prompt: 'How many squares cover this shape?',
      answer: rat(w * h),
      mistakes: [slip(w + h, `That is one row and one column. Count every square.`), slip(2 * (w + h), 'That is the distance around the edge.'), slip(w * h - w, 'One row was missed.')],
      hint: 'Count one row. How many rows are there?',
      steps: [`Each row has ${w} squares.`, `There are ${h} rows.`, `${h} × ${w} = ${w * h}`],
      picture: { type: 'tiles', wide: w, high: h, squares: true },
    };
  if (level < 3) {
    const place = pick(rng, ['garden', 'raft', 'pool', 'deck']);
    const [ask, answer, unit] = around ? ([level === 1 ? 'How far is it all the way around the edge?' : 'What is its perimeter?', 2 * (w + h), 'm'] as const) : (['What is its area?', w * h, 'm²'] as const);
    return {
      kind: 'number',
      prompt: `A ${place} is ${w} m long and ${h} m wide. ${ask}`,
      answer: rat(answer),
      unit,
      mistakes: around ? [slip(w + h, 'That is only two of the four sides.'), slip(w * h, 'That is the area inside. Go around the edge instead.')] : [slip(2 * (w + h), 'That is the distance around the edge. Area is the space inside.'), slip(w + h, 'Area is length times width, not added.')],
      hint: around ? (level === 1 ? 'There are four sides to add up.' : 'Perimeter means all the way around the edge. There are four sides.') : 'How many 1 m squares fit in one row? How many rows?',
      steps: around ? [`One long side and one short side: ${w} + ${h} = ${w + h}`, 'There are two of each.', `${w + h} × 2 = ${answer} m`] : [`Each row has ${w} squares.`, `There are ${h} rows.`, `${w} × ${h} = ${answer} m²`],
      picture: { type: 'tiles', wide: w, high: h, labels: [`${w} m`, `${h} m`] },
    };
  }
  const kind = pick(rng, ['side', 'triangle', 'corner'] as const);
  if (kind === 'side')
    return {
      kind: 'number',
      prompt: `A rectangle has an area of ${w * h} m². It is ${h} m wide. How long is it?`,
      answer: rat(w),
      unit: 'm',
      mistakes: [slip(w * h - h, 'Area is length times width, so undo it by dividing.'), slip(rat(w * h, 2 * h), 'Only halve it for a triangle.'), slip(w * h * h, 'Divide the area by the side you know.')],
      hint: `What times ${h} makes ${w * h}?`,
      steps: ['Area = length × width', `${w * h} ÷ ${h}`, `It is ${w} m long`],
      picture: { type: 'tiles', wide: w, high: h, labels: ['?', `${h} m`] },
    };
  if (kind === 'triangle') {
    const base = w % 2 && h % 2 ? w + 1 : w;
    return {
      kind: 'number',
      prompt: `A right-angled sail is ${base} m along the bottom and ${h} m high. What is its area?`,
      answer: rat((base * h) / 2),
      unit: 'm²',
      mistakes: [slip(base * h, 'That is the whole rectangle. A triangle is half of it.'), slip(base + h, 'Multiply the sides, then halve.')],
      hint: 'Two of these sails make a rectangle.',
      steps: [`The rectangle would be ${base} × ${h} = ${base * h} m²`, 'The sail is half of that.', `${base * h} ÷ 2 = ${(base * h) / 2} m²`],
      picture: { type: 'right-triangle', a: `${h} m`, b: `${base} m`, c: '' },
    };
  }
  const [W, H] = [int(rng, 6, 12), int(rng, 5, 9)];
  const [cw, ch] = [int(rng, 2, 4), int(rng, 2, 3)];
  const answer = W * H - cw * ch;
  return {
    kind: 'number',
    prompt: `A deck is ${W} m by ${H} m. A ${cw} m by ${ch} m corner is cut out for a tree. What area is left?`,
    answer: rat(answer),
    unit: 'm²',
    mistakes: [slip(W * H, 'That is the whole deck. Take away the corner.'), slip((W - cw) * (H - ch), 'Only one corner is gone, not a whole strip off each side.'), slip(W * H + cw * ch, 'The corner is cut out, so take it away.')],
    hint: 'Find the whole deck first. Then take away the corner.',
    steps: [`Whole deck: ${W} × ${H} = ${W * H} m²`, `Corner: ${cw} × ${ch} = ${cw * ch} m²`, `${W * H} - ${cw * ch} = ${answer} m²`],
    picture: { type: 'tiles', wide: W, high: H, labels: [`${W} m`, `${H} m`], missing: [cw, ch] },
  };
}

export const FIRST_SKILLS: readonly Skill[] = [
  { id: 'count', name: 'Counting', strand: 'First steps', ages: [5, 6, 7], last: 7, make: count },
  { id: 'bonds', name: 'Making 5, 10 and 20', strand: 'First steps', ages: [5, 6, 7], last: 7, make: bonds },
  { id: 'sums', name: 'Small sums', strand: 'First steps', ages: [5, 6, 7], last: 8, make: sums },
  { id: 'place', name: 'Tens and ones', strand: 'First steps', ages: [6, 7, 8], last: 8, make: place },
  { id: 'skip', name: 'Counting in jumps', strand: 'First steps', ages: [6, 7, 8], last: 8, make: skip },
  { id: 'groups', name: 'Groups and sharing', strand: 'First steps', ages: [6, 7, 8], last: 8, make: groups },
  { id: 'two-digit', name: 'Two-digit sums', strand: 'First steps', ages: [7, 8, 9], last: 9, make: twoDigit },
];

export const HALVES: Skill = { id: 'halves', name: 'Halves and quarters', strand: 'Fractions', ages: [6, 7, 8], last: 9, make: halves };
export const SHAPES: Skill = { id: 'shapes', name: 'Naming shapes', strand: 'Shape', ages: [5, 6, 7], last: 8, make: shapes };
export const AREA: Skill = { id: 'area', name: 'Area and perimeter', strand: 'Shape', ages: [8, 10, 12], make: area };
export const MEASURE_SKILLS: readonly Skill[] = [
  { id: 'clock', name: 'Telling the time', strand: 'Measure', ages: [6, 7, 8], last: 9, make: clock },
  { id: 'money', name: 'Money', strand: 'Measure', ages: [6, 7, 9], last: 10, make: money },
];
