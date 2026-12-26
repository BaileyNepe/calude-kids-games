import { add, compare, decimal, div, hcf, mul, num, rat, same, sub, write, type Rat } from '../rational';
import type { Story } from '../story';
import { bracketed, carries, flip, int, noCarry, oneDraw, pick, plural, shuffled, signed, slip, smallFromBig, sup, until, wrongOnes, type Rng } from '../tools';
import type { Draft, Skill } from '../types';

interface Columns {
  places: 0 | 1 | 2;
  a: [least: number, most: number];
  b: [least: number, most: number];
  ragged?: boolean;
}

const columnSum = ({ places, a: first, b: second, ragged }: Columns) => (rng: Rng): Draft => {
  const plus = flip(rng);
  const s = 10 ** places;
  const [a, b] = until<[number, number]>(
    () => {
      const [x, y] = [int(rng, ...first), int(rng, ...second)];
      const z = ragged ? Math.round(y / 10) * 10 : y;
      return [Math.max(x, z), Math.min(x, z)];
    },
    ([x, y]) => (plus ? noCarry(x, y) !== x + y : smallFromBig(x, y) !== x - y) && x - y > s && (!places || x % 10 !== 0) && (!ragged || (y / 10) % 10 !== 0) && (places > 0 || carries(x, y, plus) === 1),
  );
  const [A, B] = [rat(a, s), rat(b, s)];
  const answer = plus ? add(A, B) : sub(A, B);
  const mistakes = plus
    ? [slip(rat(noCarry(a, b), s), 'One of the columns made ten or more. Carry the ten into the next column.')]
    : [slip(rat(smallFromBig(a, b), s), 'In one column the bottom digit is bigger. Borrow from the next column instead of swapping the digits.')];
  if (ragged) mistakes.push(slip(rat(plus ? a + b / 10 : a - b / 10, s), 'Line up the decimal points, not the last digits.'));
  else mistakes.push(slip(add(answer, rat(plus ? -10 : 10, s)), plus ? 'Check the carry: one ten went missing.' : 'You borrowed a ten but did not take it off the next column.'));
  const round = rat(Math.round(num(B)));
  const gap = sub(B, round);
  const middle = plus ? add(A, round) : sub(A, round);
  return {
    kind: 'number',
    prompt: `${decimal(A)} ${plus ? '+' : '-'} ${decimal(B)}`,
    answer,
    mistakes,
    hint: places ? 'Line up the decimal points before you start.' : 'Work from the right, one column at a time.',
    steps:
      places && gap.n !== 0
        ? [`${decimal(B)} is close to ${round.n}.`, `${decimal(A)} ${plus ? '+' : '-'} ${round.n} = ${decimal(middle)}`, `Now fix the ${decimal(rat(Math.abs(gap.n), gap.d))}: the answer is ${decimal(answer)}`]
        : [`Split ${decimal(B)} into ${Math.floor(num(B) / 100) * 100 || Math.floor(num(B) / 10) * 10} and the rest.`, `${plus ? 'Add' : 'Take away'} the big part first, then the rest.`, `${decimal(A)} ${plus ? '+' : '-'} ${decimal(B)} = ${decimal(answer)}`],
  };
};

const SPLIT = 'A big sum is just a few small ones. Split the second number, then do the biggest part first.';

export const addSub: Skill = {
  id: 'add-sub', name: 'Adding and taking away', strand: 'Number',
  levels: [
    { year: 3, make: columnSum({ places: 0, a: [120, 899], b: [12, 98] }), idea: SPLIT },
    { year: 4, make: columnSum({ places: 0, a: [120, 899], b: [105, 899] }), idea: SPLIT },
    { year: 4, make: columnSum({ places: 1, a: [140, 900], b: [30, 600] }), idea: 'If a number is close to a whole one, use the whole one instead. Then fix the little bit at the end.' },
    { year: 5, make: columnSum({ places: 2, a: [1400, 9000], b: [300, 6000], ragged: true }), idea: 'Keep tenths with tenths and hundredths with hundredths. Using a whole number nearby makes it easier, and you fix the little bit after.' },
  ],
};

function tables(rng: Rng): Draft {
  const a = int(rng, 3, 10);
  const b = int(rng, 6, 10);
  return {
    kind: 'number',
    prompt: `${a} × ${b}`,
    answer: rat(a * b),
    mistakes: [slip(a * (b - 1), `That is ${b - 1} lots of ${a}. You need ${b} lots.`), slip(a * (b + 1), `That is ${b + 1} lots of ${a}. You need ${b} lots.`), slip(a + b, 'That is adding. This one is times.')],
    hint: b === 10 ? `Start from ${a} × 5 = ${a * 5}, then double it.` : `Start from ${a} × 5 = ${a * 5}, or ${a} × 10 = ${a * 10}.`,
    steps: [`${a} × 5 = ${a * 5}`, `${a} × ${b - 5} = ${a * (b - 5)}`, `${a * 5} + ${a * (b - 5)} = ${a * b}`],
  };
}

function bigTimesSmall(rng: Rng): Draft {
  const a = until(() => int(rng, 13, 98), (n) => n % 10 > 1);
  const b = int(rng, 3, 9);
  const ta = a - (a % 10);
  return {
    kind: 'number',
    prompt: `${a} × ${b}`,
    answer: rat(a * b),
    mistakes: [slip(ta * b + (a % 10), `You multiplied the ${ta} but not the ${a % 10}.`), slip(ta * b, `Do not forget the ${a % 10} ones.`)],
    hint: `Split ${a} into ${ta} and ${a % 10}.`,
    steps: [`${ta} × ${b} = ${ta * b}`, `${a % 10} × ${b} = ${(a % 10) * b}`, `${ta * b} + ${(a % 10) * b} = ${a * b}`],
  };
}

function elevensAndTwelves(rng: Rng): Draft {
  const a = pick(rng, [11, 12]);
  const b = int(rng, 3, 12);
  const more = a - 10;
  return {
    kind: 'number',
    prompt: flip(rng) ? `${a} × ${b}` : `${b} × ${a}`,
    answer: rat(a * b),
    mistakes: [slip(b * 10, `That is 10 lots of ${b}. You need ${a} lots.`), slip(b * 10 + more, `The extra ${more} ${more === 1 ? 'is' : 'are'} lots of ${b} as well.`), slip(a * (b + 1), `That is ${b + 1} lots of ${a}. You need ${b}.`)],
    hint: `Start from 10 lots of ${b}.`,
    steps: [`10 × ${b} = ${b * 10}`, `${more} × ${b} = ${b * more}`, `${b * 10} + ${b * more} = ${a * b}`],
  };
}

function longTimes(rng: Rng): Draft {
  const a = until(() => int(rng, 13, 35), (n) => n % 10 > 1);
  const b = pick(rng, [11, 12, 15, 21]);
  const [tens, ones] = [b - (b % 10), b % 10];
  return {
    kind: 'number',
    prompt: `${a} × ${b}`,
    answer: rat(a * b),
    mistakes: [slip((a - (a % 10)) * tens + (a % 10) * ones, 'Only two of the four boxes were added. Every part of one number times every part of the other.'), slip(a * ones + (a * tens) / 10, `The ${tens / 10} in ${b} is worth ${tens}, not ${tens / 10}.`), slip(a * tens, `Do not forget the other ${ones} lot${plural(ones)} of ${a}.`)],
    hint: `Split ${b} into ${tens} and ${ones}.`,
    steps: [`${a} × ${tens} = ${a * tens}`, `${a} × ${ones} = ${a * ones}`, `${a * tens} + ${a * ones} = ${a * b}`],
  };
}

function decimalTimesWhole(rng: Rng): Draft {
  const [a, b] = until(() => [int(rng, 2, 25), int(rng, 3, 9)] as const, ([x]) => x % 10 !== 0);
  const A = rat(a, 10);
  return {
    kind: 'number',
    prompt: flip(rng) ? `${decimal(A)} × ${b}` : `${b} × ${decimal(A)}`,
    answer: rat(a * b, 10),
    mistakes: [slip(a * b, `${decimal(A)} is ${a} tenths, so the answer is in tenths too.`), slip(rat(a * b, 100), 'Only one of the numbers is in tenths.'), slip(add(A, rat(b)), 'That is adding. This one is times.')],
    hint: `Think of ${decimal(A)} as ${a} tenths.`,
    steps: [`${decimal(A)} is ${a} tenths.`, `${a} × ${b} = ${a * b}`, `${a * b} tenths = ${decimal(rat(a * b, 10))}`],
  };
}

