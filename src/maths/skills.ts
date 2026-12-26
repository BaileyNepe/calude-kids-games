import { AREA, FIRST_SKILLS, HALVES, MEASURE_SKILLS, SHAPES } from './early';
import { add, compare, decimal, div, fraction, hcf, mul, num, rat, same, sub } from './rational';
import { carries, flip, int, noCarry, pick, shuffled, slip, smallFromBig, until, type Rng } from './tools';
import type { Story } from './story';
import type { Draft, Level, Skill } from './types';

const neg = (n: number): string => (n < 0 ? `(${n})` : `${n}`);
const signed = (n: number): string => (n < 0 ? `- ${-n}` : `+ ${n}`);
const term = (k: number, x = 'x'): string => (k === 1 ? x : k === -1 ? `-${x}` : `${k}${x}`);

function addSub(level: Level, rng: Rng): Draft {
  const plus = flip(rng);
  const places = level === 1 ? 0 : level === 2 ? 1 : 2;
  const s = 10 ** places;
  const [a, b] = until<[number, number]>(
    () => {
      const x = int(rng, level === 1 ? 120 : 14 * s, level === 1 ? 899 : 90 * s);
      let y = int(rng, level === 1 ? 105 : 3 * s, level === 1 ? 899 : 60 * s);
      if (level === 3) y = Math.round(y / 10) * 10;
      return [Math.max(x, y), Math.min(x, y)];
    },
    ([x, y]) => (plus ? noCarry(x, y) !== x + y : smallFromBig(x, y) !== x - y) && x - y > s && (level < 2 || x % 10 !== 0) && (level !== 3 || (y / 10) % 10 !== 0) && (level > 1 || carries(x, y, plus) === 1),
  );
  const A = rat(a, s);
  const B = rat(b, s);
  const answer = plus ? add(A, B) : sub(A, B);
  const mistakes = plus
    ? [slip(rat(noCarry(a, b), s), 'One of the columns made ten or more. Carry the ten into the next column.')]
    : [slip(rat(smallFromBig(a, b), s), 'In one column the bottom digit is bigger. Borrow from the next column instead of swapping the digits.')];
  if (level === 3) {
    const lazy = rat(plus ? a + b / 10 : a - b / 10, s);
    mistakes.push(slip(lazy, 'Line up the decimal points, not the last digits.'));
  } else {
    mistakes.push(slip(add(answer, rat(plus ? -10 : 10, s)), plus ? 'Check the carry: one ten went missing.' : 'You borrowed a ten but did not take it off the next column.'));
  }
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
        ? [
            `${decimal(B)} is close to ${round.n}.`,
            `${decimal(A)} ${plus ? '+' : '-'} ${round.n} = ${decimal(middle)}`,
            `Now fix the ${decimal(rat(Math.abs(gap.n), gap.d))}: the answer is ${decimal(answer)}`,
          ]
        : [
            `Split ${decimal(B)} into ${Math.floor(num(B) / 100) * 100 || Math.floor(num(B) / 10) * 10} and the rest.`,
            `${plus ? 'Add' : 'Take away'} the big part first, then the rest.`,
            `${decimal(A)} ${plus ? '+' : '-'} ${decimal(B)} = ${decimal(answer)}`,
          ],
  };
}

function times(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const a = int(rng, 3, 12);
    const b = int(rng, 6, 12);
    return {
      kind: 'number',
      prompt: `${a} × ${b}`,
      answer: rat(a * b),
      mistakes: [slip(a * (b - 1), `That is ${b - 1} lots of ${a}. You need ${b} lots.`), slip(a * (b + 1), `That is ${b + 1} lots of ${a}. You need ${b} lots.`), slip(a + b, 'That is adding. This one is times.')],
      hint: b === 10 ? `Start from ${a} × 5 = ${a * 5}, then double it.` : `Start from ${a} × 5 = ${a * 5}, or ${a} × 10 = ${a * 10}.`,
      steps: [`${a} × 5 = ${a * 5}`, `${a} × ${b - 5} = ${a * (b - 5)}`, `${a * 5} + ${a * (b - 5)} = ${a * b}`],
    };
  }
  if (level === 2) {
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
  if (flip(rng)) {
    const a = until(() => int(rng, 13, 35), (n) => n % 10 > 1);
    const b = pick(rng, [11, 12, 15, 21]);
    const [tens, ones] = [b - (b % 10), b % 10];
    return {
      kind: 'number',
      prompt: `${a} × ${b}`,
      answer: rat(a * b),
      mistakes: [slip((a - (a % 10)) * tens + (a % 10) * ones, 'Only two of the four boxes were added. Every part of one number times every part of the other.'), slip(a * ones + (a * tens) / 10, `The ${tens / 10} in ${b} is worth ${tens}, not ${tens / 10}.`), slip(a * tens, `Do not forget the other ${ones} lot${ones > 1 ? 's' : ''} of ${a}.`)],
      hint: `Split ${b} into ${tens} and ${ones}.`,
      steps: [`${a} × ${tens} = ${a * tens}`, `${a} × ${ones} = ${a * ones}`, `${a * tens} + ${a * ones} = ${a * b}`],
    };
  }
  const a = int(rng, 2, 9);
  const b = int(rng, 2, 9);
  const A = rat(a, 10);
  const B = rat(b, 10);
  return {
    kind: 'number',
    prompt: `${decimal(A)} × ${decimal(B)}`,
    answer: rat(a * b, 100),
    mistakes: [slip(rat(a * b, 10), 'A tenth of a tenth is a hundredth, so the answer is smaller than both numbers.'), slip(rat(a * b, 1000), 'Count the places again: two tenths multiplied give hundredths.')],
    hint: 'Will the answer be bigger or smaller than what you started with?',
    steps: [`${a} × ${b} = ${a * b}`, 'Tenths × tenths = hundredths.', `${a * b} hundredths = ${decimal(rat(a * b, 100))}`],
  };
}

