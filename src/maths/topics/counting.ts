import { rat } from '../rational';
import type { Story } from '../story';
import { carries, flip, int, MANY, noCarry, pick, plural, shuffled, slip, smallFromBig, until, type Rng } from '../tools';
import type { Draft, NumberDraft, Skill } from '../types';

function countThings(rng: Rng, story: Story): Draft {
  const thing = pick(rng, story.things);
  const n = int(rng, 2, 10);
  return {
    kind: 'number',
    prompt: `How many ${MANY[thing]} can you see?`,
    answer: rat(n),
    mistakes: [slip(n + 1, 'You may have counted one of them twice.'), slip(n - 1, 'One of them was missed.')],
    hint: 'Touch each one as you say the number.',
    steps: ['Touch them one at a time.', 'Say the next number each time.', `The last number you say is ${n}`],
    picture: { type: 'things', groups: [n], thing },
  };
}

function countFrame(rng: Rng): Draft {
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

const nextDoor = (least: number, most: number) => (rng: Rng): Draft => {
  const n = int(rng, least, most);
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
};

const IN_ORDER = 'Numbers go in order, like houses on a street. After means one more, and before means one less.';

export const count: Skill = {
  id: 'count', name: 'Counting', strand: 'Number',
  levels: [
    { year: 1, make: countThings, idea: 'Touch each thing once, and say one number each time. The last number you say is how many there are.' },
    { year: 1, make: countFrame, idea: 'When a box of ten is full, you don’t have to count it. Just say ten, then keep counting.' },
    { year: 1, make: nextDoor(2, 19), idea: IN_ORDER },
    { year: 2, make: nextDoor(21, 119), idea: IN_ORDER },
  ],
};

const partners = (whole: 5 | 10 | 20) => (rng: Rng): Draft => {
  const have = int(rng, 1, whole - 1);
  const need = whole - have;
  const first = whole === 5 || flip(rng);
  const mistakes = [slip(need + 1, `${have} and ${need + 1} make ${whole + 1}. That is too many.`), slip(need - 1, `${have} and ${need - 1} make ${whole - 1}. You need a bit more.`)];
  if (whole > 5) mistakes.push(slip(whole + have, `The two numbers have to make ${whole}. You added them.`));
  return {
    kind: 'number',
    prompt: whole === 5 ? `${have} and how many more make 5?` : first ? `${have} + ? = ${whole}` : `? + ${have} = ${whole}`,
    answer: rat(need),
    mistakes,
    hint: whole === 20 ? 'Get to ten first, then go on to twenty.' : 'Count the empty boxes.',
    steps: [`Start with ${have}.`, `Count on until you get to ${whole}.`, `${have} + ${need} = ${whole}`],
    picture: { type: 'frame', filled: have, size: whole },
  };
};

function tensToHundred(rng: Rng): Draft {
  const have = int(rng, 1, 9) * 10;
  const need = 100 - have;
  return {
    kind: 'number',
    prompt: flip(rng) ? `${have} + ? = 100` : `? + ${have} = 100`,
    answer: rat(need),
    mistakes: [slip(need + 10, `${have} and ${need + 10} make 110. That is too many.`), slip(need - 10, `${have} and ${need - 10} make 90. You need a bit more.`), slip(100 + have, 'The two numbers have to make 100. You added them.')],
    hint: 'Count up in tens until you get to 100.',
    steps: [`${have / 10} ten${plural(have / 10)} and ${need / 10} ten${plural(need / 10)} make 10 tens.`, '10 tens is 100.', `${have} + ${need} = 100`],
  };
}

function anyToHundred(rng: Rng): Draft {
  const have = until(() => int(rng, 11, 89), (n) => n % 10 !== 0);
  const need = 100 - have;
  const ten = have + 10 - (have % 10);
  return {
    kind: 'number',
    prompt: flip(rng) ? `${have} + ? = 100` : `? + ${have} = 100`,
    answer: rat(need),
    mistakes: [slip(need + 10, `The ones make an extra ten, so ${have} and ${need + 10} make 110.`), slip(need - 10, `${have} and ${need - 10} make 90. You need one more ten.`), slip(100 + have, 'The two numbers have to make 100. You added them.')],
    hint: `Go from ${have} to ${ten} first.`,
    steps: [`${have} to ${ten} is ${ten - have}.`, `${ten} to 100 is ${100 - ten}.`, `${ten - have} + ${100 - ten} = ${need}`],
  };
}

export const bonds: Skill = {
  id: 'bonds', name: 'Making 10, 20 and 100', strand: 'Number',
  levels: [
    { year: 1, make: partners(5), idea: 'Some numbers go together to make 5. The empty boxes show you how many are missing.' },
    { year: 1, make: partners(10), idea: 'Every number has a partner that makes 10. The empty boxes show you which one it is.' },
    {
      year: 2,
      make: (rng) => (flip(rng) ? partners(20)(rng) : tensToHundred(rng)),
      idea: [[/100/, 'Making 100 is just like making 10, but with tens. 6 and 4 make 10, so 60 and 40 make 100.'], [/20/, 'To make 20, stop at 10 on the way. Then it is only 10 more.']],
    },
    { year: 3, make: anyToHundred, idea: 'Go up to the next ten first, then go on to 100. Add your two jumps together.' },
  ],
};

function sumsWithThings(rng: Rng, story: Story): Draft {
  const plus = flip(rng);
  const thing = pick(rng, story.things);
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

function teens(rng: Rng): Draft {
  const plus = flip(rng);
  const [ones, b] = until(() => [int(rng, 1, 9), int(rng, 1, 8)] as const, ([x, y]) => (plus ? x + y <= 9 : x - y >= 0));
  const a = 10 + ones;
  const answer = plus ? a + b : a - b;
  const left = plus ? ones + b : ones - b;
  return {
    kind: 'number',
    prompt: `${a} ${plus ? '+' : '-'} ${b}`,
    answer: rat(answer),
    mistakes: [slip(left, 'Do not forget the ten.'), slip(answer + 1, 'Very close. Do not count the number you start on.'), slip(answer - 1, 'Very close. Do not count the number you start on.')],
    hint: 'The ten stays the same. Only the ones change.',
    steps: [`${a} is 10 and ${ones}.`, `${ones} ${plus ? '+' : '-'} ${b} = ${left}`, `10 and ${left} make ${answer}`],
    picture: plus ? { type: 'frame', filled: a, more: b, size: 20 } : { type: 'frame', filled: a, more: 0, size: 20 },
  };
}

function crossTen(rng: Rng): Draft {
  const plus = flip(rng);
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

function threeNumbers(rng: Rng): Draft {
  const a = until(() => int(rng, 2, 8), (n) => n !== 5);
  const extra = until(() => int(rng, 2, 9), (n) => n !== a && n !== 10 - a);
  const order = shuffled(rng, [a, 10 - a, extra]);
  const total = 10 + extra;
  return {
    kind: 'number',
    prompt: order.join(' + '),
    answer: rat(total),
    mistakes: [slip(total - order[2]!, `You added two of them. There is still the ${order[2]} to add.`), slip(total + 1, 'Very close. Add them again.'), slip(total - 1, 'Very close. Add them again.')],
    hint: 'Can you spot two numbers that make 10?',
    steps: [`${a} and ${10 - a} make 10.`, `There is ${extra} left to add.`, `10 + ${extra} = ${total}`],
  };
}

function crossAnyTen(rng: Rng): Draft {
  const plus = flip(rng);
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

export const sums: Skill = {
  id: 'sums', name: 'Small sums', strand: 'Number',
  levels: [
    { year: 1, make: sumsWithThings, idea: [[/\+/, 'Adding means putting together. Start with the first number and count on.'], [/-/, 'Taking away means some of them go. Count the ones that are left.']] },
    { year: 1, make: teens, idea: 'Numbers like 13 are just ten and some ones. Leave the ten alone and work with the ones.' },
    { year: 2, make: crossTen, idea: [[/\+/, 'Ten is a good place to stop. Fill up to 10 first, then add what is left.'], [/-/, 'Go back to 10 first, then take away the rest. It is easy to take away from 10.']] },
    { year: 2, make: threeNumbers, idea: 'You can add in any order you like. Look for two numbers that make 10 and add those first.' },
    { year: 2, make: crossAnyTen, idea: 'Jump to the nearest ten first. From there, the rest is easy.' },
  ],
};

function readBlocks(rng: Rng): Draft {
  const [tens, ones] = until(() => [int(rng, 1, 5), int(rng, 1, 9)] as const, ([t, o]) => t !== o);
  const n = tens * 10 + ones;
  return {
    kind: 'number',
    prompt: 'What number do the blocks show?',
    answer: rat(n),
    mistakes: [slip(tens + ones, 'Each long block is worth ten, not one.'), slip(ones * 10 + tens, 'The tens go first, then the ones.')],
    hint: 'Each long block is ten. Each little block is one.',
    steps: [`${tens} long block${plural(tens)}: ${tens * 10}`, `${ones} little block${plural(ones)}: ${ones}`, `${tens * 10} and ${ones} make ${n}`],
    picture: { type: 'blocks', tens, ones },
  };
}

function tensDigit(rng: Rng): Draft {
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

const roundTo = (by: 10 | 100, least: number, most: number) => (rng: Rng): Draft => {
  const n = until(() => int(rng, least, most), (v) => v % by !== 0 && v % 10 !== 0);
  const down = n - (n % by);
  const up = down + by;
  const goesUp = n % by >= by / 2;
  const [answer, other] = goesUp ? [up, down] : [down, up];
  const digit = by === 10 ? n % 10 : Math.floor(n / 10) % 10;
  return {
    kind: 'number',
    prompt: `Round ${n} to the nearest ${by}.`,
    answer: rat(answer),
    mistakes: [slip(other, `${n} is closer to ${answer}.`), slip(goesUp ? up + by : down - by, `That is not one of the two ${by === 10 ? 'tens' : 'hundreds'} next to ${n}.`), ...(by === 100 ? [slip(Math.round(n / 10) * 10, 'That is the nearest 10. You need the nearest 100.')] : [])],
    hint: `Which two ${by === 10 ? 'tens' : 'hundreds'} is ${n} between? Which one is closer?`,
    steps: [`${n} is between ${down} and ${up}.`, digit === 5 && (by === 10 || n % 10 === 0) ? `It is exactly halfway, so round up.` : `Halfway is ${down + by / 2}, and ${n} is ${goesUp ? 'past it' : 'before it'}.`, `${n} rounds to ${answer}`],
  };
};

function tenMoreLess(rng: Rng): Draft {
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

const NEAREST = 'Rounding means finding the closest tidy number. If you are exactly halfway, go up.';

export const place: Skill = {
  id: 'place', name: 'Tens and ones', strand: 'Number',
  levels: [
    { year: 1, make: readBlocks, idea: 'We put things into tens so they are quick to count. Long blocks are tens and little blocks are ones.' },
    { year: 2, make: tensDigit, idea: [[/worth/, 'It matters where a digit sits. A 4 in the ones place is just 4, but in the tens place it means 40.'], [/order/, 'To see which number is bigger, look at the tens first. Only check the ones if the tens match.']] },
    { year: 2, make: roundTo(10, 11, 99), idea: NEAREST },
    { year: 3, make: tenMoreLess, idea: 'Adding 10 only changes the tens. Adding 100 only changes the hundreds.' },
    { year: 3, make: (rng) => (flip(rng) ? roundTo(10, 111, 989) : roundTo(100, 111, 949))(rng), idea: NEAREST },
  ],
};

const jumps = (sizes: readonly number[], down?: number) => (rng: Rng): Draft => {
  const by = pick(rng, sizes);
  const back = by === down;
  const from = back ? int(rng, 6, 9) * 10 + int(rng, 1, 9) : by === 2 ? int(rng, 0, 5) * 2 : int(rng, 0, 4) * by;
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
};

export const skip: Skill = {
  id: 'skip', name: 'Counting in jumps', strand: 'Number',
  levels: [
    { year: 1, make: jumps([2, 10]), idea: 'Look at how far it is from one number to the next. Every jump is the same size, so just jump again.' },
    { year: 2, make: jumps([5, 3, 10], 10), idea: 'Find the size of one jump, then do it again. Watch out, because some patterns go down!' },
    { year: 3, make: jumps([3, 4, 8, 5, 100]), idea: 'Take one number away from the next one to find the jump. Then add the jump to the last number.' },
    { year: 4, make: jumps([6, 7, 9, 25, 50]), idea: 'Find the jump, then add it on. If it is a hard number to add, split it: 9 is one less than 10.' },
  ],
};

function doubles(rng: Rng, story: Story): Draft {
  const thing = pick(rng, story.things);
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
    prompt: `There are ${lots} groups with ${each} ${MANY[thing]} in each. How many altogether?`,
    answer: rat(lots * each),
    mistakes: [slip(lots + each, `Count all the ${MANY[thing]}. Do not add ${lots} and ${each}.`), slip(each, 'That is just one group.'), slip(lots * each - 1, 'One of them was missed.')],
    hint: `Count ${each} for each group.`,
    steps: [`Each group has ${each}.`, `Count in ${each}s: ${Array.from({ length: lots }, (_, i) => each * (i + 1)).join(', ')}`, `Altogether there are ${lots * each}`],
    picture: { type: 'things', groups: Array.from({ length: lots }, () => each), thing },
  };
}

const equalGroups = (sizes: readonly number[], inWords: boolean) => (rng: Rng, story: Story): Draft => {
  const by = pick(rng, sizes);
  const n = until(() => int(rng, 2, 10), (v) => v !== by);
  const total = n * by;
  if (flip(rng)) {
    const [holder, item] = pick(rng, story.holders);
    const told = inWords && flip(rng);
    return {
      kind: 'number',
      prompt: told ? `There are ${n} ${holder}s with ${by} ${item}s in each. How many ${item}s are there?` : `${n} × ${by}`,
      answer: rat(total),
      mistakes: [slip(n + by, `That is adding. You need ${n} lots of ${by}.`), slip(total - by, `That is ${n - 1} lot${plural(n - 1)} of ${by}. You need ${n}.`), slip(total + by, `That is ${n + 1} lots of ${by}. You need ${n}.`)],
      hint: `Count in ${by}s.`,
      steps: [`Count in ${by}s, ${n} times.`, `${Array.from({ length: n }, (_, i) => by * (i + 1)).slice(0, -1).join(', ')} ...`, `${n} × ${by} = ${total}`],
    };
  }
  const told = inWords || flip(rng);
  return {
    kind: 'number',
    prompt: told ? `Share ${total} ${story.share} between ${by} friends. How many does each friend get?` : `${total} ÷ ${by}`,
    answer: rat(n),
    mistakes: [slip(total - by, 'That is taking away. This one is sharing.'), slip(n + 1, `${by} lots of ${n + 1} is ${by * (n + 1)}. That is too many.`), slip(n - 1, `${by} lots of ${n - 1} is ${by * (n - 1)}. There are some left to share.`)],
    hint: `What times ${by} makes ${total}?`,
    steps: [`Count in ${by}s until you reach ${total}.`, `That takes ${n} jumps.`, `${total} ÷ ${by} = ${n}`],
  };
};

function easyTimes(rng: Rng): Draft {
  const [t, o, by] = until(() => [int(rng, 1, 4), int(rng, 1, 4), int(rng, 2, 4)] as const, ([x, y, z]) => x * z < 10 && y * z < 10 && x !== y);
  const n = t * 10 + o;
  return {
    kind: 'number',
    prompt: `${n} × ${by}`,
    answer: rat(n * by),
    mistakes: [slip(t * 10 * by + o, `You multiplied the ${t * 10} but not the ${o}.`), slip(t * 10 * by, `Do not forget the ${o} one${plural(o)}.`), slip(n + by, `That is adding. You need ${by} lots of ${n}.`)],
    hint: `Split ${n} into ${t * 10} and ${o}.`,
    steps: [`${t * 10} × ${by} = ${t * 10 * by}`, `${o} × ${by} = ${o * by}`, `${t * 10 * by} + ${o * by} = ${n * by}`],
  };
}

const IN_JUMPS = 'When every group is the same size, you can count in jumps. Make one jump for each group.';

export const groups: Skill = {
  id: 'groups', name: 'Groups and sharing', strand: 'Number',
  levels: [
    { year: 1, make: doubles, idea: [[/Double/, 'Double means two lots of the same number. Add the number to itself.'], [/groups/, IN_JUMPS]] },
    { year: 2, make: equalGroups([2, 5, 10], true), idea: [[/Share/, 'Sharing means everyone gets the same. Count in jumps until you have used them all up.'], [/How many/, IN_JUMPS], [/×/, 'The × sign means lots of. So 3 × 5 is 3 lots of 5, and you can count it in jumps.']] },
    { year: 3, make: equalGroups([3, 4, 8], false), idea: [[/÷|Share/, 'Dividing is times backwards. Ask yourself what you times by to get there.'], [/×/, 'If you forget a times sum, count up in jumps. Make one jump for each lot.']] },
    { year: 3, make: easyTimes, idea: 'Split the big number into tens and ones. Times each part, then put them back together.' },
  ],
};

const twoDigits = (tensOnly: boolean, over: 0 | 1) => (rng: Rng): Draft => {
  const plus = flip(rng);
  const [a, b] = until<[number, number]>(
    () => [int(rng, plus ? 12 : 31, plus ? 78 : 98), tensOnly ? int(rng, 1, 6) * 10 : int(rng, 11, 69)],
    ([x, y]) => x % 10 !== 0 && (tensOnly || y % 10 !== 0) && (plus ? x + y < 100 : x - y > 9) && carries(x, y, plus) === over,
  );
  const answer = plus ? a + b : a - b;
  const [tens, ones] = [b - (b % 10), b % 10];
  const middle = plus ? a + tens : a - tens;
  const sign = plus ? '+' : '-';
  const mistakes: NumberDraft['mistakes'] = over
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
      : [`${b} is ${tens / 10} ten${plural(tens / 10)}.`, `Count ${plus ? 'on' : 'back'} ${tens / 10} ten${plural(tens / 10)} from ${a}.`, `${a} ${sign} ${b} = ${answer}`],
  };
};

export const twoDigit: Skill = {
  id: 'two-digit', name: 'Two-digit sums', strand: 'Number',
  levels: [
    { year: 2, make: twoDigits(true, 0), idea: 'When you add or take away tens, only the tens change. The ones stay just as they are.' },
    { year: 3, make: twoDigits(false, 0), idea: 'Split the second number into tens and ones. Do the tens first, then the ones.' },
    { year: 3, make: twoDigits(false, 1), idea: 'Split the second number and do the tens first. The ones might take you past a ten, and that’s fine.' },
  ],
};