function decimalTimesDecimal(rng: Rng): Draft {
  const [a, b] = [int(rng, 2, 9), int(rng, 2, 9)];
  return {
    kind: 'number',
    prompt: `${decimal(rat(a, 10))} × ${decimal(rat(b, 10))}`,
    answer: rat(a * b, 100),
    mistakes: [slip(rat(a * b, 10), 'A tenth of a tenth is a hundredth, so the answer is smaller than both numbers.'), slip(rat(a * b, 1000), 'Count the places again: two tenths multiplied give hundredths.')],
    hint: 'Will the answer be bigger or smaller than what you started with?',
    steps: [`${a} × ${b} = ${a * b}`, 'Tenths × tenths = hundredths.', `${a * b} hundredths = ${decimal(rat(a * b, 100))}`],
  };
}

const PARTS = 'Split the big number into tens and ones. Times each part, then add them together.';

export const times: Skill = {
  id: 'times', name: 'Times', strand: 'Number',
  levels: [
    { year: 4, make: tables, idea: 'You don’t have to know them all. Start from one you do know, like 5 times, then add the rest.' },
    { year: 4, make: bigTimesSmall, idea: PARTS },
    { year: 5, make: elevensAndTwelves, idea: 'Ten times is easy, so do that first. Then add one more lot for 11, or two more lots for 12.' },
    { year: 5, make: longTimes, idea: 'Split one of the numbers into tens and ones. Times by each part, then add them together.' },
    { year: 7, make: decimalTimesWhole, idea: 'Think of the decimal as a number of tenths. Do the times sum, then turn the tenths back into a decimal.' },
    { year: 8, make: decimalTimesDecimal, idea: 'Do the sum as if there were no decimal points. Then put them back: tenths times tenths makes hundredths.' },
  ],
};

function divideFacts(rng: Rng): Draft {
  const d = int(rng, 3, 10);
  const q = until(() => int(rng, 3, 10), (n) => n !== d);
  return {
    kind: 'number',
    prompt: `${d * q} ÷ ${d}`,
    answer: rat(q),
    mistakes: [slip(q + 1, `${d} × ${q + 1} = ${d * (q + 1)}, which is too many.`), slip(q - 1, `${d} × ${q - 1} = ${d * (q - 1)}, which is not enough.`), slip(d * q - d, 'That is taking away. This one is sharing.')],
    hint: `What times ${d} makes ${d * q}?`,
    steps: [`Ask: ${d} × ? = ${d * q}`, `${d} × ${q} = ${d * q}`, `So ${d * q} ÷ ${d} = ${q}`],
  };
}

function divideInParts(rng: Rng): Draft {
  const [d, q] = until(() => [int(rng, 3, 9), int(rng, 13, 89)] as const, ([x, y]) => x * y >= 100 && x * y <= 500 && y % 10 !== 0 && x * (y % 10) !== y);
  const [tens, ones] = [q - (q % 10), q % 10];
  return {
    kind: 'number',
    prompt: `${d * q} ÷ ${d}`,
    answer: rat(q),
    mistakes: [slip(tens, `There is still ${d * ones} left to share.`), slip(tens / 10 + ones, `The ${tens / 10} is ${tens / 10} tens, so it is worth ${tens}.`), slip(q + 10, `${d} × ${q + 10} = ${d * (q + 10)}, which is too many.`)],
    hint: `Split ${d * q} into ${d * tens} and ${d * ones}.`,
    steps: [`${d * tens} ÷ ${d} = ${tens}`, `${d * ones} ÷ ${d} = ${ones}`, `${tens} + ${ones} = ${q}`],
  };
}

function leftOvers(rng: Rng, { trip, pack }: Story): Draft {
  const seats = int(rng, 4, 9);
  const q = int(rng, 5, 14);
  const r = int(rng, 1, seats - 1);
  const people = seats * q + r;
  const up = flip(rng);
  return {
    kind: 'number',
    prompt: up
      ? `${people} ${trip.riders} ${trip.need}. Each ${trip.ride} holds ${seats}. How many ${trip.ride}s are needed?`
      : `A ${pack.who} has ${people} ${pack.items}. Each ${pack.box} holds ${seats}. How many full ${/(x|ch)$/.test(pack.box) ? `${pack.box}es` : `${pack.box}s`} will there be?`,
    answer: rat(up ? q + 1 : q),
    mistakes: [
      up ? slip(q, `${q} of them carry ${seats * q}, so ${r} would be left behind.`) : slip(q + 1, `The last ${pack.box} would only have ${r} in it, so it is not full.`),
      slip(r, 'That is the number left over.'),
    ],
    hint: 'Divide first, then think about what the left-over ones mean.',
    steps: [`${people} ÷ ${seats} = ${q} with ${r} left over.`, up ? `The ${r} left over still need a ${trip.ride}.` : `The ${r} left over do not fill a ${pack.box}.`, `The answer is ${up ? q + 1 : q}`],
  };
}

function divideToDecimal(rng: Rng): Draft {
  const d = pick(rng, [2, 4, 5, 8]);
  const q = int(rng, 2, 12);
  const r = int(rng, 1, d - 1);
  const n = q * d + r;
  const answer = rat(n, d);
  return {
    kind: 'number',
    prompt: `Write ${n} ÷ ${d} as a decimal.`,
    answer,
    mistakes: [slip(rat(q * 10 + r, 10), `The ${r} left over still has to be shared between ${d}. It is not ${r} tenths.`), slip(q, `There is ${r} left over. Share that out too.`), slip(q + 1, `${d} × ${q + 1} = ${d * (q + 1)}, which is too many.`)].filter(({ value }) => !same(value, answer)),
    hint: `How many ${d}s fit into ${n}? What is left over?`,
    steps: [`${n} ÷ ${d} = ${q} with ${r} left over.`, `${r} ÷ ${d} = ${decimal(rat(r, d))}`, `${q} + ${decimal(rat(r, d))} = ${decimal(answer)}`],
  };
}

function divideByPart(rng: Rng): Draft {
  const [n, d] = until(() => [int(rng, 2, 12), int(rng, 2, 9)] as const, ([x, y]) => x !== y);
  return {
    kind: 'number',
    prompt: `${n} ÷ 1/${d}`,
    answer: rat(n * d),
    mistakes: [slip(rat(n, d), `That is ${n} ÷ ${d}. Here you are counting how many ${d === 2 ? 'halves' : `pieces of 1/${d}`} fit into ${n}.`), slip(n + d, 'Each whole gives you that many pieces, so multiply.'), slip(d, `That is how many fit into 1. There are ${n} of those.`)],
    hint: `How many pieces of size 1/${d} fit into 1?`,
    steps: [`${d} pieces of size 1/${d} fit into 1.`, `There are ${n} wholes.`, `${n} × ${d} = ${n * d}`],
  };
}

function divideByDecimal(rng: Rng): Draft {
  const by = pick(rng, [rat(1, 2), rat(1, 5), rat(1, 10), rat(1, 4), rat(2, 5)]);
  const n = int(rng, 2, 12) * by.n;
  const answer = div(rat(n), by);
  return {
    kind: 'number',
    prompt: `${n} ÷ ${decimal(by)}`,
    answer,
    mistakes: [slip(mul(rat(n), by), `That is ${n} × ${decimal(by)}. How many lots of ${decimal(by)} fit into ${n}?`), slip(div(answer, rat(10)), 'Check the size: many small pieces fit into each whole.')],
    hint: `How many lots of ${decimal(by)} fit into 1?`,
    steps: [`Scale both numbers by ${by.d}: ${n * by.d} ÷ ${by.n}`, 'Scaling both by the same amount keeps the answer the same.', `${n * by.d} ÷ ${by.n} = ${answer.n}`],
  };
}

export const divide: Skill = {
  id: 'divide', name: 'Dividing', strand: 'Number',
  levels: [
    { year: 4, make: divideFacts, idea: 'Every dividing sum is a times sum with a gap in it. Find the number that fills the gap.' },
    { year: 4, make: divideInParts, idea: 'Split the big number into two parts that are easy to share. Share each part, then add the answers.' },
    { year: 5, make: leftOvers, idea: 'Things don’t always share out evenly. Do the dividing, then think about what the left-over ones mean.' },
    { year: 6, make: divideToDecimal, idea: 'You can share the left-over ones too. Cut them into equal bits, and that gives you the decimal part.' },
    { year: 7, make: divideByPart, idea: 'Dividing by a fraction asks how many of those pieces fit. Count how many fit in one whole, then times it.' },
    { year: 9, make: divideByDecimal, idea: 'If you times both numbers by the same amount, the answer stays the same. Use that to get rid of the decimal.' },
  ],
};

const COLUMN = ['tens', 'ones', 'tenths', 'hundredths'];