function divide(level: Level, rng: Rng, story: Story): Draft {
  if (level === 1) {
    const d = int(rng, 3, 12);
    const q = until(() => int(rng, 3, 12), (n) => n !== d);
    return {
      kind: 'number',
      prompt: `${d * q} ÷ ${d}`,
      answer: rat(q),
      mistakes: [slip(q + 1, `${d} × ${q + 1} = ${d * (q + 1)}, which is too many.`), slip(q - 1, `${d} × ${q - 1} = ${d * (q - 1)}, which is not enough.`), slip(d * q - d, 'That is taking away. This one is sharing.')],
      hint: `What times ${d} makes ${d * q}?`,
      steps: [`Ask: ${d} × ? = ${d * q}`, `${d} × ${q} = ${d * q}`, `So ${d * q} ÷ ${d} = ${q}`],
    };
  }
  if (level === 2) {
    const seats = int(rng, 4, 9);
    const q = int(rng, 5, 14);
    const r = int(rng, 1, seats - 1);
    const people = seats * q + r;
    const up = flip(rng);
    const { trip, pack } = story;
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

function decimals(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const digits = shuffled(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4);
    const value = rat(digits[0]! * 1000 + digits[1]! * 100 + digits[2]! * 10 + digits[3]!, 100);
    const at = int(rng, 0, 3);
    const d = digits[at]!;
    const answer = rat(d * 10 ** (3 - at), 100);
    return {
      kind: 'number',
      prompt: `In ${decimal(value)}, what is the ${d} worth?`,
      answer,
      mistakes: [0, 1, 2, 3].filter((p) => p !== at).map((p) => slip(rat(d * 10 ** (3 - p), 100), `That would put the ${d} in the ${['tens', 'ones', 'tenths', 'hundredths'][p]} column.`)),
      hint: 'Columns go tens, ones, then after the point tenths, hundredths.',
      steps: ['The columns are tens, ones, tenths, hundredths.', `The ${d} is in the ${['tens', 'ones', 'tenths', 'hundredths'][at]} column.`, `So it is worth ${decimal(answer)}`],
    };
  }
  if (level === 2) {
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

const EASY: [number, number][] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [7, 10]];

function equivalent(level: Level, rng: Rng): Draft {
  const [n, d] = pick(rng, EASY);
  if (level === 1) {
    const k = int(rng, 2, 6);
    return {
      kind: 'number',
      prompt: `${n}/${d} = ?/${d * k}`,
      answer: rat(n * k),
      mistakes: [slip(n + d * k - d, 'You added the same amount to top and bottom. Multiply instead.'), slip(n, 'The pieces are smaller now, so you need more of them.'), slip(k, `That is what you multiply by. Now use it on the ${n}.`)],
      hint: `What do you multiply ${d} by to get ${d * k}?`,
      steps: [`${d} × ${k} = ${d * k}`, 'Do the same to the top.', `${n} × ${k} = ${n * k}`],
      picture: { type: 'bar', parts: d * k, shaded: n * k, label: `${n}/${d}` },
    };
  }
  if (level === 2) {
    const values = until(() => shuffled(rng, EASY).slice(0, 4), (list) => new Set(list.map(([, y]) => y)).size >= 3);
    return {
      kind: 'order',
      prompt: 'Put these fractions in order, smallest first.',
      items: values.map(([a, b]) => ({ label: `${a}/${b}`, value: rat(a, b) })),
      hint: 'Compare each one with a half first.',
      steps: ['Sort them into less than a half and more than a half.', 'Use a common denominator for the close ones.', [...values].sort((p, q) => p[0] / p[1] - q[0] / q[1]).map(([a, b]) => `${a}/${b}`).join(', ')],
    };
  }
  const w = int(rng, 2, 6);
  const top = w * d + n;
  return {
    kind: 'number',
    prompt: `Write ${w} ${n}/${d} as a single fraction.`,
    answer: rat(top, d),
    format: 'fraction',
    mistakes: [slip(rat(w + n, d), `Each whole is ${d}/${d}, so ${w} wholes make ${w * d} pieces, not ${w}.`), slip(rat(w * n, d), `Multiply the ${w} by ${d}, then add the ${n}.`), slip(rat(w * d, d + 0) , `Do not forget the extra ${n}/${d}.`)],
    hint: `How many pieces of size 1/${d} are in ${w} wholes?`,
    steps: [`${w} wholes = ${w * d}/${d}`, `Add the extra ${n}/${d}.`, `${w * d} + ${n} = ${top}, so ${top}/${d}`],
  };
}

function fractionSums(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const d = pick(rng, [5, 7, 8, 9, 11, 12]);
    const a = int(rng, 1, d - 3);
    const b = int(rng, 1, d - 1 - a);
    return {
      kind: 'number',
      prompt: `${a}/${d} + ${b}/${d}`,
      answer: rat(a + b, d),
      format: 'fraction',
      mistakes: [slip(rat(a + b, 2 * d), 'Only add the tops. The size of the pieces stays the same.'), slip(rat(a * b, d), 'Add the tops, do not multiply them.')],
      hint: 'The pieces are the same size, so just count them.',
      steps: [`Both are made of pieces of size 1/${d}.`, `Count the pieces: ${a} + ${b} = ${a + b}`, `${a + b}/${d}${hcf(a + b, d) > 1 ? ` = ${fraction(rat(a + b, d))}` : ''}`],
      picture: { type: 'bar', parts: d, shaded: a + b },
    };
  }
  if (level === 2) {
    const [[a, b], [c, d]] = until(() => [pick(rng, EASY), pick(rng, EASY)] as const, ([p, q]) => p[1] !== q[1] && (p[1] * q[1]) / hcf(p[1], q[1]) <= 24);
    const l = (b * d) / hcf(b, d);
    const plus = flip(rng) || a * d <= c * b;
    const answer = plus ? add(rat(a, b), rat(c, d)) : sub(rat(a, b), rat(c, d));
    const x = (a * l) / b;
    const y = (c * l) / d;
    const mistakes = [slip(plus ? rat(a + c, b + d) : rat(Math.abs(a - c), Math.max(1, Math.abs(b - d))), 'The pieces are different sizes. Make the bottoms match first.')];
    if (plus) mistakes.push(slip(rat(a + c, l), `You changed the bottoms to ${l}, but the tops need to change too.`));
    return {
      kind: 'number',
      prompt: `${a}/${b} ${plus ? '+' : '-'} ${c}/${d}`,
      answer,
      format: 'fraction',
      mistakes,
      hint: `Find a number that both ${b} and ${d} go into.`,
      steps: [`Both go into ${l}.`, `${a}/${b} = ${x}/${l} and ${c}/${d} = ${y}/${l}`, `${x}/${l} ${plus ? '+' : '-'} ${y}/${l} = ${plus ? x + y : x - y}/${l}${same(answer, rat(1)) || answer.d !== l ? ` = ${fraction(answer)}` : ''}`],
    };
  }
  const [a, b] = pick(rng, EASY);
  const [c, d] = until(() => pick(rng, EASY), ([x, y]) => x !== a || y !== b);
  const multiply = flip(rng);
  const right = multiply ? rat(a * c, b * d) : rat(a * d, b * c);
  return {
    kind: 'number',
    prompt: `${a}/${b} ${multiply ? '×' : '÷'} ${c}/${d}`,
    answer: right,
    format: 'fraction',
    mistakes: [slip(multiply ? rat(a * d, b * c) : rat(a * c, b * d), multiply ? 'You flipped a fraction. That is only for dividing.' : 'To divide, flip the second fraction and then multiply.'), slip(multiply ? rat(a * d + c * b, b * d) : rat(b * c, a * d), multiply ? 'That is adding. For times, multiply the tops and multiply the bottoms.' : 'You flipped the first fraction. Flip the second one.')],
    hint: multiply ? 'Multiply the tops, then multiply the bottoms.' : 'Dividing by a fraction is the same as multiplying by its flip.',
    steps: multiply
      ? [`Tops: ${a} × ${c} = ${a * c}`, `Bottoms: ${b} × ${d} = ${b * d}`, `${a * c}/${b * d}${right.d === b * d ? '' : ` = ${fraction(right)}`}`]
      : [`Flip the second fraction: ${d}/${c}`, `${a}/${b} × ${d}/${c} = ${a * d}/${b * c}`, `The answer is ${fraction(right)}`],
  };
}

function fractionOf(level: Level, rng: Rng): Draft {
  const [n, d] = level === 1 ? [1, int(rng, 3, 9)] : pick(rng, EASY.filter(([x]) => x > 1));
  const part = int(rng, 3, 12);
  const total = part * d;
  if (level === 3) {
    return {
      kind: 'number',
      prompt: `${n}/${d} of a number is ${n * part}. What is the number?`,
      answer: rat(total),
      mistakes: [slip(rat(n * part * n, d), `That is ${n}/${d} of ${n * part}. The number you want is bigger than ${n * part}.`), slip(part, `That is just 1/${d} of the number.`), slip(n * part * d, `Divide by ${n} first to find one part.`)],
      hint: `If ${n} parts make ${n * part}, how big is one part?`,
      steps: [`${n} parts = ${n * part}, so 1 part = ${part}`, `The whole number is ${d} parts.`, `${part} × ${d} = ${total}`],
      picture: { type: 'bar', parts: d, shaded: n, label: `${n * part}` },
    };
  }
  return {
    kind: 'number',
    prompt: `${n}/${d} of ${total}`,
    answer: rat(n * part),
    mistakes: n === 1 ? [slip(total - d, `Share ${total} into ${d} equal parts instead of taking away.`), slip(total - part, 'That is what is left over.')] : [slip(part, `That is 1/${d}. You need ${n} of those.`), slip(total - n * part, 'That is the part that is left.')],
    hint: `Share ${total} into ${d} equal parts.`,
    steps: [`One part: ${total} ÷ ${d} = ${part}`, `You need ${n} part${n > 1 ? 's' : ''}.`, `${part} × ${n} = ${n * part}`],
    picture: { type: 'bar', parts: d, shaded: n, label: `${total}` },
  };
}

function percentWorking(p: number, base: number): [string, string] {
  const part = (base * p) / 100;
  if (p === 50) return ['50% is a half.', `${base} ÷ 2 = ${part}`];
  if (p === 25) return ['25% is a quarter.', `${base} ÷ 4 = ${part}`];
  if (p === 75) return [`50% is ${base / 2} and 25% is ${base / 4}`, `${base / 2} + ${base / 4} = ${part}`];
  if (p === 10) return ['10% is one tenth.', `${base} ÷ 10 = ${part}`];
  const ten = base / 10;
  if (p === 5) return [`10% of ${base} is ${ten}`, `5% is half of that: ${ten} ÷ 2 = ${part}`];
  const lots = Math.floor(p / 10);
  if (p % 10 === 0) return [`10% of ${base} is ${ten}`, `${p}% is ${lots} lots of 10%: ${lots} × ${ten} = ${part}`];
  return [`10% of ${base} is ${ten}, so 5% is ${ten / 2}`, lots === 1 ? `${p}% is 10% + 5%: ${ten} + ${ten / 2} = ${part}` : `${p}% is ${lots} lots of 10% and one 5%: ${lots * ten} + ${ten / 2} = ${part}`];
}

function percent(level: Level, rng: Rng, story: Story): Draft {
  const p = level === 1 ? pick(rng, [10, 25, 50, 20]) : pick(rng, [5, 15, 30, 35, 40, 60, 75, 80]);
  const base = until(() => int(rng, 2, level === 2 ? 24 : 20) * 10, (b) => (b * p) % 100 === 0 && b !== 100 && (p % 25 !== 0 || b % 4 === 0));
  const part = (base * p) / 100;
  const work = percentWorking(p, base);
  if (level < 3) {
    return {
      kind: 'number',
      prompt: `${p}% of ${base}`,
      answer: rat(part),
      mistakes: [slip(rat(base, p), `Dividing by ${p} only works for 10%.`), slip(base - part, `That is what is left after taking ${p}% away.`), slip(rat(base, 10), 'That is 10%.')],
      hint: p === 50 ? '50% means a half.' : p === 25 ? '25% means a quarter. Halve it, then halve it again.' : p === 10 ? '10% means one tenth.' : p === 75 ? '75% means a half and a quarter together.' : p === 5 ? 'Find 10% first, then halve it.' : `Find 10% first. That is ${base / 10}.`,
      steps: [...work, `So ${p}% of ${base} is ${part}`],
    };
  }
  const up = flip(rng);
  const answer = up ? base + part : base - part;
  return {
    kind: 'number',
    prompt: up ? `A ${story.dearer} costs $${base}. The price goes up by ${p}%. What is the new price?` : `A ${story.cheaper} costs $${base}. It is ${p}% off. What do you pay?`,
    answer: rat(answer),
    mistakes: [slip(part, 'That is only the change. Now use it to find the new price.'), slip(up ? base + p : base - p, `${p}% is not the same as $${p}.`), slip(up ? base - part : base + part, up ? 'The price went up, not down.' : 'The price went down, not up.')],
    unit: '$',
    hint: `First find ${p}% of $${base}.`,
    steps: [...work, `$${base} ${up ? '+' : '-'} $${part} = $${answer}`],
  };
}

function ratio(level: Level, rng: Rng, story: Story): Draft {
  const [a, b] = until<[number, number]>(() => [int(rng, 1, 5), int(rng, 2, 7)], ([x, y]) => x !== y && hcf(x, y) === 1);
  const k = int(rng, 3, 9);
  if (level === 1) {
    const { what, unit, first, second } = story.recipe;
    return {
      kind: 'number',
      prompt: `${what} uses ${a} ${unit}${a > 1 ? 's' : ''} of ${first} for every ${b} ${unit}s of ${second}. How many ${unit}s of ${second} go with ${a * k} ${unit}s of ${first}?`,
      answer: rat(b * k),
      mistakes: [slip(Math.abs(a * k + b - a), 'You added the same amount to both. A recipe has to be multiplied.'), slip(a * k * b, a > 1 ? `Find how many times bigger ${a * k} is than ${a}.` : 'Check your times table.')],
      hint: `How many times bigger is ${a * k} than ${a}?`,
      steps: [`${a * k} ÷ ${a} = ${k}, so the recipe is ${k} times bigger.`, `Do the same to the ${second}.`, `${b} × ${k} = ${b * k}`],
      picture: { type: 'ratio', parts: [a, b], each: `${k}` },
    };
  }
  if (level === 2) {
    const total = (a + b) * k;
    const askB = flip(rng);
    const answer = (askB ? b : a) * k;
    return {
      kind: 'number',
      prompt: `Share ${total} ${story.share} between Kai and Mira in the ratio ${a}:${b}. How many does ${askB ? 'Mira' : 'Kai'} get?`,
      answer: rat(answer),
      mistakes: [slip((askB ? a : b) * k, `That is ${askB ? 'Kai' : 'Mira'}'s share. Check the order of the ratio.`), slip(k, 'That is the size of one part.'), slip(rat(total, askB ? b : a), `Divide by all ${a + b} parts, not just ${askB ? b : a}.`)],
      hint: `How many parts are there altogether? ${a} + ${b}`,
      steps: [`${a} + ${b} = ${a + b} parts altogether`, `One part: ${total} ÷ ${a + b} = ${k}`, `${askB ? 'Mira' : 'Kai'} gets ${askB ? b : a} part${(askB ? b : a) > 1 ? 's' : ''}: ${k} × ${askB ? b : a} = ${answer}`],
      picture: { type: 'ratio', parts: [a, b], each: `${k}` },
    };
  }
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const gap = (hi - lo) * k;
  const { first, second, items } = story.two;
  return {
    kind: 'number',
    prompt: `${first} and ${second} ${items} are in the ratio ${hi}:${lo}. There are ${gap} more ${first.toLowerCase()} than ${second}. How many ${items} are there altogether?`,
    answer: rat((hi + lo) * k),
    mistakes: [slip(hi * k, `That is just the ${first.toLowerCase()} ${items}.`), slip(rat(gap, hi + lo), `The ${gap} is the difference between them, not the total.`), slip(gap * (hi + lo), `First find what one part is worth: ${gap} is ${hi - lo} part${hi - lo > 1 ? 's' : ''}.`)],
    hint: `How many parts is the difference? ${hi} - ${lo}`,
    steps: [`The difference is ${hi - lo} part${hi - lo > 1 ? 's' : ''}, and that is ${gap}.`, `One part = ${k}`, `Altogether ${hi + lo} parts: ${hi + lo} × ${k} = ${(hi + lo) * k}`],
    picture: { type: 'ratio', parts: [hi, lo], each: `${k}` },
  };
}

function negatives(level: Level, rng: Rng, story: Story): Draft {
  if (level === 1) {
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
  if (level === 2) {
    const a = until(() => int(rng, -12, 12), (n) => n !== 0);
    const b = -int(rng, 2, 12);
    const plus = flip(rng);
    const answer = plus ? a + b : a - b;
    return {
      kind: 'number',
      prompt: `${a} ${plus ? '+' : '-'} ${neg(b)}`,
      answer: rat(answer),
      signed: true,
      mistakes: [slip(plus ? a - b : a + b, plus ? 'Adding a negative moves you down.' : 'Taking away a negative moves you up.'), slip(-answer, 'Check the sign of your answer.')],
      hint: plus ? 'Adding a debt leaves you with less.' : 'Taking away a debt leaves you with more.',
      steps: [`${plus ? '+' : '-'} ${neg(b)} is the same as ${plus ? '-' : '+'} ${-b}`, `So it becomes ${a} ${plus ? '-' : '+'} ${-b}`, `The answer is ${answer}`],
    };
  }
  const a = -int(rng, 2, 9);
  const b = (flip(rng) ? 1 : -1) * int(rng, 2, 9);
  const c = until(() => int(rng, -9, 9), (n) => n !== 0);
  return {
    kind: 'number',
    prompt: `${a} × ${neg(b)} ${signed(c)}`,
    answer: rat(a * b + c),
    signed: true,
    mistakes: [slip(-a * b + c, b < 0 ? 'Negative × negative makes a positive.' : 'Negative × positive makes a negative.'), slip(a * (b + c), 'Multiply before you add or take away.')],
    hint: 'Do the multiplying first, and think about the sign.',
    steps: [b < 0 ? 'Negative × negative = positive' : 'Negative × positive = negative', `${a} × ${neg(b)} = ${a * b}`, `${a * b} ${signed(c)} = ${a * b + c}`],
  };
}

function operations(level: Level, rng: Rng): Draft {
  const a = int(rng, 3, 15);
  const b = int(rng, 2, 9);
  const c = int(rng, 2, 9);
  if (level === 1)
    return {
      kind: 'number',
      prompt: `${a} + ${b} × ${c}`,
      answer: rat(a + b * c),
      mistakes: [slip((a + b) * c, 'You worked left to right. Multiplying comes before adding.'), slip(a * b + c, 'The + and × got swapped.')],
      hint: 'Which part has to be done first?',
      steps: ['Times comes before adding.', `${b} × ${c} = ${b * c}`, `${a} + ${b * c} = ${a + b * c}`],
    };
  if (level === 2) {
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
  const p = int(rng, 3, 6);
  const q = int(rng, 2, 5);
  return {
    kind: 'number',
    prompt: `${a} + ${q} × ${p}²`,
    answer: rat(a + q * p * p),
    mistakes: [slip(a + (q * p) ** 2, `Only the ${p} is squared, not the ${q}.`), slip((a + q) * p * p, 'Multiply before you add.'), slip(a + q * p * 2, `${p}² means ${p} × ${p}, not ${p} × 2.`)],
    hint: 'Powers first, then times, then add.',
    steps: [`${p}² = ${p * p}`, `${q} × ${p * p} = ${q * p * p}`, `${a} + ${q * p * p} = ${a + q * p * p}`],
  };
}

function equations(level: Level, rng: Rng): Draft {
  const x = int(rng, 2, 12);
  if (level === 1) {
    const a = int(rng, 3, 9);
    if (flip(rng)) {
      const b = int(rng, 6, 30);
      return {
        kind: 'number',
        prompt: `x + ${b} = ${x + b}. What is x?`,
        answer: rat(x),
        mistakes: [slip(x + 2 * b, `To undo + ${b}, take ${b} away from both sides.`)],
        hint: `What do you add to ${b} to get ${x + b}?`,
        steps: [`Take ${b} away from both sides.`, `x = ${x + b} - ${b}`, `x = ${x}`],
      };
    }
    return {
      kind: 'number',
      prompt: `${a}x = ${a * x}. What is x?`,
      answer: rat(x),
      mistakes: [slip(a * x - a, `${a}x means ${a} times x, so undo it by dividing.`), slip(a * x * a, 'Divide to undo times, do not multiply again.')],
      hint: `${a}x means ${a} × x.`,
      steps: [`Divide both sides by ${a}.`, `x = ${a * x} ÷ ${a}`, `x = ${x}`],
    };
  }
  if (level === 2) {
    const a = int(rng, 2, 9);
    const b = until(() => int(rng, -15, 20), (n) => n !== 0);
    const c = a * x + b;
    return {
      kind: 'number',
      prompt: `${term(a)} ${signed(b)} = ${c}. What is x?`,
      answer: rat(x),
      signed: true,
      mistakes: [slip(rat(c + b, a), b > 0 ? `Undo + ${b} by taking ${b} away.` : `Undo - ${-b} by adding ${-b}.`), slip(c - b, `Now divide by ${a} to finish.`), slip(c - b - a, `${a}x means ${a} times x, so divide.`)],
      hint: `Undo the ${signed(b).replace(' ', '')} first.`,
      steps: [`${b > 0 ? 'Take' : 'Add'} ${Math.abs(b)} ${b > 0 ? 'away from' : 'to'} both sides: ${term(a)} = ${a * x}`, `Divide both sides by ${a}.`, `x = ${x}`],
    };
  }
  const [a, c] = until<[number, number]>(() => [int(rng, 3, 9), int(rng, 2, 7)], ([p, q]) => p > q);
  const b = until(() => int(rng, -9, 12), (n) => n !== 0);
  const d = (a - c) * x + b;
  if (d === 0) return equations(3, rng);
  return {
    kind: 'number',
    prompt: `${term(a)} ${signed(b)} = ${term(c)} ${signed(d)}. What is x?`,
    answer: rat(x),
    signed: true,
    mistakes: [slip(rat(d - b, a + c), `Take ${c}x away from both sides. Adding it makes more x's.`), slip(rat(d + b, a - c), 'Check the sign when you moved the plain number.'), slip(d - b, `You have ${a - c}x. ${a - c > 1 ? `Divide by ${a - c}.` : ''}`)],
    hint: "Get all the x's on one side first.",
    steps: [`Take ${term(c)} from both sides: ${term(a - c)} ${signed(b)} = ${d}`, `${b > 0 ? `Take ${b} away` : `Add ${-b}`}: ${term(a - c)} = ${d - b}`, `x = ${x}`],
  };
}

function expressions(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const [a, x] = until<[number, number]>(() => [int(rng, 2, 9), int(rng, 2, 9)], ([p, q]) => p !== q);
    const b = int(rng, 1, 12);
    return {
      kind: 'number',
      prompt: `If n = ${x}, what is ${a}n + ${b}?`,
      answer: rat(a * x + b),
      mistakes: [slip(a * 10 + x + b, `${a}n means ${a} × n, not the digits ${a} and ${x} side by side.`), slip(a + x + b, `${a}n means ${a} times n.`), slip(a * (x + b), `Only the n is multiplied by ${a}.`)],
      hint: `${a}n means ${a} × n.`,
      steps: [`Swap n for ${x}: ${a} × ${x} + ${b}`, `${a} × ${x} = ${a * x}`, `${a * x} + ${b} = ${a * x + b}`],
    };
  }
  if (level === 2) {
    const [a, b, c, d] = until(() => [int(rng, 3, 9), int(rng, 2, 9), int(rng, 2, 7), int(rng, 2, 8)] as const, ([p, q, r, s]) => p !== r && q !== s && p + r !== q + s);
    return {
      kind: 'text',
      prompt: `Simplify ${a}x + ${b}y + ${c}x - ${d}y`,
      answer: `${a + c}x ${signed(b - d).replace(/ 1$/, ' ')}y`.replace('  ', ' '),
      wrong: [
        { label: `${a + c}x + ${b + d}y`, why: `It says minus ${d}y, so take it away.` },
        { label: `${a + b + c - d}xy`, why: 'x and y are different things, so they cannot be joined together.' },
        { label: `${a * c}x ${signed(b - d).replace(/ 1$/, ' ')}y`.replace('  ', ' '), why: `Add the x's: ${a} lots and ${c} more lots.` },
      ],
      hint: "Collect the x's together, then the y's.",
      steps: [`x's: ${a} + ${c} = ${a + c}`, `y's: ${b} - ${d} = ${b - d}`, `${a + c}x ${signed(b - d).replace(/ 1$/, ' ')}y`.replace('  ', ' ')],
    };
  }
  const a = int(rng, 2, 7);
  const [b, c] = until<[number, number]>(() => [int(rng, 2, 6), int(rng, 2, 9)], ([p, q]) => p !== q);
  const minus = flip(rng);
  const s = minus ? '-' : '+';
  const o = minus ? '+' : '-';
  return {
    kind: 'text',
    prompt: `Expand ${a}(${b}x ${s} ${c})`,
    answer: `${a * b}x ${s} ${a * c}`,
    wrong: [
      { label: `${a * b}x ${s} ${c}`, why: `The ${a} multiplies everything in the brackets, including the ${c}.` },
      { label: `${a * b}x ${o} ${a * c}`, why: 'Keep the sign that is inside the brackets.' },
      { label: `${a + b}x ${s} ${a + c}`, why: 'A number outside brackets means multiply, not add.' },
    ],
    hint: `The ${a} multiplies both parts.`,
    steps: [`${a} × ${b}x = ${a * b}x`, `${a} × ${c} = ${a * c}`, `${a * b}x ${s} ${a * c}`],
  };
}

function angles(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const a = until(() => int(rng, 25, 155), (n) => n !== 90);
    return {
      kind: 'number',
      prompt: `Two angles sit on a straight line. One is ${a}°. What is the other?`,
      answer: rat(180 - a),
      unit: '°',
      mistakes: [slip(360 - a, 'A straight line is half a turn: 180°, not 360°.'), ...(a < 90 ? [slip(90 - a, 'A straight line is 180°, not 90°.')] : [slip(a, 'They only match if both are 90°.')])],
      hint: 'How many degrees are on a straight line?',
      steps: ['Angles on a straight line add to 180°.', `180 - ${a}`, `= ${180 - a}°`],
      picture: { type: 'angles', shape: 'line', labels: [`${a}°`, '?'] },
    };
  }
  if (level === 2) {
    if (flip(rng)) {
      const top = int(rng, 10, 70) * 2;
      return {
        kind: 'number',
        prompt: `An isosceles triangle has a top angle of ${top}°. How big is each of the two matching angles?`,
        answer: rat((180 - top) / 2),
        unit: '°',
        mistakes: [slip(180 - top, 'That is both matching angles together. Share it between them.'), slip(top, 'The two matching angles are the bottom ones.'), slip(top / 2, 'Take the top angle from 180° first.')],
        hint: 'What do the three angles of a triangle add up to?',
        steps: [`180 - ${top} = ${180 - top}`, 'The two bottom angles are equal, so halve it.', `${180 - top} ÷ 2 = ${(180 - top) / 2}°`],
        picture: { type: 'angles', shape: 'triangle', labels: [`${top}°`, '?', '?'] },
      };
    }
    const [a, b] = until<[number, number]>(() => [int(rng, 25, 100), int(rng, 25, 100)], ([p, q]) => p + q < 160 && p !== q);
    return {
      kind: 'number',
      prompt: `A triangle has angles of ${a}° and ${b}°. What is the third angle?`,
      answer: rat(180 - a - b),
      unit: '°',
      mistakes: [slip(360 - a - b, 'Angles in a triangle add to 180°, not 360°.'), slip(a + b, `That is the two you know. Take it from 180°.`)],
      hint: 'What do the three angles of a triangle add up to?',
      steps: [`${a} + ${b} = ${a + b}`, 'The three angles add to 180°.', `180 - ${a + b} = ${180 - a - b}°`],
      picture: { type: 'angles', shape: 'triangle', labels: [`${a}°`, `${b}°`, '?'] },
    };
  }
  const n = pick(rng, [5, 6, 8, 9, 10, 12]);
  const name = { 5: 'pentagon', 6: 'hexagon', 8: 'octagon', 9: 'nonagon', 10: 'decagon', 12: 'dodecagon' }[n]!;
  return {
    kind: 'number',
    prompt: `How big is each inside angle of a regular ${name} (${n} sides)?`,
    answer: rat(180 - 360 / n),
    unit: '°',
    mistakes: [slip(360 / n, 'That is the outside angle. The inside one makes a straight line with it.'), slip((n - 2) * 180, `That is all ${n} angles together.`), slip(rat(180 * n - 180, n), 'The outside angles add to 360°, not 180°.')],
    hint: 'Walk around the edge: you turn 360° in total.',
    steps: [`Each outside angle: 360 ÷ ${n} = ${360 / n}°`, 'Inside + outside = 180°', `180 - ${360 / n} = ${180 - 360 / n}°`],
  };
}

function graphs(level: Level, rng: Rng): Draft {
  if (level === 1) {
    const target = until<[number, number]>(() => [int(rng, -5, 5), int(rng, -5, 5)], ([x, y]) => x !== 0 && y !== 0 && x !== y && (x < 0 || y < 0));
    return {
      kind: 'point',
      prompt: `Mark the point (${target[0]}, ${target[1]}).`,
      size: 6,
      target,
      hint: 'Along first, then up or down.',
      steps: [`Start at (0, 0) and go ${Math.abs(target[0])} ${target[0] < 0 ? 'left' : 'right'}.`, `Then go ${Math.abs(target[1])} ${target[1] < 0 ? 'down' : 'up'}.`, `That is (${target[0]}, ${target[1]})`],
      picture: { type: 'grid', size: 6, points: [target] },
    };
  }
  const m = until(() => int(rng, -4, 5), (n) => n !== 0 && n !== 1);
  const c = until(() => int(rng, -6, 8), (n) => n !== 0);
  if (level === 2) {
    const x = until(() => int(rng, -3, 6), (n) => n !== 0 && n !== 1);
    return {
      kind: 'number',
      prompt: `A line has the rule y = ${term(m)} ${signed(c)}. What is y when x = ${x}?`,
      answer: rat(m * x + c),
      signed: true,
      mistakes: [slip(m * (x + c), 'Multiply x first, then add or take away.'), slip(m + x + c, `${m}x means ${m} times x.`), slip(m * x - c, 'Check the sign of the last number.')],
      hint: `Swap x for ${x}.`,
      steps: [`y = ${m} × ${neg(x)} ${signed(c)}`, `${m} × ${neg(x)} = ${m * x}`, `y = ${m * x + c}`],
    };
  }
  const x1 = int(rng, -3, 2);
  const run = int(rng, 2, 5);
  const y1 = m * x1 + c;
  const y2 = y1 + m * run;
  return {
    kind: 'number',
    prompt: `A line goes through (${x1}, ${y1}) and (${x1 + run}, ${y2}). What is its gradient?`,
    answer: rat(m),
    signed: true,
    mistakes: [slip(rat(1, m), 'Gradient is up divided by along, not along divided by up.'), slip(y2 - y1, `That is how far it goes up. Divide by how far along: ${run}.`), slip(-m, `Does the line go up or down as you move right?`)],
    hint: 'Gradient = how far up ÷ how far along.',
    steps: [`Up: ${y2} - ${neg(y1)} = ${y2 - y1}`, `Along: ${x1 + run} - ${neg(x1)} = ${run}`, `Gradient: ${y2 - y1} ÷ ${run} = ${m}`],
  };
}

function sequences(level: Level, rng: Rng): Draft {
  const d = until(() => int(rng, level === 1 ? 3 : -6, 9), (n) => Math.abs(n) > 1);
  const a = int(rng, 2, 20);
  const at = (n: number): number => a + d * (n - 1);
  if (level === 1) {
    if (flip(rng)) {
      const [s, k] = until<[number, number]>(() => [int(rng, 1, 6), pick(rng, [2, 3])], ([start, by]) => start * by ** 4 <= 100);
      const list = [s, s * k, s * k * k, s * k ** 3];
      return {
        kind: 'number',
        prompt: `What comes next? ${list.join(', ')}, ...`,
        answer: rat(s * k ** 4),
        mistakes: [slip(2 * list[3]! - list[2]!, 'The gaps are not all the same. Try multiplying.'), slip(list[3]! * (k + 1), `Each number is ${k} times the one before.`)],
        hint: 'Are the gaps the same, or growing?',
        steps: ['The gaps keep growing, so it is not adding.', `Each number is × ${k}.`, `${list[3]} × ${k} = ${s * k ** 4}`],
      };
    }
    return {
      kind: 'number',
      prompt: `What comes next? ${[1, 2, 3, 4].map(at).join(', ')}, ...`,
      answer: rat(at(5)),
      mistakes: [slip(at(6), 'That is one step too far.'), slip(at(4) + d + 1, `Check the gap: ${at(2)} - ${at(1)} = ${d}`)],
      hint: 'How big is each jump?',
      steps: [`${at(2)} - ${at(1)} = ${d}`, `It goes up by ${d} each time.`, `${at(4)} + ${d} = ${at(5)}`],
    };
  }
  const list = [1, 2, 3, 4].map(at).join(', ');
  const zero = a - d;
  if (level === 2) {
    const n = pick(rng, [10, 11, 20].filter((k) => Math.abs(d) * (k - 1) <= 100));
    return {
      kind: 'number',
      prompt: `${list}, ... What is the ${n}th number?`,
      answer: rat(at(n)),
      signed: true,
      mistakes: [slip(a + d * n, `There are only ${n - 1} jumps from the 1st to the ${n}th.`), slip(d * n, `Do not forget where it starts.`), slip(at(4) + d * n, 'Count the jumps from the first number.')],
      hint: `How many jumps are there from the 1st to the ${n}th?`,
      steps: [`Each jump is ${d}.`, `From the 1st to the ${n}th is ${n - 1} jumps: ${n - 1} × ${neg(d)} = ${d * (n - 1)}`, `${a} ${signed(d * (n - 1))} = ${at(n)}`],
    };
  }
  if (zero === 0 || zero === 1 || zero === a || Math.abs(zero) === Math.abs(d)) return sequences(3, rng);
  const rule = (m: number, c: number): string => `${term(m, 'n')} ${signed(c)}`;
  return {
    kind: 'text',
    prompt: `Which rule makes ${list}, ... ?`,
    answer: rule(d, zero),
    wrong: [
      { label: rule(d, a), why: `Test it with n = 1. It gives ${d + a}, not ${a}.` },
      { label: `n ${signed(d)}`, why: `Going up by ${d} each time means ${term(d, 'n')}, not n ${signed(d)}.` },
      { label: rule(zero, d), why: `The jump (${d}) goes in front of the n.` },
    ],
    hint: 'The size of each jump goes in front of the n.',
    steps: [`Each jump is ${d}, so the rule starts with ${term(d, 'n')}.`, `When n = 1, ${term(d, 'n')} is ${d}, but we need ${a}. That is ${signed(zero)}.`, rule(d, zero)],
  };
}

function powers(level: Level, rng: Rng): Draft {
  if (level === 1) {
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
  if (level === 2) {
    if (flip(rng)) {
      const n = int(rng, 6, 15);
      return {
        kind: 'number',
        prompt: `√${n * n}`,
        answer: rat(n),
        mistakes: [slip(rat(n * n, 2), 'A square root is not half. What number times itself makes it?'), slip(n + 1, `${n + 1} × ${n + 1} = ${(n + 1) ** 2}`)],
        hint: `What number times itself makes ${n * n}?`,
        steps: ['Find a number that multiplies by itself.', `${n} × ${n} = ${n * n}`, `So √${n * n} = ${n}`],
      };
    }
    const n = int(rng, 2, 6);
    return {
      kind: 'number',
      prompt: `${n}³`,
      answer: rat(n ** 3),
      mistakes: [slip(n * 3, `${n}³ means ${n} × ${n} × ${n}, not ${n} × 3.`), ...(n === 2 ? [] : [slip(n * n, `That is ${n}². Multiply by ${n} once more.`)])],
      hint: `Picture a cube that is ${n} long, ${n} wide and ${n} high.`,
      steps: [`${n} × ${n} = ${n * n}`, `${n * n} × ${n} = ${n ** 3}`, `${n}³ = ${n ** 3}`],
    };
  }
  if (flip(rng)) {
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
  const [a, b, c] = pick(rng, [[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13]] as const);
  const findLong = flip(rng);
  return {
    kind: 'number',
    prompt: findLong
      ? `A right-angled sail has short sides of ${a} m and ${b} m. How long is the longest side?`
      : `A ${c} m ladder leans on a wall with its foot ${a} m from the wall. How high up does it reach?`,
    answer: rat(findLong ? c : b),
    unit: 'm',
    mistakes: findLong ? [slip(a + b, 'Going straight across is shorter than going round the corner.'), slip(a * a + b * b, 'That is the square of the answer. Now take the square root.')] : [slip(c - a, 'Square the lengths before you take one from the other.'), slip(c * c - a * a, 'That is the square of the answer. Now take the square root.')],
    hint: 'In a right-angled triangle, a² + b² = c², where c is the longest side.',
    steps: findLong ? [`${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}`, 'Take the square root.', `√${c * c} = ${c} m`] : [`${c}² - ${a}² = ${c * c} - ${a * a} = ${b * b}`, 'Take the square root.', `√${b * b} = ${b} m`],
    picture: { type: 'right-triangle', a: `${a}`, b: findLong ? `${b}` : '?', c: findLong ? '?' : `${c}` },
  };
}

function data(level: Level, rng: Rng, story: Story): Draft {
  if (level < 3) {
    const n = level === 1 ? 4 : 5;
    const list = until(() => Array.from({ length: n }, () => int(rng, 2, 20)), (l) => l.reduce((s, v) => s + v, 0) % n === 0 && new Set(l).size === n);
    const total = list.reduce((s, v) => s + v, 0);
    const mean = total / n;
    const { who, items } = story.finders;
    if (level === 1)
      return {
        kind: 'number',
        prompt: `Four ${who} find ${list.join(', ')} ${items}. What is the mean (average)?`,
        answer: rat(mean),
        mistakes: [slip(total, 'That is the total. Now share it out equally.'), slip(rat(total, 2), `There are ${n} ${who}, so divide by ${n}.`), slip(Math.max(...list) - Math.min(...list), 'That is the range. The mean shares everything out equally.')],
        hint: `Imagine putting all the ${items} in a pile and sharing them equally.`,
        steps: [`Add them: ${list.join(' + ')} = ${total}`, `There are ${n} numbers.`, `${total} ÷ ${n} = ${mean}`],
      };
    const missing = list[n - 1]!;
    const known = list.slice(0, n - 1);
    const got = total - missing;
    return {
      kind: 'number',
      prompt: `The mean of five numbers is ${mean}. Four of them are ${known.join(', ')}. What is the fifth?`,
      answer: rat(missing),
      signed: true,
      mistakes: [slip(mean, 'That only works if the other four already average the same.'), slip(rat(got, 4), 'That is the mean of the four you know.'), slip(Math.abs(got - mean), 'Find what all five add up to first.')],
      hint: 'What must all five numbers add up to?',
      steps: [`All five add to 5 × ${mean} = ${total}`, `The four you know add to ${got}`, `${total} - ${got} = ${missing}`],
    };
  }
  const r = int(rng, 2, 7);
  const b = until(() => int(rng, 2, 8), (n) => n !== r);
  const g = int(rng, 1, 5);
  const t = r + b + g;
  return {
    kind: 'number',
    prompt: `A bag has ${r} red, ${b} blue and ${g} green ${story.bag}. You take one without looking. What is the probability it is not red?`,
    answer: rat(t - r, t),
    format: 'fraction',
    mistakes: [slip(rat(r, t), 'That is the chance that it is red.'), slip(rat(b, t), 'The green ones are not red either.'), slip(rat(r, b + g), 'Divide by everything in the bag.')],
    hint: 'How many are not red? How many are there altogether?',
    steps: [`Not red: ${b} + ${g} = ${b + g}`, `Altogether: ${t}`, `${b + g}/${t}${hcf(b + g, t) > 1 ? ` = ${fraction(rat(b + g, t))}` : ''}`],
  };
}

function estimate(level: Level, rng: Rng): Draft {
  if (level === 1) {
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
  if (level === 2) {
    const [n, d] = pick(rng, EASY.filter(([, y]) => y > 2));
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
      steps: [`Cut each whole into ${d} equal parts.`, `Count ${n} parts${whole ? ' past 1' : ''}.`, `That is about ${num(target).toFixed(2)}`],
    };
  }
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

function detective(level: Level, rng: Rng): Draft {
  const prompt = 'One line has a mistake. Which one?';
  if (level === 1) {
    const [d, part, n] = [int(rng, 4, 9), int(rng, 3, 9), int(rng, 2, 3)];
    const total = d * part;
    const bad = int(rng, 1, 2);
    const p = bad === 1 ? part + 1 : part;
    const end = bad === 2 ? p + n : p * n;
    return {
      kind: 'mistake',
      prompt,
      lines: [`Find ${n}/${d} of ${total}`, `One part: ${total} ÷ ${d} = ${p}`, `${n} parts: ${p} × ${n} = ${end}`],
      wrongLine: bad,
      why: bad === 1 ? `${total} ÷ ${d} is ${part}, not ${p}.` : `${p} × ${n} is ${p * n}. They added instead.`,
      hint: 'Check each sum on its own. Later lines may just be carrying on from the slip.',
      steps: [`${total} ÷ ${d} = ${part}`, `${part} × ${n} = ${part * n}`, `The slip is on line ${bad + 1}`],
    };
  }
  if (level === 2) {
    const bad = int(rng, 1, 2);
    const [a, x, b] = until(() => [int(rng, 2, 6), int(rng, 3, 9), int(rng, 3, 12)] as const, ([p, , r]) => bad === 2 || (2 * r) % p === 0);
    const c = a * x + b;
    const mid = bad === 1 ? c + b : c - b;
    const end = bad === 2 ? rat(mid - a) : rat(mid, a);
    return {
      kind: 'mistake',
      prompt,
      lines: [`Solve ${a}x + ${b} = ${c}`, `${a}x = ${mid}`, `x = ${fraction(end)}`],
      wrongLine: bad,
      why: bad === 1 ? `To undo + ${b} you take ${b} away. They added it.` : `${a}x means ${a} times x, so divide by ${a}. They took ${a} away.`,
      hint: 'What should happen to both sides at each step?',
      steps: [`Take away ${b}: ${a}x = ${c - b}`, `Divide by ${a}: x = ${x}`, `The slip is on line ${bad + 1}`],
    };
  }
  const [a, b, c] = until(() => [int(rng, 2, 6), int(rng, 2, 9), int(rng, 2, 9)] as const, ([p, , r]) => p !== r);
  const bad = int(rng, 1, 2);
  const inner = bad === 1 ? b : a * b;
  const end = bad === 2 ? `${a + c + inner}x` : `${a + c}x + ${inner}`;
  return {
    kind: 'mistake',
    prompt,
    lines: [`Simplify ${a}(x + ${b}) + ${c}x`, `${a}x + ${inner} + ${c}x`, end],
    wrongLine: bad,
    why: bad === 1 ? `The ${a} multiplies the ${b} as well, giving ${a * b}.` : `${a + c}x and ${inner} are different kinds of thing, so they cannot be added together.`,
    hint: 'Check the brackets, then check which terms can be joined.',
    steps: [`Expand: ${a}x + ${a * b} + ${c}x`, `Collect the x's: ${a + c}x + ${a * b}`, `The slip is on line ${bad + 1}`],
  };
}

export const SKILLS: readonly Skill[] = [
  ...FIRST_SKILLS,
  { id: 'add-sub', name: 'Adding and taking away', strand: 'Number', ages: [9, 10, 11], make: addSub },
  { id: 'times', name: 'Times', strand: 'Number', ages: [9, 10, 12], make: times },
  { id: 'divide', name: 'Dividing', strand: 'Number', ages: [9, 10, 12], make: divide },
  { id: 'decimals', name: 'Decimals', strand: 'Number', ages: [9, 10, 11], make: decimals },
  { id: 'estimate', name: 'Estimating', strand: 'Number', ages: [9, 10, 11], make: estimate },
  { id: 'negatives', name: 'Negative numbers', strand: 'Number', ages: [10, 12, 13], make: negatives },
  { id: 'operations', name: 'Order of operations', strand: 'Number', ages: [10, 11, 12], make: operations },
  { id: 'powers', name: 'Powers and roots', strand: 'Number', ages: [10, 12, 14], make: powers },
  HALVES,
  { id: 'equivalent', name: 'Equal fractions', strand: 'Fractions', ages: [9, 10, 11], make: equivalent },
  { id: 'fraction-of', name: 'Fractions of amounts', strand: 'Fractions', ages: [9, 10, 12], make: fractionOf },
  { id: 'fraction-sums', name: 'Fraction sums', strand: 'Fractions', ages: [9, 11, 13], make: fractionSums },
  { id: 'percent', name: 'Percentages', strand: 'Proportion', ages: [10, 11, 13], make: percent },
  { id: 'ratio', name: 'Ratio', strand: 'Proportion', ages: [10, 12, 13], make: ratio },
  { id: 'sequences', name: 'Patterns', strand: 'Algebra', ages: [9, 12, 13], make: sequences },
  { id: 'equations', name: 'Solving equations', strand: 'Algebra', ages: [11, 12, 14], make: equations },
  { id: 'expressions', name: 'Algebra', strand: 'Algebra', ages: [11, 12, 13], make: expressions },
  { id: 'graphs', name: 'Graphs', strand: 'Algebra', ages: [10, 12, 14], make: graphs },
  SHAPES,
  AREA,
  { id: 'angles', name: 'Angles', strand: 'Shape', ages: [10, 11, 13], make: angles },
  ...MEASURE_SKILLS,
  { id: 'data', name: 'Averages and chance', strand: 'Data', ages: [11, 12, 13], make: data },
  { id: 'detective', name: 'Spot the mistake', strand: 'Number', ages: [10, 12, 13], make: detective },
];

export const skillById = (id: string): Skill => {
  const skill = SKILLS.find((s) => s.id === id);
  if (!skill) throw new Error(`Unknown skill ${id}`);
  return skill;
};