const digitWorth = (places: 1 | 2) => (rng: Rng): Draft => {
  const size = places + 2;
  const digits = shuffled(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, size);
  const s = 10 ** places;
  const worth = (at: number, digit: number): Rat => rat(digit * 10 ** (size - 1 - at), s);
  const value = digits.reduce((sum, d, at) => add(sum, worth(at, d)), rat(0));
  const at = rng() < 0.75 ? int(rng, 2, size - 1) : int(rng, 0, 1);
  const d = digits[at]!;
  const answer = worth(at, d);
  return {
    kind: 'number',
    prompt: `In ${decimal(value)}, what is the ${d} worth?`,
    answer,
    mistakes: digits.map((_, p) => p).filter((p) => p !== at).map((p) => slip(worth(p, d), `That would put the ${d} in the ${COLUMN[p]} column.`)),
    hint: places === 1 ? 'Columns go tens, ones, then after the point tenths.' : 'Columns go tens, ones, then after the point tenths, hundredths.',
    steps: [`The columns are ${COLUMN.slice(0, size).join(', ')}.`, `The ${d} is in the ${COLUMN[at]} column.`, `So it is worth ${decimal(answer)}`],
  };
};

function orderDecimals(rng: Rng): Draft {
  const w = int(rng, 0, 4);
  const t = int(rng, 3, 8);
  const values = [rat(w * 1000 + t * 100, 1000), rat(w * 1000 + (t - 1) * 100 + int(rng, 5, 9) * 10 + 5, 1000), rat(w * 1000 + (t - 1) * 100 + int(rng, 1, 4) * 10, 1000), rat(w * 1000 + t * 100 + int(rng, 1, 9), 1000)];
  return {
    kind: 'order',
    prompt: 'Put these in order, smallest first.',
    items: shuffled(rng, values).map((value) => ({ label: decimal(value), value })),
    hint: 'Longer does not mean bigger. Compare the tenths first.',
    steps: ['Fill the gaps with zeros so they all have three decimal places.', 'Compare tenths, then hundredths, then thousandths.', [...values].sort(compare).map(decimal).join(', ')],
  };
}

function roundDecimal(rng: Rng): Draft {
  const value = until(() => int(rng, 1015, 9984), (n) => n % 10 !== 0 && Math.round(n / 10) % 10 !== 0 && n % 10 !== 5);
  const down = Math.floor(value / 10);
  const answer = rat(Math.round(value / 10), 10);
  const other = rat(same(answer, rat(down, 10)) ? down + 1 : down, 10);
  return {
    kind: 'number',
    prompt: `Round ${decimal(rat(value, 100))} to 1 decimal place.`,
    answer,
    mistakes: [slip(other, 'Look at the hundredths digit: 5 or more rounds up, 4 or less stays.'), slip(Math.round(value / 100), 'That is rounded to a whole number. Keep one digit after the point.')],
    hint: 'Look at the second digit after the point.',
    steps: [`Keep one digit after the point: ${decimal(rat(down, 10))}...`, `The next digit is ${value % 10}, so it ${value % 10 >= 5 ? 'rounds up' : 'stays'}.`, `The answer is ${decimal(answer)}`],
  };
}

function significant(rng: Rng): Draft {
  const keep = int(rng, 1, 3);
  const cut = 10 ** (4 - keep);
  const n = until(() => int(rng, 1112, 8888), (v) => v % 10 !== 0 && Math.round(v / cut) % 10 !== 0 && Math.floor(v / cut) % 10 !== 0 && !`${v}`.includes('0'));
  const scale = pick(rng, [rat(10), rat(1), rat(1, 100), rat(1, 1000)]);
  const value = mul(rat(n), scale);
  const kept = Math.round(n / cut);
  const answer = mul(rat(kept * cut), scale);
  const next = Number(`${n}`[keep]);
  const other = mul(rat((next >= 5 ? kept - 1 : kept + 1) * cut), scale);
  return {
    kind: 'number',
    prompt: `Round ${write(value)} to ${keep} significant figure${plural(keep)}.`,
    answer,
    mistakes: [slip(other, `Look at the next digit, the ${next}. 5 or more rounds up, 4 or less stays.`), ...(num(answer) >= 10 ? [slip(rat(kept), 'Keep the zeros, so the number stays about the same size.')] : []), slip(mul(rat(Math.round(n / (cut / 10)) * (cut / 10)), scale), `That is ${keep + 1} significant figures.`)],
    hint: 'Start counting from the first digit that is not zero.',
    steps: [`Keep the first ${keep} digit${plural(keep)}: ${`${n}`.slice(0, keep)}`, `The next digit is ${next}, so it ${next >= 5 ? 'rounds up' : 'stays'}.`, `The answer is ${write(answer)}`],
  };
}

const POINT = 'The decimal point keeps the whole ones apart from the bits. After it come tenths, then hundredths.';

export const decimals: Skill = {
  id: 'decimals', name: 'Decimals', strand: 'Number',
  levels: [
    { year: 4, make: digitWorth(1), idea: 'The decimal point keeps the whole ones apart from the bits. The first place after it is for tenths.' },
    { year: 5, make: digitWorth(2), idea: POINT },
    { year: 6, make: orderDecimals, idea: 'A longer decimal isn’t always a bigger one. Line them up and compare the tenths first.' },
    { year: 6, make: roundDecimal, idea: 'To round, look at the next digit along. If it is 5 or more, go up. If it is less than 5, stay.' },
    { year: 10, make: significant, idea: 'Significant figures are the digits that matter most. Count them from the first one that isn’t zero.' },
  ],
};

function onALine(rng: Rng): Draft {
  const max = pick(rng, [100, 1000]);
  const target = until(() => int(rng, max * 0.08, max * 0.92), (n) => n % (max / 10) !== 0);
  return {
    kind: 'line',
    prompt: `Where does ${target} go?`,
    min: 0,
    max,
    target: rat(target),
    tolerance: max * 0.05,
    hint: `Find ${max / 2} first. It is halfway.`,
    steps: [`Halfway is ${max / 2}.`, `${target} is ${target > max / 2 ? 'past' : 'before'} halfway.`, `It sits near ${Math.round(target / (max / 10)) * (max / 10)}`],
  };
}

function fractionOnALine(rng: Rng): Draft {
  const [n, d] = pick(rng, [[1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [7, 10]] as const);
  const whole = int(rng, 0, 1);
  const target = rat(whole * d + n, d);
  return {
    kind: 'line',
    prompt: `Where does ${whole ? `${whole} ` : ''}${n}/${d} go?`,
    min: 0,
    max: 2,
    target,
    tolerance: 0.1,
    hint: 'Is it more or less than 1? More or less than a half?',
    steps: [`Cut each whole into ${d} equal parts.`, `Count ${n} part${plural(n)}${whole ? ' past 1' : ''}.`, `That is about ${num(target).toFixed(2)}`],
  };
}

function estimateSum(rng: Rng): Draft {
  const plus = flip(rng);
  const [a, b] = until(() => [int(rng, 212, 889), int(rng, 112, 689)] as const, ([x, y]) => [x, y].every((n) => n % 100 !== 0 && n % 100 !== 50 && Math.abs((n % 100) - 50) > 8) && Math.round(x / 100) - Math.round(y / 100) > 0);
  const [ra, rb] = [Math.round(a / 100) * 100, Math.round(b / 100) * 100];
  const answer = plus ? ra + rb : ra - rb;
  const sign = plus ? '+' : '-';
  const floor = (n: number): number => Math.floor(n / 100) * 100;
  return {
    kind: 'number',
    prompt: `Estimate ${a} ${sign} ${b} by rounding both numbers to the nearest 100.`,
    answer: rat(answer),
    mistakes: [slip(plus ? a + b : a - b, 'That is exact. An estimate should be quicker.'), slip(plus ? floor(a) + floor(b) : floor(a) - floor(b), 'Round to the nearest hundred. That can mean rounding up.'), slip(answer + 100, 'Check which hundred each number is closest to.')],
    hint: `${a} rounds to ${ra}.`,
    steps: [`${a} is about ${ra} and ${b} is about ${rb}.`, 'Now the sum is easy.', `${ra} ${sign} ${rb} = ${answer}`],
  };
}

function estimateTimes(rng: Rng): Draft {
  const [a, b] = until<[number, number]>(() => [int(rng, 18, 92), int(rng, 18, 92)], ([p, q]) => p % 10 !== 0 && q % 10 !== 0 && p % 10 !== 5 && q % 10 !== 5);
  const ra = Math.round(a / 10) * 10;
  const rb = Math.round(b / 10) * 10;
  return {
    kind: 'number',
    prompt: `Estimate ${a} × ${b} by rounding both numbers to the nearest 10.`,
    answer: rat(ra * rb),
    mistakes: [slip((ra * rb) / 10, 'Check the zeros: tens times tens makes hundreds.'), slip(Math.floor(a / 10) * 10 * Math.floor(b / 10) * 10, 'Round to the nearest ten. That can mean rounding up.'), slip(a * b, 'That is exact. An estimate should be quicker.')],
    hint: `${a} rounds to ${ra}.`,
    steps: [`${a} is about ${ra} and ${b} is about ${rb}.`, `${ra / 10} × ${rb / 10} = ${(ra * rb) / 100}, then two zeros.`, `${ra} × ${rb} = ${ra * rb}`],
  };
}

export const estimate: Skill = {
  id: 'estimate', name: 'Estimating', strand: 'Number',
  levels: [
    { year: 3, make: onALine, idea: 'Halfway is the best place to start on a number line. Find it, then decide which side you need.' },
    { year: 4, make: fractionOnALine, idea: 'Cut each whole into equal parts in your mind. The bottom of the fraction tells you how many parts.' },
    { year: 5, make: estimateSum, idea: 'Round each number to the closest hundred, then do the easy sum. You only need to be close.' },
    { year: 7, make: estimateTimes, idea: 'Round each number to the nearest ten first, and the sum gets much easier. You only need to be close.' },
  ],
};

function throughZero(rng: Rng): Draft {
  const by = int(rng, 1, 6);
  const from = int(rng, 1, 3) * by + (by > 2 && flip(rng) ? int(rng, 1, by - 1) : 0);
  const list = [0, 1, 2, 3].map((i) => from - by * i);
  const answer = from - by * 4;
  return {
    kind: 'number',
    prompt: `What comes next? ${list.join(', ')}, ...`,
    answer: rat(answer),
    signed: true,
    mistakes: [slip(-answer, 'You have gone below zero, so the number needs a minus sign.'), slip(answer + 2 * by, 'The numbers are going down, not up.'), slip(answer - by, 'That is one jump too far.')],
    hint: 'Zero is not the end. Keep going down past it.',
    steps: [`Each jump goes down by ${by}.`, `The last number is ${list[3]}.`, `${list[3]} - ${by} = ${answer}`],
    picture: { type: 'line', min: answer - 1, max: from + 1, marks: [{ at: from, label: 'start' }, { at: list[3]!, label: 'here' }] },
  };
}

function upAndDown(rng: Rng, story: Story): Draft {
  const from = -int(rng, 2, 15);
  const move = until(() => int(rng, 3, 20), (m) => m !== -from);
  const up = flip(rng);
  const answer = up ? from + move : from - move;
  const { who, unit, ask, zero, high, ...ways } = story.depth;
  const gap = unit === 'm' ? ' m' : unit;
  return {
    kind: 'number',
    prompt: `${who} is at ${from}${gap}. It ${up ? ways.up : ways.down} ${move}${gap}. ${ask}${up && answer > 0 && high ? ` (${high})` : ''}`,
    answer: rat(answer),
    signed: true,
    unit,
    mistakes: [slip(-answer, 'Right distance, but check which side of zero you are on.'), slip(up ? from - move : from + move, up ? 'Going up means the number gets bigger.' : 'Going down means the number gets smaller.')],
    hint: `Picture a number line going straight up and down, with ${zero} at 0.`,
    steps: [`Start at ${from}.`, `Move ${move} ${up ? 'up' : 'down'}.`, `${from} ${up ? '+' : '-'} ${move} = ${answer}`],
    picture: { type: 'line', min: Math.min(from, answer) - 2, max: Math.max(0, answer) + 2, marks: [{ at: from, label: 'start' }, { at: answer, label: 'end' }] },
  };
}

function orderIntegers(rng: Rng): Draft {
  const values = until(() => [-int(rng, 6, 15), -int(rng, 1, 5), int(rng, 1, 5), int(rng, 6, 15), -int(rng, 1, 15)].slice(flip(rng) ? 0 : 1).slice(0, 5), (list) => new Set(list).size === list.length && list.filter((n) => n < 0).length >= 2);
  const least = Math.min(...values);
  return {
    kind: 'order',
    prompt: 'Put these in order, smallest first.',
    items: shuffled(rng, values).map((v) => ({ label: `${v}`, value: rat(v) })),
    hint: 'Which one is furthest below zero?',
    steps: ['Negative numbers come before zero.', `The one furthest below zero is ${least}.`, [...values].sort((x, y) => x - y).join(', ')],
  };
}

function addNegatives(rng: Rng): Draft {
  const a = until(() => int(rng, -12, 12), (n) => n !== 0);
  const b = -int(rng, 2, 12);
  const plus = flip(rng);
  const answer = plus ? a + b : a - b;
  return {
    kind: 'number',
    prompt: `${a} ${plus ? '+' : '-'} ${bracketed(b)}`,
    answer: rat(answer),
    signed: true,
    mistakes: [slip(plus ? a - b : a + b, plus ? 'Adding a negative moves you down.' : 'Taking away a negative moves you up.'), slip(-answer, 'Check the sign of your answer.')],
    hint: plus ? 'Adding a debt leaves you with less.' : 'Taking away a debt leaves you with more.',
    steps: [`${plus ? '+' : '-'} ${bracketed(b)} is the same as ${plus ? '-' : '+'} ${-b}`, `So it becomes ${a} ${plus ? '-' : '+'} ${-b}`, `The answer is ${answer}`],
  };
}

function timesNegatives(rng: Rng): Draft {
  const a = -int(rng, 2, 9);
  const b = (flip(rng) ? 1 : -1) * int(rng, 2, 9);
  const c = until(() => int(rng, -9, 9), (n) => n !== 0);
  return {
    kind: 'number',
    prompt: `${a} × ${bracketed(b)} ${signed(c)}`,
    answer: rat(a * b + c),
    signed: true,
    mistakes: [slip(-a * b + c, b < 0 ? 'Negative × negative makes a positive.' : 'Negative × positive makes a negative.'), slip(a * (b + c), 'Multiply before you add or take away.')],
    hint: 'Do the multiplying first, and think about the sign.',
    steps: [b < 0 ? 'Negative × negative = positive' : 'Negative × positive = negative', `${a} × ${bracketed(b)} = ${a * b}`, `${a * b} ${signed(c)} = ${a * b + c}`],
  };
}

export const negatives: Skill = {
  id: 'negatives', name: 'Negative numbers', strand: 'Number',
  levels: [
    { year: 5, make: throughZero, idea: 'You can keep counting back when you get to zero. The numbers just get a minus sign in front.' },
    { year: 6, make: upAndDown, idea: 'Numbers keep going below zero. The further down you go, the bigger the number after the minus sign.' },
    { year: 7, make: orderIntegers, idea: 'On a number line, further left always means smaller. That is why -9 is smaller than -2.' },
    { year: 8, make: addNegatives, idea: 'Think of a minus number as money you owe. Owing more leaves you with less, and owing less leaves you with more.' },
    { year: 9, make: timesNegatives, idea: 'A negative times a negative is positive. A negative times a positive is negative.' },
  ],
};

const threeOf = (rng: Rng): [number, number, number] => [int(rng, 3, 15), int(rng, 2, 9), int(rng, 2, 9)];

function timesFirst(rng: Rng): Draft {
  const [a, b, c] = threeOf(rng);
  return {
    kind: 'number',
    prompt: `${a} + ${b} × ${c}`,
    answer: rat(a + b * c),
    mistakes: [slip((a + b) * c, 'You worked left to right. Multiplying comes before adding.'), slip(a * b + c, 'The + and × got swapped.')],
    hint: 'Which part has to be done first?',
    steps: ['Times comes before adding.', `${b} × ${c} = ${b * c}`, `${a} + ${b * c} = ${a + b * c}`],
  };
}

function bracketsFirst(rng: Rng): Draft {
  const [a, b] = threeOf(rng);
  const [x, y] = until<[number, number]>(() => [int(rng, 5, 14), int(rng, 2, 9)], ([p, q]) => p > q);
  const total = b * (x - y) + a;
  return {
    kind: 'number',
    prompt: `${b} × (${x} - ${y}) + ${a}`,
    answer: rat(total),
    signed: true,
    mistakes: [slip(b * x - y + a, 'Work out the brackets before you multiply.'), slip(b * (x - y + a), `Only the brackets are multiplied by ${b}. Add the ${a} at the end.`)],
    hint: 'Brackets first.',
    steps: [`Brackets: ${x} - ${y} = ${x - y}`, `Times: ${b} × ${x - y} = ${b * (x - y)}`, `Add: ${b * (x - y)} + ${a} = ${total}`],
  };
}

function powersFirst(rng: Rng): Draft {
  const [a] = threeOf(rng);
  const [p, q] = [int(rng, 3, 6), int(rng, 2, 5)];
  return {
    kind: 'number',
    prompt: `${a} + ${q} × ${p}²`,
    answer: rat(a + q * p * p),
    mistakes: [slip(a + (q * p) ** 2, `Only the ${p} is squared, not the ${q}.`), slip((a + q) * p * p, 'Multiply before you add.'), slip(a + q * p * 2, `${p}² means ${p} × ${p}, not ${p} × 2.`)],
    hint: 'Powers first, then times, then add.',
    steps: [`${p}² = ${p * p}`, `${q} × ${p * p} = ${q * p * p}`, `${a} + ${q * p * p} = ${a + q * p * p}`],
  };
}

export const operations: Skill = {
  id: 'operations', name: 'Order of operations', strand: 'Number',
  levels: [
    { year: 6, make: timesFirst, idea: 'Times and divide come before add and take away. It doesn’t matter which one is written first.' },
    { year: 7, make: bracketsFirst, idea: 'Always do the brackets first. After that it’s times, then add or take away.' },
    { year: 8, make: powersFirst, idea: 'Do powers first, then times, then add. Take it one step at a time.' },
  ],
};

function square(rng: Rng): Draft {
  const n = int(rng, 4, 12);
  return {
    kind: 'number',
    prompt: `${n}²`,
    answer: rat(n * n),
    mistakes: [slip(n * 2, `${n}² means ${n} × ${n}, not ${n} × 2.`), slip(n * (n + 1), `That is ${n} × ${n + 1}.`)],
    hint: `Picture a square with ${n} rows of ${n}.`,
    steps: [`${n}² means ${n} × ${n}.`, `It is a square with ${n} rows of ${n}.`, `${n} × ${n} = ${n * n}`],
  };
}

function cube(rng: Rng): Draft {
  const n = int(rng, 2, 5);
  return {
    kind: 'number',
    prompt: `${n}³`,
    answer: rat(n ** 3),
    mistakes: [slip(n * 3, `${n}³ means ${n} × ${n} × ${n}, not ${n} × 3.`), ...(n === 2 ? [] : [slip(n * n, `That is ${n}². Multiply by ${n} once more.`)])],
    hint: `Picture a cube that is ${n} long, ${n} wide and ${n} high.`,
    steps: [`${n} × ${n} = ${n * n}`, `${n * n} × ${n} = ${n ** 3}`, `${n}³ = ${n ** 3}`],
  };
}

function squareRoot(rng: Rng): Draft {
  const n = int(rng, 4, 15);
  return {
    kind: 'number',
    prompt: `√${n * n}`,
    answer: rat(n),
    mistakes: [slip(rat(n * n, 2), 'A square root is not half. What number times itself makes it?'), slip(n + 1, `${n + 1} × ${n + 1} = ${(n + 1) ** 2}`)],
    hint: `What number times itself makes ${n * n}?`,
    steps: ['Find a number that multiplies by itself.', `${n} × ${n} = ${n * n}`, `So √${n * n} = ${n}`],
  };
}

function cubeRoot(rng: Rng): Draft {
  if (flip(rng)) {
    const n = pick(rng, [2, 3, 4, 5, 6, 10]);
    return {
      kind: 'number',
      prompt: `What is the cube root of ${n ** 3}?`,
      answer: rat(n),
      mistakes: [slip(rat(n ** 3, 3), 'A cube root is not a third. What number, used three times, makes it?'), slip(n + 1, `${n + 1} × ${n + 1} × ${n + 1} = ${(n + 1) ** 3}`), slip(n * n, `That is what is left when you divide by ${n} once.`)],
      hint: `What number, used three times in a times sum, makes ${n ** 3}?`,
      steps: ['A cube root undoes a cube.', `${n} × ${n} × ${n} = ${n ** 3}`, `So the cube root of ${n ** 3} is ${n}`],
    };
  }
  const [a, b] = [int(rng, 2, 4), int(rng, 3, 9)];
  return {
    kind: 'number',
    prompt: `${a}³ + ${b}²`,
    answer: rat(a ** 3 + b * b),
    mistakes: [slip(a * 3 + b * 2, 'The little numbers mean times itself, not times 3 or times 2.'), slip(a ** 3 + b * 2, `${b}² means ${b} × ${b}.`), slip(a * a + b * b, `${a}³ uses three ${a}s, not two.`)],
    hint: 'Work out each power first, then add.',
    steps: [`${a}³ = ${a ** 3}`, `${b}² = ${b * b}`, `${a ** 3} + ${b * b} = ${a ** 3 + b * b}`],
  };
}

function betweenRoots(rng: Rng): Draft {
  const n = int(rng, 3, 11);
  const inside = until(() => int(rng, n * n + 1, (n + 1) ** 2 - 1), (v) => v % 10 !== 0);
  const pair = (lo: number): string => `${lo} and ${lo + 1}`;
  return {
    kind: 'text',
    prompt: `√${inside} is between which two whole numbers?`,
    answer: pair(n),
    wrong: [
      { label: pair(n - 1), why: `${n} × ${n} = ${n * n}, which is still less than ${inside}.` },
      { label: pair(n + 1), why: `${n + 1} × ${n + 1} = ${(n + 1) ** 2}, which is already more than ${inside}.` },
      { label: pair(Math.floor(inside / 2)), why: 'A square root is not half. What number times itself gets close?' },
    ],
    hint: 'Which square numbers are just below and just above it?',
    steps: [`${n} × ${n} = ${n * n}`, `${n + 1} × ${n + 1} = ${(n + 1) ** 2}`, `${inside} is in between, so √${inside} is between ${pair(n)}`],
  };
}

function anyPower(rng: Rng): Draft {
  const kind = pick(rng, ['big', 'big', 'zero', 'minus', 'minus'] as const);
  if (kind === 'big') {
    const [b, e] = pick(rng, [[2, 4], [2, 5], [2, 6], [2, 7], [3, 4], [4, 3], [10, 3], [10, 4]] as const);
    const value = b ** e;
    return {
      kind: 'number',
      prompt: `${b}${sup(e)}`,
      answer: rat(value),
      mistakes: [slip(b * e, `${b}${sup(e)} means ${e} lots of ${b} timesed together, not ${b} × ${e}.`), slip(value / b, 'That is one times too few.'), slip(value * b, 'That is one times too many.')],
      hint: `Write down ${b}, ${e} times, with × in between.`,
      steps: [`${b}${sup(e)} = ${Array.from({ length: e }, () => b).join(' × ')}`, `${b}${sup(e - 1)} = ${write(value / b)}, then × ${b} once more.`, `${b}${sup(e)} = ${write(value)}`],
    };
  }
  if (kind === 'zero') {
    const b = int(rng, 2, 12);
    return {
      kind: 'number',
      prompt: `${b}⁰`,
      answer: rat(1),
      mistakes: [slip(b, `${b} is ${b}¹. Go down one more power.`), slip(b * 10, 'The little 0 is a power, not a digit.')],
      hint: `Each time the power goes down by one, you divide by ${b}. What is ${b} ÷ ${b}?`,
      steps: [`${b}¹ = ${b}`, `Going down one power means dividing by ${b}.`, `${b} ÷ ${b} = 1`],
    };
  }
  const [b, e] = pick(rng, [[2, 1], [2, 2], [2, 3], [3, 1], [3, 2], [4, 1], [4, 2], [5, 1], [5, 2], [10, 1], [10, 2]] as const);
  return {
    kind: 'number',
    prompt: `Write ${b}${sup(-e)} as a fraction.`,
    answer: rat(1, b ** e),
    format: 'fraction',
    mistakes: [slip(rat(1, b * e), `${b}${sup(e)} means ${b} times itself, not ${b} × ${e}.`), slip(b ** e, 'A negative power makes 1 over the number.'), slip(rat(e, b), `Put ${b}${e > 1 ? sup(e) : ''} on the bottom and 1 on the top.`)].filter(({ value }) => !same(value, rat(1, b ** e))),
    hint: 'A negative power means 1 over that power.',
    steps: [`${b}${sup(-e)} means 1 over ${b}${sup(e)}.`, `${b}${sup(e)} = ${b ** e}`, `So it is 1/${b ** e}`],
  };
}

function exponentRules(rng: Rng): Draft {
  const b = pick(rng, ['2', '3', '5', '7', 'x', 'n']);
  const write_ = (e: number): string => (e === 1 ? b : `${b}${sup(e)}`);
  const kind = pick(rng, ['times', 'divide', 'power'] as const);
  const [m, n] = until(() => [int(rng, 2, 8), int(rng, 2, 5)] as const, ([p, q]) => p !== q && p + q !== p * q && (kind !== 'divide' || p - q > 1));
  const answer = kind === 'times' ? m + n : kind === 'divide' ? m - n : m * n;
  const sum = kind === 'times' ? `${write_(m)} × ${write_(n)}` : kind === 'divide' ? `${write_(m)} ÷ ${write_(n)}` : `(${write_(m)})${sup(n)}`;
  const why = kind === 'times' ? `There are ${m} of them and then ${n} more, so add the powers.` : kind === 'divide' ? `Dividing cancels ${n} of them, so take the powers away.` : `There are ${n} lots of ${write_(m)}, so multiply the powers.`;
  const wrong = [m + n, m * n, Math.abs(m - n) + 1, answer + 1, answer + 2, answer - 1].filter((e) => e > 1);
  return {
    kind: 'text',
    prompt: `Write ${sum} as one power.`,
    answer: write_(answer),
    wrong: wrongOnes(write_(answer), wrong.map((e) => [write_(e), why])),
    hint: kind === 'power' ? `Write ${write_(m)} out ${n} times.` : 'Think about how many are being timesed altogether.',
    steps: [why, `${m} ${{ times: '+', divide: '-', power: '×' }[kind]} ${n} = ${answer}`, `${sum} = ${write_(answer)}`],
  };
}

export const powers: Skill = {
  id: 'powers', name: 'Powers and roots', strand: 'Number',
  levels: [
    { year: 6, make: (rng) => oneDraw(rng, [() => square(rng), () => square(rng), () => cube(rng)]), idea: [[/²/, 'Squaring a number means timesing it by itself. It’s called squaring because you can draw it as a square.'], [/³/, 'Cubing uses a number three times: times itself, then times itself again. Picture a solid cube.']] },
    { year: 7, make: squareRoot, idea: 'A square root undoes a square. Ask yourself what number times itself gets you there.' },
    { year: 8, make: cubeRoot, idea: [[/root/, 'A cube root undoes a cube. Ask yourself which number, used three times, gets you there.'], [/./, 'Do the powers before you add. A little 2 means two of them timesed, and a little 3 means three.']] },
    { year: 9, make: betweenRoots, idea: 'Not every square root is a whole number. Find the square numbers on each side, and your root is in between.' },
    { year: 9, make: anyPower, idea: [[/⁰/, 'Going down one power divides by the number. Go down far enough and every number to the power 0 is 1.'], [/⁻/, 'A negative power turns the number upside down. It means 1 over the same power without the minus.'], [/./, 'The little number tells you how many to times together. So 2⁴ is 2 × 2 × 2 × 2.']] },
    { year: 10, make: exponentRules, idea: [[/×/, 'When you times powers of the same number, add the little numbers. You are just joining two lists.'], [/÷/, 'When you divide powers of the same number, take the little numbers away. Some of them cancel out.'], [/./, 'A power of a power means the whole list again and again. Times the little numbers.']] },
  ],
};

const PLACES: Record<number, string> = { 10: 'tens', 100: 'hundreds', 1000: 'thousands', 10000: 'ten thousands', 100000: 'hundred thousands', 1000000: 'millions' };

const bigNumber = (least: number, most: number, steps: readonly number[]) => (rng: Rng): Draft => {
  const kind = pick(rng, ['round', 'worth', 'jump'] as const);
  const by = pick(rng, steps);
  const digitAt = (v: number, p: number): number => Math.floor(v / p) % 10;
  if (kind === 'round') {
    const n = until(() => int(rng, least, most), (v) => v % 10 !== 0 && Math.abs((v % by) / by - 0.5) > 0.08 && v % by > by * 0.04 && v % by < by * 0.96 && v > by);
    const down = n - (n % by);
    const goesUp = n % by >= by / 2;
    const answer = goesUp ? down + by : down;
    return {
      kind: 'number',
      prompt: `Round ${write(n)} to the nearest ${write(by)}.`,
      answer: rat(answer),
      mistakes: [slip(goesUp ? down : down + by, `Look at the next digit along: ${digitAt(n, by / 10)}. 5 or more rounds up.`), slip(Math.round(n / (by / 10)) * (by / 10), `That is the nearest ${write(by / 10)}.`), slip(answer + (goesUp ? by : -by), 'That is one step too far.')].filter(({ value }) => value.n > 0),
      hint: `Find the ${PLACES[by]} digit, then look at the digit after it.`,
      steps: [`It is between ${write(down)} and ${write(down + by)}.`, `The next digit is ${digitAt(n, by / 10)}, so it ${goesUp ? 'rounds up' : 'rounds down'}.`, `The answer is ${write(answer)}`],
    };
  }
  if (kind === 'worth') {
    const n = until(() => int(rng, least, most), (v) => new Set(`${v}`).size === `${v}`.length && digitAt(v, by) > 1);
    const d = digitAt(n, by);
    return {
      kind: 'number',
      prompt: `In ${write(n)}, what is the ${d} worth?`,
      answer: rat(d * by),
      mistakes: [slip(d * by * 10, `That is one place too big. Count the digits after the ${d}.`), slip((d * by) / 10, `That is one place too small. Count the digits after the ${d}.`), slip(d, 'It matters where the digit sits.')],
      hint: `How many digits come after the ${d}?`,
      steps: [`The ${d} is in the ${PLACES[by]} place.`, `There ${Math.log10(by) === 1 ? 'is 1 digit' : `are ${Math.round(Math.log10(by))} digits`} after it.`, `So it is worth ${write(d * by)}`],
    };
  }
  const more = flip(rng);
  const n = until(() => int(rng, least, most), (v) => (more ? v + by <= most : v - by >= least) && (by * 10 > least || (more ? digitAt(v, by) >= 8 : digitAt(v, by) <= 1)));
  const answer = more ? n + by : n - by;
  return {
    kind: 'number',
    prompt: `What is ${write(by)} ${more ? 'more' : 'less'} than ${write(n)}?`,
    answer: rat(answer),
    mistakes: [slip(more ? n - by : n + by, `That is ${write(by)} ${more ? 'less' : 'more'}.`), slip(more ? n + by / 10 : n - by / 10, `Change the ${PLACES[by]}, not the place next to it.`), slip(more ? n + by * 10 : n - by * 10, `Change the ${PLACES[by]}, not the place next to it.`)].filter(({ value }) => value.n > 0),
    hint: `Find the ${PLACES[by]} digit. That is the one to change.`,
    steps: [`The ${PLACES[by]} digit is ${digitAt(n, by)}.`, `${more ? 'Add' : 'Take away'} one, and carry on to the next place if you need to.`, `That gives ${write(answer)}`],
  };
};

const BIG: Skill['levels'][number]['idea'] = [
  [/Round/, 'Find the place you are rounding to, then look at the digit just after it. 5 or more goes up.'],
  [/worth/, 'Every place is worth ten times the place on its right. Count the digits that come after it.'],
  [/more|less/, 'Only one place needs to change. If it goes past 9 or below 0, the next place changes too.'],
];

export const big: Skill = {
  id: 'big', name: 'Big numbers', strand: 'Number',
  levels: [
    { year: 4, make: bigNumber(1200, 9899, [100, 1000]), idea: BIG },
    { year: 5, make: bigNumber(12_000, 989_999, [1000, 10_000]), idea: BIG },
    { year: 6, make: bigNumber(1_200_000, 9_899_999, [10_000, 100_000, 1_000_000]), idea: BIG },
  ],
};

const factorsOf = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1).filter((f) => n % f === 0);

function whichFactor(rng: Rng): Draft {
  const n = pick(rng, [12, 16, 18, 20, 24, 28, 30, 32, 36, 40, 42, 45, 48, 54, 56, 60]);
  if (flip(rng)) {
    const a = pick(rng, factorsOf(n).filter((f) => f > 1 && f <= 12 && n / f <= 12 && f * f !== n));
    const b = n / a;
    return {
      kind: 'number',
      prompt: `${a} and which other number make a factor pair of ${n}?`,
      answer: rat(b),
      mistakes: [slip(n - a, 'A factor pair is timesed together, not added.'), slip(b + 1, `${a} × ${b + 1} = ${a * (b + 1)}, not ${n}.`), slip(b - 1, `${a} × ${b - 1} = ${a * (b - 1)}, not ${n}.`)],
      hint: `What times ${a} makes ${n}?`,
      steps: ['A factor pair is two numbers that times to make it.', `${a} × ${b} = ${n}`, `The other number is ${b}`],
    };
  }
  const yes = pick(rng, factorsOf(n).filter((f) => f > 2 && f < n));
  const no = shuffled(rng, Array.from({ length: 14 }, (_, i) => i + 3).filter((f) => n % f !== 0 && f < n));
  return {
    kind: 'text',
    prompt: `Which of these is a factor of ${n}?`,
    answer: `${yes}`,
    wrong: wrongOnes(`${yes}`, no.map((f) => [`${f}`, `${n} ÷ ${f} leaves ${n % f} left over.`])),
    hint: `Which one divides into ${n} with nothing left over?`,
    steps: ['A factor divides in with nothing left over.', `${n} ÷ ${yes} = ${n / yes}`, `So ${yes} is a factor of ${n}`],
  };
}

const TRICKS: Record<number, string> = { 2: 'the last digit is even', 3: 'the digits add up to a number in the 3 times table', 5: 'the last digit is 0 or 5', 9: 'the digits add up to a number in the 9 times table' };

function primes(rng: Rng): Draft {
  if (flip(rng)) {
    const yes = pick(rng, [11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97]);
    const split = (n: number): string => `${n} = ${factorsOf(n)[1]} × ${n / factorsOf(n)[1]!}`;
    const no = shuffled(rng, [9, 15, 21, 25, 27, 33, 35, 39, 45, 49, 51, 55, 57, 63, 65, 69, 77, 81, 87, 91, 93]);
    return {
      kind: 'text',
      prompt: 'Which of these is a prime number?',
      answer: `${yes}`,
      wrong: wrongOnes(`${yes}`, no.map((n) => [`${n}`, `${split(n)}, so it is not prime.`])),
      hint: 'Try dividing each one by 3, 5 and 7.',
      steps: ['A prime number has only two factors: 1 and itself.', 'Rule out any that divide by 2, 3, 5 or 7.', `Only 1 and ${yes} go into ${yes}`],
    };
  }
  const by = pick(rng, [3, 9, 5, 2]);
  const yes = until(() => int(rng, 12, 66) * by, (n) => n > 100);
  const no = Array.from({ length: 12 }, () => until(() => yes + int(rng, -60, 60), (n) => n > 100 && n % by !== 0));
  const sum = [...`${yes}`].map(Number);
  return {
    kind: 'text',
    prompt: `Which of these divides by ${by} with nothing left over?`,
    answer: `${yes}`,
    wrong: wrongOnes(`${yes}`, no.map((n) => [`${n}`, `${n} ÷ ${by} leaves ${n % by} left over.`])),
    hint: `A number divides by ${by} when ${TRICKS[by]}.`,
    steps: [`Look for one where ${TRICKS[by]}.`, by === 3 || by === 9 ? `${sum.join(' + ')} = ${sum.reduce((a, b) => a + b)}` : `The last digit is ${sum.at(-1)}.`, `So ${yes} divides by ${by}`],
  };
}

function shared(rng: Rng): Draft {
  if (flip(rng)) {
    const [f, p, q] = until(() => [int(rng, 2, 9), int(rng, 2, 7), int(rng, 2, 7)] as const, ([x, y, z]) => y !== z && hcf(y, z) === 1 && x * Math.max(y, z) <= 60);
    const [a, b] = [f * p, f * q];
    return {
      kind: 'number',
      prompt: `What is the highest common factor of ${a} and ${b}?`,
      answer: rat(f),
      mistakes: [slip((a * b) / f, 'That is a multiple of them both. A factor goes into them.'), slip(pick(rng, factorsOf(f)), 'That goes into both, but there is a higher one.'), slip(Math.min(a, b), `${Math.min(a, b)} does not go into ${Math.max(a, b)}.`)].filter(({ value }) => !same(value, rat(f))),
      hint: `What is the biggest number that goes into both ${a} and ${b}?`,
      steps: [`Factors of ${a}: ${factorsOf(a).join(', ')}`, `Factors of ${b}: ${factorsOf(b).join(', ')}`, `The biggest one in both lists is ${f}`],
    };
  }
  const [a, b] = until(() => [int(rng, 3, 12), int(rng, 4, 12)] as const, ([x, y]) => x < y && y % x !== 0 && (x * y) / hcf(x, y) <= 60);
  const l = (a * b) / hcf(a, b);
  const upTo = (n: number): string => Array.from({ length: l / n }, (_, i) => n * (i + 1)).slice(-6).join(', ');
  return {
    kind: 'number',
    prompt: `What is the least common multiple of ${a} and ${b}?`,
    answer: rat(l),
    mistakes: [slip(hcf(a, b), 'That is a factor. A multiple is in their times tables.'), slip(l * 2, 'That is in both times tables, but there is a smaller one.'), slip(a + b, 'Look in the times tables. Do not add them.')],
    hint: `What is the first number in both the ${a} and ${b} times tables?`,
    steps: [`The ${a} times table goes to ... ${upTo(a)}`, `The ${b} times table goes to ... ${upTo(b)}`, `The first number in both is ${l}`],
  };
}

function primeFactors(rng: Rng): Draft {
  const product = (a: number, p: number, b: number, q: number): string => `${a}${p > 1 ? sup(p) : ''} × ${b}${q > 1 ? sup(q) : ''}`;
  const [a, p, b, q] = pick(rng, [[2, 2, 3, 1], [2, 3, 3, 1], [2, 2, 5, 1], [2, 1, 3, 2], [2, 2, 3, 2], [2, 3, 5, 1], [2, 1, 5, 2], [3, 2, 5, 1], [2, 3, 3, 2], [2, 4, 3, 1], [2, 2, 7, 1], [2, 2, 5, 2], [2, 1, 3, 3], [3, 1, 5, 2]] as const);
  const n = a ** p * b ** q;
  const worth = (x: number, y: number): string => `That makes ${a ** x * b ** y}, not ${n}.`;
  const tries: [number, number][] = [[q, p], [p + 1, q], [p, q + 1], [p > 1 ? p - 1 : p + 2, q]];
  return {
    kind: 'text',
    prompt: `Write ${n} as a product of prime factors.`,
    answer: product(a, p, b, q),
    wrong: wrongOnes(product(a, p, b, q), tries.map(([x, y]) => [product(a, x, b, y), worth(x, y)])),
    hint: `Keep dividing by ${a}. When you can’t any more, divide by ${b}.`,
    steps: [`${n} = ${[...Array<number>(p).fill(a), ...Array<number>(q).fill(b)].join(' × ')}`, `That is ${p} lot${plural(p)} of ${a} and ${q} lot${plural(q)} of ${b}.`, `${n} = ${product(a, p, b, q)}`],
  };
}

export const factors: Skill = {
  id: 'factors', name: 'Factors, multiples and primes', strand: 'Number',
  levels: [
    { year: 5, make: whichFactor, idea: [[/pair/, 'Factors come in pairs that times together. Find one and you have found its partner too.'], [/./, 'A factor goes into a number exactly, with nothing left over. Test each one by dividing.']] },
    { year: 7, make: primes, idea: [[/prime/, 'A prime number can’t be split into equal groups. Only 1 and the number itself go into it.'], [/./, 'You can tell what a number divides by from its digits. For 3 and 9, add the digits up.']] },
    { year: 7, make: shared, idea: [[/factor/, 'List the numbers that go into each one. Then find the biggest number on both lists.'], [/multiple/, 'Say both times tables. The first number that turns up in both is the one you want.']] },
    { year: 8, make: primeFactors, idea: 'Every number is built from primes. Keep dividing by the smallest prime you can until you get to 1.' },
  ],
};

const DIGITS: Record<number, string> = { 10: 'one place', 100: 'two places', 1000: 'three places' };

function timesTens(rng: Rng): Draft {
  const by = pick(rng, [10, 100]);
  const a = flip(rng) ? rat(int(rng, 12, 98)) : rat(until(() => int(rng, 12, 98), (n) => n % 10 !== 0), 10);
  const answer = mul(a, rat(by));
  const mistakes = [slip(mul(a, rat(1000 / by)), `That is × ${1000 / by}. Count the zeros in ${by}.`), slip(div(a, rat(by)), 'Multiplying makes it bigger, so the digits move the other way.')];
  if (a.d > 1) mistakes.push(slip(a.n, `That only moves the digits one place.`));
  return {
    kind: 'number',
    prompt: `${decimal(a)} × ${by}`,
    answer,
    mistakes: mistakes.filter(({ value }) => !same(value, answer)),
    hint: `How many zeros are in ${by}? Each one moves the digits along one place.`,
    steps: [`${by} has ${by === 10 ? 'one zero' : 'two zeros'}.`, `Every digit moves ${DIGITS[by]} to the left.`, `${decimal(a)} × ${by} = ${write(answer)}`],
  };
}

function byThousands(rng: Rng): Draft {
  const by = pick(rng, [10, 100, 1000]);
  const up = flip(rng);
  const a = until(() => rat(int(rng, 12, 985), up ? pick(rng, [10, 100]) : pick(rng, [1, 10])), (v) => v.d >= (up ? 10 : 1) && v.n % 10 !== 0 && 1000 % (up ? 1 : v.d * by) === 0);
  const answer = up ? mul(a, rat(by)) : div(a, rat(by));
  const other = by === 1000 ? 100 : by * 10;
  return {
    kind: 'number',
    prompt: `${decimal(a)} ${up ? '×' : '÷'} ${by}`,
    answer,
    mistakes: [slip(up ? mul(a, rat(other)) : div(a, rat(other)), `Count the zeros in ${by} again.`), slip(up ? div(a, rat(by)) : mul(a, rat(by)), up ? 'Multiplying makes it bigger.' : 'Dividing makes it smaller.')],
    hint: `How many zeros are in ${by}? Will the answer be bigger or smaller?`,
    steps: [`${by} moves the digits ${DIGITS[by]}.`, up ? 'Multiplying makes it bigger, so they move left.' : 'Dividing makes it smaller, so they move right.', `${decimal(a)} ${up ? '×' : '÷'} ${by} = ${write(answer)}`],
  };
}

function expanded(rng: Rng): Draft {
  if (rng() < 0.35) {
    const e = int(rng, 2, 6);
    return {
      kind: 'number',
      prompt: `10${sup(e)}`,
      answer: rat(10 ** e),
      mistakes: [slip(10 * e, `10${sup(e)} means 10 timesed by itself, not 10 × ${e}.`), slip(10 ** (e + 1), 'That is one zero too many.'), slip(10 ** (e - 1), 'That is one zero too few.')],
      hint: 'The little number tells you how many zeros to write after the 1.',
      steps: [`10${sup(e)} = ${Array.from({ length: e }, () => 10).join(' × ')}`, `Write a 1 with ${e} zeros.`, `10${sup(e)} = ${write(10 ** e)}`],
    };
  }
  const top = int(rng, 3, 4);
  const low = int(rng, 1, top - 1);
  const [a, b] = until(() => [int(rng, 2, 9), int(rng, 2, 9)] as const, ([x, y]) => x !== y);
  const answer = a * 10 ** top + b * 10 ** low;
  return {
    kind: 'number',
    prompt: `${a} × 10${sup(top)} + ${b} × 10${low > 1 ? sup(low) : ''}`,
    answer: rat(answer),
    mistakes: [slip((a + b) * 10 ** top, 'The two parts are different sizes, so work them out one at a time.'), slip(a * 10 ** top + b, `The ${b} is worth ${b * 10 ** low}.`), slip(a * 10 ** (top - 1) + b * 10 ** low, `10${sup(top)} has ${top} zeros.`)],
    hint: 'Turn each power of 10 into a number first.',
    steps: [`${a} × 10${sup(top)} = ${write(a * 10 ** top)}`, `${b} × 10${low > 1 ? sup(low) : ''} = ${write(b * 10 ** low)}`, `Together they make ${write(answer)}`],
  };
}

function smallTens(rng: Rng): Draft {
  const e = int(rng, 1, 3);
  const a = pick(rng, [1, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const answer = rat(a, 10 ** e);
  const place = ['tenths', 'hundredths', 'thousandths'][e - 1]!;
  return {
    kind: 'number',
    prompt: a === 1 ? `Write 10${sup(-e)} as a decimal.` : `Write ${a} × 10${sup(-e)} as a decimal.`,
    answer,
    mistakes: [slip(a * 10 ** e, 'A negative power of 10 is smaller than 1.'), slip(rat(a, 10 ** (e === 3 ? 2 : e + 1)), `10${sup(-e)} is one ${place.slice(0, -1)}.`), slip(rat(a, 10 ** Math.max(1, e - 1)), `10${sup(-e)} is one ${place.slice(0, -1)}.`), slip(-(a * 10 * e), 'The minus is on the power, so the answer is small but not below zero.')].filter(({ value }) => !same(value, answer)),
    hint: `10${sup(-e)} means 1 over 10${e > 1 ? sup(e) : ''}.`,
    steps: [`10${sup(-e)} means 1 ÷ ${10 ** e}.`, `That is one ${place.slice(0, -1)}.`, `So it is ${decimal(answer)}`],
  };
}

function scientific(rng: Rng): Draft {
  const large = rng() < 0.7;
  const digits = large ? until(() => int(rng, 12, 98), (n) => n % 10 !== 0) : pick(rng, [2, 3, 4, 5, 6, 7, 8, 9]) * 10;
  const e = large ? int(rng, 3, 6) : -int(rng, 1, 3);
  const front = rat(digits, 10);
  const value = e > 0 ? mul(front, rat(10 ** e)) : div(front, rat(10 ** -e));
  const form = (f: Rat, power: number): string => `${decimal(f)} × 10${power === 1 ? '' : sup(power)}`;
  if (large && flip(rng)) {
    return {
      kind: 'number',
      prompt: `Write ${form(front, e)} as an ordinary number.`,
      answer: value,
      mistakes: [slip(digits * 10 ** e, `Move the point ${e} places. One of them uses up the ${digits % 10}.`), slip(mul(front, rat(10 ** (e - 1))), `Move the point ${e} places, not ${e - 1}.`)],
      hint: `Move the decimal point ${e} places to the right.`,
      steps: [`10${sup(e)} = ${write(10 ** e)}`, `The point moves ${e} places to the right.`, `${form(front, e)} = ${write(value)}`],
    };
  }
  const answer = form(front, e);
  return {
    kind: 'text',
    prompt: `Write ${write(value)} in scientific notation.`,
    answer,
    wrong: wrongOnes(answer, [
      [form(front, e + (e > 0 ? 1 : -1)), 'Count how many places the point moves again.'],
      [large ? `${digits} × 10${sup(e - 1)}` : `${decimal(front)} × 10${-e === 1 ? '' : sup(-e)}`, large ? 'The first number has to be between 1 and 10.' : 'This number is less than 1, so the power is negative.'],
      [form(front, e === 1 ? 2 : e - (e > 0 ? 1 : -1)), 'Count how many places the point moves again.'],
      [form(front, e - 2), 'Count how many places the point moves again.'],
    ]),
    hint: 'The first number has to be at least 1 and less than 10.',
    steps: [`The first number is ${decimal(front)}.`, `The point moves ${Math.abs(e)} place${plural(Math.abs(e))}${large ? '' : ', and the number is less than 1, so the power is negative'}.`, `${write(value)} = ${answer}`],
  };
}

function scientificSums(rng: Rng): Draft {
  const over = flip(rng);
  const [a, b] = until(() => [int(rng, 2, 9), int(rng, 2, 4)] as const, ([x, y]) => (over ? x % y === 0 && x > y : x * y < 10) && x !== y);
  const [m, n] = until(() => [int(rng, 4, 9), int(rng, 2, 5)] as const, ([p, q]) => p - q > 1 && p + q !== p * q);
  const front = over ? a / b : a * b;
  const e = over ? m - n : m + n;
  const form = (f: number, power: number): string => `${f} × 10${sup(power)}`;
  return {
    kind: 'text',
    prompt: `Work out (${form(a, m)}) ${over ? '÷' : '×'} (${form(b, n)})`,
    answer: form(front, e),
    wrong: wrongOnes(form(front, e), [
      [form(front, over ? m + n : m * n), over ? 'Dividing means taking the powers away.' : 'Multiplying means adding the powers, not timesing them.'],
      [form(over ? a - b : a + b, e), over ? `Divide the ${a} by the ${b}.` : `Multiply the ${a} and the ${b}.`],
      [form(front, e + 1), `Check the powers: ${m} ${over ? '-' : '+'} ${n}.`],
      [form(front, e + 2), `Check the powers: ${m} ${over ? '-' : '+'} ${n}.`],
    ]),
    hint: `Do the plain numbers first, then the powers of 10.`,
    steps: [`${a} ${over ? '÷' : '×'} ${b} = ${front}`, `10${sup(m)} ${over ? '÷' : '×'} 10${sup(n)} = 10${sup(e)}`, `Together that is ${form(front, e)}`],
  };
}

export const tens: Skill = {
  id: 'tens', name: 'Powers of 10', strand: 'Number',
  levels: [
    { year: 5, make: timesTens, idea: 'Timesing by 10 moves every digit one place to the left. Timesing by 100 moves them two places.' },
    { year: 6, make: byThousands, idea: 'Each zero moves the digits one place. Timesing makes the number bigger, and dividing makes it smaller.' },
    { year: 7, make: expanded, idea: [[/\+/, 'Work out each part on its own. Then put them together like building a big number from its places.'], [/./, 'A power of 10 is quick to write. The little number tells you how many zeros go after the 1.']] },
    { year: 8, make: smallTens, idea: 'Positive powers of 10 are big, and negative ones are small. 10⁻¹ is a tenth and 10⁻² is a hundredth.' },
    { year: 9, make: scientific, idea: [[/ordinary/, 'The power tells you how many places the point moves. A positive power makes the number bigger.'], [/./, 'Put the point after the first digit. Then count how many places it moved, and that is your power.']] },
    { year: 10, make: scientificSums, idea: 'Do the front numbers and the powers separately. Timesing adds the powers, and dividing takes them away.' },
  ],
};
