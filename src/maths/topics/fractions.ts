import { add, compare, decimal, fraction, hcf, rat, same, sub, type Rat } from '../rational';
import type { Story } from '../story';
import { flip, int, oneDraw, pick, plural, shuffled, slip, until, wrongOnes, type Rng } from '../tools';
import type { Draft, Skill } from '../types';

type Part = readonly [top: number, bottom: number];
export const EASY: readonly Part[] = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [5, 6], [3, 8], [5, 8], [7, 10]];

const shareOut = (kinds: readonly (readonly [parts: number, name: string])[]) => (rng: Rng, story: Story): Draft => {
  const [parts, name] = pick(rng, kinds);
  const share = kinds.length === 1 ? int(rng, 1, 10) : parts === 2 ? int(rng, 8, 25) : int(rng, 2, 6);
  const total = parts * share;
  return {
    kind: 'number',
    prompt: `${name} of ${total}`,
    answer: rat(share),
    mistakes: [slip(total - parts, `Share ${total} into ${parts} equal groups. Do not take ${parts} away.`), slip(total * 2, `${name} is smaller than ${total}, not bigger.`), slip(share + 1, `${parts} groups of ${share + 1} would be ${parts * (share + 1)}.`)],
    hint: `Share them into ${['two', 'three', 'four'][parts - 2]} equal groups.`,
    steps: [`${name} means ${parts} equal groups.`, `Share ${total} between them.`, `There ${share === 1 ? 'is' : 'are'} ${share} in each group`],
    ...(total <= 20 ? { picture: { type: 'things', groups: [total], thing: pick(rng, story.things) } } : {}),
  };
};

function partOfBar(rng: Rng): Draft {
  const [n, d] = pick(rng, [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6], [3, 8], [5, 8], [7, 8]] as const);
  return {
    kind: 'number',
    prompt: 'What fraction of the bar is pink?',
    answer: rat(n, d),
    format: 'fraction',
    mistakes: [slip(rat(d - n, d), 'That is the white part.'), ...(d === n + 1 ? [] : [slip(rat(n, d - n), 'The bottom number is all the parts, not just the white ones.')]), slip(rat(n, d + 1), 'Count all the parts again.')].filter(({ value }) => !same(value, rat(n, d))),
    hint: 'All the parts go on the bottom. The pink parts go on the top.',
    steps: [`There are ${d} equal parts, so ${d} goes on the bottom.`, `${n} ${n === 1 ? 'is' : 'are'} pink, so ${n} goes on the top.`, `The pink part is ${n}/${d}`],
    picture: { type: 'cut', parts: d, shaded: n },
  };
}

export const halves: Skill = {
  id: 'halves', name: 'Halves and quarters', strand: 'Number',
  levels: [
    { year: 1, make: shareOut([[2, 'Half']]), idea: 'To find half, share into two groups that are the same. Half is what’s in one of them.' },
    { year: 2, make: shareOut([[4, 'A quarter'], [3, 'A third'], [2, 'Half']]), idea: 'A quarter means four equal groups, and a third means three. Share them out and look at just one group.' },
    { year: 3, make: partOfBar, idea: 'The bottom number tells you how many equal parts there are. The top tells you how many are coloured in.' },
  ],
};

const inOrder = (values: readonly Part[]): string => [...values].sort((p, q) => p[0] / p[1] - q[0] / q[1]).map(([a, b]) => `${a}/${b}`).join(', ');
const asItems = (values: readonly Part[]): { label: string; value: Rat }[] => values.map(([a, b]) => ({ label: `${a}/${b}`, value: rat(a, b) }));

function sameTopOrBottom(rng: Rng): Draft {
  if (flip(rng)) {
    const d = pick(rng, [7, 8, 9, 10, 11, 12]);
    const values = shuffled(rng, Array.from({ length: d - 1 }, (_, i): Part => [i + 1, d])).slice(0, 4);
    return {
      kind: 'order',
      prompt: 'Put these fractions in order, smallest first.',
      items: asItems(values),
      hint: 'The bottoms match, so every piece is the same size.',
      steps: ['The pieces are all the same size.', 'So just look at how many pieces there are.', inOrder(values)],
    };
  }
  const n = int(rng, 1, 2);
  const values = shuffled(rng, [3, 4, 5, 6, 8, 10, 12].filter((d) => d > n)).slice(0, 4).map((d): Part => [n, d]);
  return {
    kind: 'order',
    prompt: 'Put these fractions in order, smallest first.',
    items: asItems(values),
    hint: 'The more parts you cut something into, the smaller each part is.',
    steps: ['The tops match, so look at the size of the pieces.', 'A bigger bottom number means smaller pieces.', inOrder(values)],
  };
}

function matching(rng: Rng): Draft {
  const [n, d] = pick(rng, EASY);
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

function wholesAndParts(rng: Rng): Draft {
  const [n, d] = pick(rng, EASY);
  const w = int(rng, 2, 6);
  const top = w * d + n;
  return {
    kind: 'number',
    prompt: `Write ${w} ${n}/${d} as a single fraction.`,
    answer: rat(top, d),
    format: 'fraction',
    mistakes: [slip(rat(w + n, d), `Each whole is ${d}/${d}, so ${w} wholes make ${w * d} pieces, not ${w}.`), slip(rat(w * n, d), `Multiply the ${w} by ${d}, then add the ${n}.`), slip(rat(w * d, d), `Do not forget the extra ${n}/${d}.`)],
    hint: `How many pieces of size 1/${d} are in ${w} wholes?`,
    steps: [`${w} wholes = ${w * d}/${d}`, `Add the extra ${n}/${d}.`, `${w * d} + ${n} = ${top}, so ${top}/${d}`],
  };
}

function orderFractions(rng: Rng): Draft {
  const values = until(() => shuffled(rng, EASY).slice(0, 4), (list) => new Set(list.map(([, y]) => y)).size >= 3);
  return {
    kind: 'order',
    prompt: 'Put these fractions in order, smallest first.',
    items: asItems(values),
    hint: 'Compare each one with a half first.',
    steps: ['Sort them into less than a half and more than a half.', 'Use a common denominator for the close ones.', inOrder(values)],
  };
}

function simplest(rng: Rng): Draft {
  const [n, d] = until(() => pick(rng, [...EASY, [1, 6], [1, 8], [7, 8], [3, 10], [9, 10], [4, 7], [2, 9], [5, 12]] as Part[]), ([a]) => a > 0);
  const k = pick(rng, [4, 6, 8, 9, 10, 12].filter((v) => v * d <= 96));
  const [top, bottom] = [n * k, d * k];
  const part = [2, 3, 5].find((p) => k % p === 0)!;
  const answer = `${n}/${d}`;
  return {
    kind: 'text',
    prompt: `Write ${top}/${bottom} in its simplest form.`,
    answer,
    wrong: wrongOnes(answer, [
      [`${top / part}/${bottom / part}`, `That is equal, but you can still divide the top and bottom by ${k / part}.`],
      [`${n}/${bottom}`, 'Divide the top and the bottom by the same number.'],
      [`${n + 1}/${d}`, `${bottom} ÷ ${k} = ${d} is right. Now check ${top} ÷ ${k}.`],
      [`${n}/${d + 1}`, `${top} ÷ ${k} = ${n} is right. Now check ${bottom} ÷ ${k}.`],
    ]),
    hint: `What is the biggest number that goes into both ${top} and ${bottom}?`,
    steps: [`${k} goes into both ${top} and ${bottom}.`, `${top} ÷ ${k} = ${n} and ${bottom} ÷ ${k} = ${d}`, `The simplest form is ${answer}`],
  };
}

export const equivalent: Skill = {
  id: 'equivalent', name: 'Matching fractions', strand: 'Number',
  levels: [
    { year: 4, make: sameTopOrBottom, idea: 'If the bottoms match, count the pieces. If the tops match, a bigger bottom means smaller pieces.' },
    { year: 5, make: matching, idea: 'You can cut the same amount into more pieces. If there are twice as many pieces, you need twice as many of them.' },
    { year: 5, make: wholesAndParts, idea: 'Cut every whole into the same size pieces. Then count up all the pieces you have.' },
    { year: 6, make: orderFractions, idea: 'Half is a good one to check against first. Then give the close ones the same bottom number.' },
    { year: 7, make: simplest, idea: 'Divide the top and the bottom by the same number. Keep going until nothing else goes into both.' },
  ],
};

function onePart(rng: Rng): Draft {
  const d = int(rng, 3, 9);
  const part = int(rng, 3, 12);
  const total = part * d;
  return {
    kind: 'number',
    prompt: `1/${d} of ${total}`,
    answer: rat(part),
    mistakes: [slip(total - d, `Share ${total} into ${d} equal parts instead of taking away.`), slip(total - part, 'That is what is left over.')],
    hint: `Share ${total} into ${d} equal parts.`,
    steps: [`Cut ${total} into ${d} equal parts.`, `You need one of them.`, `${total} ÷ ${d} = ${part}`],
    picture: { type: 'bar', parts: d, shaded: 1, label: `${total}` },
  };
}

const manyParts = (kinds: readonly Part[]) => (rng: Rng): Draft => {
  const [n, d] = pick(rng, kinds);
  const part = int(rng, 3, n > d ? 9 : 12);
  const total = part * d;
  return {
    kind: 'number',
    prompt: `${n}/${d} of ${total}`,
    answer: rat(n * part),
    mistakes: [slip(part, `That is 1/${d}. You need ${n} of those.`), slip(Math.abs(total - n * part), n > d ? `That is just the extra bit past ${total}.` : 'That is the part that is left.'), ...(n > d ? [slip(total, `${n}/${d} is more than one whole, so it is more than ${total}.`)] : [])].filter(({ value }) => !same(value, rat(n * part))),
    hint: `Share ${total} into ${d} equal parts.`,
    steps: [`One part: ${total} ÷ ${d} = ${part}`, `You need ${n} parts.`, `${part} × ${n} = ${n * part}`],
    ...(n < d ? { picture: { type: 'bar', parts: d, shaded: n, label: `${total}` } } : {}),
  };
};

function wholeFromPart(rng: Rng): Draft {
  const [n, d] = pick(rng, EASY.filter(([x]) => x > 1));
  const part = int(rng, 3, 12);
  const total = part * d;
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

const TOPS = 'Find one part first by sharing by the bottom number. Then times it by the top number.';

export const fractionOf: Skill = {
  id: 'fraction-of', name: 'Fraction of an amount', strand: 'Number',
  levels: [
    { year: 4, make: onePart, idea: 'The bottom of the fraction tells you how many equal parts to make. Share it out and take one part.' },
    { year: 5, make: manyParts(EASY.filter(([n]) => n > 1)), idea: TOPS },
    { year: 5, make: wholeFromPart, idea: 'Work out how big one part is first. Then you can build the whole thing back up.' },
    { year: 7, make: manyParts([[3, 2], [4, 3], [5, 3], [5, 4], [7, 4], [6, 5], [8, 5], [7, 6]]), idea: 'When the top is bigger than the bottom, the answer is more than you started with. Find one part, then times it.' },
  ],
};

const simplified = (top: number, bottom: number): string => {
  const tidy = fraction(rat(top, bottom));
  return `${top}/${bottom}${tidy === `${top}/${bottom}` ? '' : ` = ${tidy}`}`;
};

function samePieces(rng: Rng): Draft {
  const d = pick(rng, [5, 7, 8, 9, 10, 11, 12]);
  const plus = rng() < 0.65;
  const [a, b] = until(() => [int(rng, 1, d - 1), int(rng, 1, d - 1)] as const, ([x, y]) => (plus ? x + y !== d : x - y > 0) && x !== y);
  const top = plus ? a + b : a - b;
  return {
    kind: 'number',
    prompt: `${a}/${d} ${plus ? '+' : '-'} ${b}/${d}`,
    answer: rat(top, d),
    format: 'fraction',
    mistakes: (plus
      ? [slip(rat(a + b, 2 * d), 'Only add the tops. The size of the pieces stays the same.'), slip(rat(a * b, d), 'Add the tops, do not multiply them.')]
      : [slip(rat(a + b, d), 'That is adding. This one is taking away.'), slip(top, `The pieces are still the same size, so keep the ${d} on the bottom.`)]
    ).filter(({ value }) => !same(value, rat(top, d))),
    hint: 'The pieces are the same size, so just count them.',
    steps: [`Both are made of pieces of size 1/${d}.`, `Count the pieces: ${a} ${plus ? '+' : '-'} ${b} = ${top}`, simplified(top, d)],
    ...(top < d ? { picture: { type: 'bar', parts: d, shaded: top } } : {}),
  };
}

function relatedPieces(rng: Rng): Draft {
  const [b, k] = pick(rng, [[2, 2], [2, 3], [2, 4], [2, 5], [3, 2], [3, 3], [4, 2], [4, 3], [5, 2], [3, 4], [6, 2]] as const);
  const d = b * k;
  const a = until(() => int(rng, 1, b - 1), (n) => hcf(n, b) === 1);
  const c = until(() => int(rng, 1, d - 1), (n) => hcf(n, d) === 1);
  const x = a * k;
  const plus = flip(rng) || x <= c;
  const top = plus ? x + c : x - c;
  return {
    kind: 'number',
    prompt: `${a}/${b} ${plus ? '+' : '-'} ${c}/${d}`,
    answer: rat(top, d),
    format: 'fraction',
    mistakes: [slip(plus ? rat(a + c, b + d) : rat(Math.abs(a - c), d - b), 'The pieces are different sizes. Make the bottoms match first.'), ...(plus ? [slip(rat(a + c, d), `You changed the bottom to ${d}, but the top needs to change too.`)] : [])].filter(({ value }) => !same(value, rat(top, d))),
    hint: `Change ${a}/${b} so its bottom number is ${d} too.`,
    steps: [`${b} × ${k} = ${d}, so do the same to the top.`, `${a}/${b} = ${x}/${d}`, `${x}/${d} ${plus ? '+' : '-'} ${c}/${d} = ${simplified(top, d)}`],
  };
}

function differentPieces(rng: Rng): Draft {
  const [[a, b], [c, d]] = until(() => [pick(rng, EASY), pick(rng, EASY)] as const, ([p, q]) => p[1] % q[1] !== 0 && q[1] % p[1] !== 0 && (p[1] * q[1]) / hcf(p[1], q[1]) <= 24);
  const l = (b * d) / hcf(b, d);
  const plus = flip(rng) || a * d <= c * b;
  const answer = plus ? add(rat(a, b), rat(c, d)) : sub(rat(a, b), rat(c, d));
  const x = (a * l) / b;
  const y = (c * l) / d;
  return {
    kind: 'number',
    prompt: `${a}/${b} ${plus ? '+' : '-'} ${c}/${d}`,
    answer,
    format: 'fraction',
    mistakes: [slip(plus ? rat(a + c, b + d) : rat(Math.abs(a - c), Math.max(1, Math.abs(b - d))), 'The pieces are different sizes. Make the bottoms match first.'), ...(plus ? [slip(rat(a + c, l), `You changed the bottoms to ${l}, but the tops need to change too.`)] : [])].filter(({ value }) => !same(value, answer)),
    hint: `Find a number that both ${b} and ${d} go into.`,
    steps: [`Both go into ${l}.`, `${a}/${b} = ${x}/${l} and ${c}/${d} = ${y}/${l}`, `${x}/${l} ${plus ? '+' : '-'} ${y}/${l} = ${simplified(plus ? x + y : x - y, l)}`],
  };
}

const timesOrDivide = (multiply: boolean) => (rng: Rng): Draft => {
  const [a, b] = pick(rng, EASY);
  const [c, d] = until(() => pick(rng, EASY), ([x, y]) => x !== a || y !== b);
  const right = multiply ? rat(a * c, b * d) : rat(a * d, b * c);
  return {
    kind: 'number',
    prompt: `${a}/${b} ${multiply ? '×' : '÷'} ${c}/${d}`,
    answer: right,
    format: 'fraction',
    mistakes: [slip(multiply ? rat(a * d, b * c) : rat(a * c, b * d), multiply ? 'You flipped a fraction. That is only for dividing.' : 'To divide, flip the second fraction and then multiply.'), slip(multiply ? rat(a * d + c * b, b * d) : rat(b * c, a * d), multiply ? 'That is adding. For times, multiply the tops and multiply the bottoms.' : 'You flipped the first fraction. Flip the second one.')].filter(({ value }) => !same(value, right)),
    hint: multiply ? 'Multiply the tops, then multiply the bottoms.' : 'Dividing by a fraction is the same as multiplying by its flip.',
    steps: multiply
      ? [`Tops: ${a} × ${c} = ${a * c}`, `Bottoms: ${b} × ${d} = ${b * d}`, simplified(a * c, b * d)]
      : [`Flip the second fraction: ${d}/${c}`, `${a}/${b} × ${d}/${c} = ${a * d}/${b * c}`, `The answer is ${fraction(right)}`],
  };
};

export const fractionSums: Skill = {
  id: 'fraction-sums', name: 'Fraction sums', strand: 'Number',
  levels: [
    { year: 4, make: samePieces, idea: 'If the bottom numbers match, all the pieces are the same size. So you just count the pieces on top.' },
    { year: 5, make: relatedPieces, idea: 'One bottom goes into the other. Cut the bigger pieces up until they match, then count them.' },
    { year: 7, make: differentPieces, idea: 'You can only count pieces that are the same size. Make the bottoms match first, then add or take away the tops.' },
    { year: 8, make: timesOrDivide(true), idea: 'To times fractions, times the tops together, then times the bottoms together.' },
    { year: 9, make: timesOrDivide(false), idea: 'To divide by a fraction, turn the second one upside down. Then times them instead.' },
  ],
};

function percentWorking(p: number, base: number): [string, string] {
  const part = decimal(rat(base * p, 100));
  if (p === 50) return ['50% is a half.', `${base} ÷ 2 = ${part}`];
  if (p === 25) return ['25% is a quarter.', `${base} ÷ 4 = ${part}`];
  if (p === 75) return [`50% is ${base / 2} and 25% is ${base / 4}`, `${base / 2} + ${base / 4} = ${part}`];
  if (p === 10) return ['10% is one tenth.', `${base} ÷ 10 = ${part}`];
  if (p === 1) return ['1% is one hundredth.', `${base} ÷ 100 = ${part}`];
  const ten = base / 10;
  if (p === 5) return [`10% is ${ten}`, `Halve it: ${part}`];
  if (p % 10 === 0) return [`10% is ${ten}`, `${ten} × ${p / 10} = ${part}`];
  return [`10% is ${ten} and 5% is ${decimal(rat(base, 20))}`, `${ten * Math.floor(p / 10)} + ${decimal(rat(base, 20))} = ${part}`];
}

const percentHint = (p: number, base: number): string =>
  ({ 50: '50% means a half.', 25: '25% means a quarter. Halve it, then halve it again.', 10: '10% means one tenth.', 75: '75% means a half and a quarter together.', 5: 'Find 10% first, then halve it.', 1: '1% means one hundredth.' })[p] ?? `Find 10% first. That is ${base / 10}.`;

const fits = (p: number, base: number): boolean => (base * p) % 100 === 0 && base !== 100 && base !== p && (p % 25 !== 0 || base % 4 === 0) && (p % 10 !== 5 || p % 25 === 0 || base % 20 === 0);

const percentOf = (kinds: readonly number[]) => (rng: Rng): Draft => {
  const p = pick(rng, kinds);
  const base = until(() => (p === 1 ? int(rng, 2, 12) * 100 : int(rng, 2, 24) * 10), (b) => fits(p, b));
  const part = (base * p) / 100;
  return {
    kind: 'number',
    prompt: `${p}% of ${base}`,
    answer: rat(part),
    mistakes: [slip(rat(base, p === 1 ? 10 : p), p === 1 ? 'That is 10%.' : `Dividing by ${p} only works for 10%.`), slip(base - part, `That is what is left after taking ${p}% away.`), slip(rat(base, 10), 'That is 10%.')].filter(({ value }) => !same(value, rat(part))),
    hint: percentHint(p, base),
    steps: [...percentWorking(p, base), `So ${p}% of ${base} is ${part}`],
  };
};

function wholeFromPercent(rng: Rng): Draft {
  const p = pick(rng, [10, 20, 25, 50]);
  const part = int(rng, 3, p === 50 ? 40 : 15);
  const k = 100 / p;
  return {
    kind: 'number',
    prompt: `${p}% of a number is ${part}. What is the number?`,
    answer: rat(part * k),
    mistakes: [slip(rat(part * p, 100), `That is ${p}% of ${part}. The number you want is bigger than ${part}.`), slip(part * (k === 10 ? 5 : 10), k === 10 ? 'That would be right for 20%.' : 'That would be right for 10%.'), slip(part + p, `${p}% is not the same as ${p}.`)],
    hint: `How many lots of ${p}% make 100%?`,
    steps: [`${k} lots of ${p}% make 100%.`, `So you need ${k} lots of ${part}.`, `${part} × ${k} = ${part * k}`],
  };
}

const priceChange = (offOnly: boolean) => (rng: Rng, story: Story): Draft => {
  const up = !offOnly && flip(rng);
  const p = pick(rng, offOnly ? [10, 20, 25, 50] : [5, 15, 30, 35, 40, 60, 75, 80]);
  const base = until(() => int(rng, 2, 20) * 10, (b) => fits(p, b));
  const part = (base * p) / 100;
  const answer = up ? base + part : base - part;
  return {
    kind: 'number',
    prompt: up ? `A ${story.dearer} costs $${base}. The price goes up by ${p}%. What is the new price?` : `A ${story.cheaper} costs $${base}. It is ${p}% off. What do you pay?`,
    answer: rat(answer),
    mistakes: [slip(part, 'That is only the change. Now use it to find the new price.'), slip(up ? base + p : base - p, `${p}% is not the same as $${p}.`), slip(up ? base - part : base + part, up ? 'The price went up, not down.' : 'The price went down, not up.')].filter(({ value }) => value.n > 0 && !same(value, rat(answer))),
    unit: '$',
    hint: `First find ${p}% of $${base}.`,
    steps: [...percentWorking(p, base), `$${base} ${up ? '+' : '-'} $${part} = $${answer}`],
  };
};

function percentChange(rng: Rng): Draft {
  const [from, p] = until(() => [int(rng, 2, 20) * 10, pick(rng, [10, 20, 25, 30, 40, 50, 60, 75])] as const, ([b, q]) => fits(q, b));
  const up = flip(rng);
  const gap = (from * p) / 100;
  const to = up ? from + gap : from - gap;
  const wrongBase = rat(gap * 100, to);
  return {
    kind: 'number',
    prompt: `A price goes ${up ? 'up' : 'down'} from $${from} to $${to}. What is the percentage change?`,
    answer: rat(p),
    unit: '%',
    mistakes: [...(1000 % wrongBase.d === 0 ? [slip(wrongBase, `Compare the change with the price you started with, $${from}.`)] : []), slip(gap, `The price changed by $${gap}. Now turn that into a percentage of $${from}.`), slip(up ? 100 + p : 100 - p, 'That is the new price as a percentage of the old one. How much did it change?')].filter(({ value }) => !same(value, rat(p))),
    hint: `How much did it change by? What part of $${from} is that?`,
    steps: [`The change is $${gap}.`, `${gap}/${from} = ${fraction(rat(gap, from))}`, `As a percentage that is ${p}%`],
  };
}

export const percent: Skill = {
  id: 'percent', name: 'Percentages', strand: 'Number',
  levels: [
    { year: 5, make: percentOf([10, 25, 50]), idea: 'Per cent means out of a hundred. 50% is a half, 25% is a quarter and 10% is a tenth.' },
    { year: 6, make: percentOf([1, 20, 75]), idea: 'Build it from ones you know. 20% is two lots of 10%, and 75% is a half and a quarter.' },
    { year: 6, make: wholeFromPercent, idea: 'The whole amount is always 100%. Work out how many of your part fit into it.' },
    { year: 7, make: percentOf([5, 15, 30, 35, 40, 60, 80]), idea: 'Find 10% first by dividing by 10. You can build almost any other percentage from that.' },
    { year: 7, make: priceChange(true), idea: 'Find out how much comes off first. Then take that away from the price.' },
    { year: 9, make: priceChange(false), idea: 'First work out how much the price changes. Then add it on or take it off.' },
    { year: 10, make: percentChange, idea: 'Find how much it changed, then compare that with where it started. Turn that fraction into a percentage.' },
  ],
};

function tenthsAsDecimal(rng: Rng): Draft {
  const n = pick(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const toDecimal = flip(rng);
  const value = rat(n, 10);
  return toDecimal
    ? {
        kind: 'number', prompt: `Write ${n}/10 as a decimal.`, answer: value,
        mistakes: [slip(rat(n, 100), `That is ${n} hundredths.`), slip(n, `That is ${n} whole ones. It should be smaller than 1.`), slip(add(value, rat(1)), 'There are no whole ones here.')],
        hint: 'The first place after the point is for tenths.',
        steps: [`${n}/10 means ${n} tenth${plural(n)}.`, 'Tenths go just after the decimal point.', `${n}/10 = ${decimal(value)}`],
      }
    : {
        kind: 'text', prompt: `Which fraction is the same as ${decimal(value)}?`, answer: `${n}/10`,
        wrong: wrongOnes(`${n}/10`, [[`${n}/100`, `That is ${decimal(rat(n, 100))}.`], n === 1 ? ['1/2', 'That is 0.5.'] : [`1/${n}`, `The ${n} counts the tenths, so it goes on the top.`], [`10/${n}`, 'That is upside down. It is bigger than 1.'], [`${n % 9 + 1}/10`, `That is ${decimal(rat(n % 9 + 1, 10))}.`]]),
        hint: `How many tenths are in ${decimal(value)}?`,
        steps: ['The first place after the point is for tenths.', `${decimal(value)} has ${n} tenth${plural(n)}.`, `${decimal(value)} = ${n}/10`],
      };
}

function hundredths(rng: Rng): Draft {
  const n = until(() => int(rng, 3, 97), (v) => v % 10 !== 0);
  const value = rat(n, 100);
  const kind = pick(rng, ['percent', 'decimal', 'back'] as const);
  if (kind === 'percent') {
    const from = flip(rng) ? `${n}/100` : decimal(value);
    return {
      kind: 'number', prompt: `Write ${from} as a percentage.`, answer: rat(n), unit: '%',
      mistakes: [slip(rat(n, 10), 'Per cent means out of 100, not out of 10.'), slip(value, 'That is a decimal. How many out of 100 is it?'), slip(n * 10, 'Per cent means out of 100, not out of 1000.')],
      hint: 'Per cent means out of 100.',
      steps: ['Per cent means out of 100.', `${from} is ${n} out of 100.`, `So it is ${n}%`],
    };
  }
  const from = kind === 'decimal' ? `${n}/100` : `${n}%`;
  return {
    kind: 'number', prompt: `Write ${from} as a decimal.`, answer: value,
    mistakes: [slip(rat(n, 10), `${n} hundredths needs two places after the point.`), slip(n, `That is ${n} whole ones. It should be smaller than 1.`), slip(rat(n, 1000), 'That is one place too far.')],
    hint: `How many hundredths is ${from}?`,
    steps: [`${from} is ${n} hundredths.`, 'Hundredths fill two places after the point.', `${from} = ${decimal(value)}`],
  };
}

const EVERYDAY: readonly Part[] = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [3, 10], [7, 10], [9, 10]];
const HARDER: readonly Part[] = [[1, 8], [3, 8], [5, 8], [7, 8], [1, 20], [3, 20], [7, 20], [9, 20], [2, 25], [4, 25], [11, 50], [13, 20]];

const fromFraction = (kinds: readonly Part[]) => (rng: Rng): Draft => {
  const [n, d] = pick(rng, kinds);
  const value = rat(n, d);
  const asPercent = flip(rng);
  const of = asPercent ? rat(n * 100, d) : value;
  const flipped = rat(n * 10 + d, 100);
  const k = 100 % d === 0 ? 100 / d : 1000 / d;
  return {
    kind: 'number',
    prompt: `Write ${n}/${d} as a ${asPercent ? 'percentage' : 'decimal'}.`,
    answer: of,
    ...(asPercent ? { unit: '%' } : {}),
    mistakes: [slip(asPercent ? n * 10 + d : flipped, 'The top and bottom are not the digits of the answer.'), slip(asPercent ? d : rat(d, 10), `The ${d} tells you how many equal parts there are.`), slip(asPercent ? rat(100, d) : rat(1, d), `That is 1/${d}. You need ${n} of them.`)].filter(({ value: v }) => !same(v, of)),
    hint: `Turn it into a fraction with ${100 % d === 0 ? 100 : 1000} on the bottom.`,
    steps: [`${d} × ${k} = ${d * k}, so do the same to the top.`, `${n}/${d} = ${n * k}/${d * k}`, `That is ${decimal(of)}${asPercent ? '%' : ''}`],
  };
};

function backToFraction(rng: Rng): Draft {
  if (flip(rng)) return fromFraction(HARDER)(rng);
  const [n, d] = pick(rng, [...EVERYDAY, ...HARDER].filter(([, b]) => 100 % b === 0 && b !== 10 && b !== 2));
  const value = rat(n, d);
  const from = flip(rng) ? decimal(value) : `${decimal(rat(n * 100, d))}%`;
  const hundred = (n * 100) / d;
  const answer = `${n}/${d}`;
  return {
    kind: 'text',
    prompt: `Write ${from} as a fraction in its simplest form.`,
    answer,
    wrong: wrongOnes(answer, [
      [`${hundred}/100`, `That is equal, but you can still divide the top and bottom by ${100 / d}.`],
      [`${hundred}/10`, `${from} is ${hundred} hundredths, not tenths.`],
      [`1/${hundred}`, `The ${hundred} counts the hundredths, so it goes on the top.`],
      [`${n + 1}/${d}`, `That is ${decimal(rat(n + 1, d))}.`],
      [`${n}/${d + 5}`, `Check ${100} ÷ ${100 / d}.`],
    ]),
    hint: `Start with ${hundred} hundredths. What goes into both ${hundred} and 100?`,
    steps: [`${from} is ${hundred}/100.`, `Divide the top and bottom by ${100 / d}.`, `${hundred}/100 = ${answer}`],
  };
}

function orderMixed(rng: Rng): Draft {
  const values = until(() => shuffled(rng, EVERYDAY).slice(0, 4), (list) => new Set(list.map(([a, b]) => a / b)).size === 4);
  const forms = shuffled(rng, ['fraction', 'decimal', 'percent', pick(rng, ['fraction', 'decimal', 'percent'])]);
  const items = values.map(([a, b], i) => ({ label: forms[i] === 'fraction' ? `${a}/${b}` : forms[i] === 'decimal' ? decimal(rat(a, b)) : `${decimal(rat(a * 100, b))}%`, value: rat(a, b) }));
  return {
    kind: 'order',
    prompt: 'Put these in order, smallest first.',
    items,
    hint: 'Turn them all into percentages first.',
    steps: ['Turn each one into a percentage.', items.map(({ label, value }) => `${label} is ${decimal(rat(value.n * 100, value.d))}%`).join(', '), [...items].sort((x, y) => compare(x.value, y.value)).map(({ label }) => label).join(', ')],
  };
}

function percentOfAnother(rng: Rng): Draft {
  const [whole, p] = until(() => [pick(rng, [20, 25, 40, 50, 60, 80, 120, 150, 200, 300]), int(rng, 1, 19) * 5] as const, ([w, q]) => (w * q) % 100 === 0 && w !== q && (w * q) / 100 !== q);
  const part = (whole * p) / 100;
  return {
    kind: 'number',
    prompt: `What percentage of ${whole} is ${part}?`,
    answer: rat(p),
    unit: '%',
    mistakes: [slip(part, `${part} is the amount. How many out of 100 is that?`), slip(100 - p, 'That is the percentage left over.'), slip(rat(part, 10), `Compare ${part} with ${whole}.`)].filter(({ value }) => !same(value, rat(p))),
    hint: `What is 10% of ${whole}?`,
    steps: [`Write it as a fraction: ${part}/${whole}`, `${part}/${whole} = ${p}/100`, `So it is ${p}%`],
  };
}

export const swap: Skill = {
  id: 'swap', name: 'Fractions, decimals and percentages', strand: 'Number',
  levels: [
    { year: 4, make: tenthsAsDecimal, idea: 'Decimals are another way to write fractions. The first place after the point counts the tenths.' },
    { year: 5, make: hundredths, idea: 'Per cent means out of a hundred. So 37%, 37/100 and 0.37 are all the same amount.' },
    { year: 6, make: (rng) => oneDraw(rng, [() => fromFraction(EVERYDAY)(rng), () => fromFraction(EVERYDAY)(rng), () => orderMixed(rng)]), idea: [[/order/, 'It’s hard to compare them when they look different. Turn them all into percentages first.'], [/./, 'Make the bottom number 100. Then the top tells you the percentage, and the hundredths.']] },
    { year: 7, make: backToFraction, idea: [[/simplest/, 'Write it as a number of hundredths. Then divide the top and bottom by the same number until you can’t.'], [/./, 'Make the bottom number 100 or 1000. Then you can read the decimal straight off the top.']] },
    { year: 9, make: percentOfAnother, idea: 'Put the part over the whole to make a fraction. Then turn it into something out of a hundred.' },
  ],
};

const recipe = (a: readonly [number, number], b: readonly [number, number]) => (rng: Rng, story: Story): Draft => {
  const [x, y] = until(() => [int(rng, ...a), int(rng, ...b)] as const, ([p, q]) => p !== q && hcf(p, q) === 1);
  const k = int(rng, 3, 9);
  const { what, unit, first, second } = story.recipe;
  return {
    kind: 'number',
    prompt: `${what} uses ${x} ${unit}${plural(x)} of ${first} for every ${y} ${unit}s of ${second}. How many ${unit}s of ${second} go with ${x * k} ${unit}s of ${first}?`,
    answer: rat(y * k),
    mistakes: [slip(Math.abs(x * k + y - x), 'You added the same amount to both. A recipe has to be multiplied.'), slip(x > 1 ? x * k * y : x * k + y, x > 1 ? `Find how many times bigger ${x * k} is than ${x}.` : `There are ${y} for every one, so multiply.`)].filter(({ value }) => !same(value, rat(y * k))),
    hint: `How many times bigger is ${x * k} than ${x}?`,
    steps: [`${x * k} ÷ ${x} = ${k}, so the recipe is ${k} times bigger.`, `Do the same to the ${second}.`, `${y} × ${k} = ${y * k}`],
    picture: { type: 'ratio', parts: [x, y], each: `${k}` },
  };
};

function shareInRatio(rng: Rng, story: Story): Draft {
  const [a, b] = until<[number, number]>(() => [int(rng, 1, 5), int(rng, 2, 7)], ([x, y]) => x !== y && hcf(x, y) === 1);
  const k = int(rng, 3, 9);
  const total = (a + b) * k;
  const askB = flip(rng);
  const [mine, theirs] = askB ? [b, a] : [a, b];
  const [who, other] = askB ? ['Mira', 'Kai'] : ['Kai', 'Mira'];
  return {
    kind: 'number',
    prompt: `Share ${total} ${story.share} between Kai and Mira in the ratio ${a}:${b}. How many does ${who} get?`,
    answer: rat(mine * k),
    mistakes: [slip(theirs * k, `That is ${other}’s share. Check the order of the ratio.`), slip(k, 'That is the size of one part.'), slip(rat(total, mine), `Divide by all ${a + b} parts, not just ${mine}.`)].filter(({ value }) => !same(value, rat(mine * k))),
    hint: `How many parts are there altogether? ${a} + ${b}`,
    steps: [`${a} + ${b} = ${a + b} parts altogether`, `One part: ${total} ÷ ${a + b} = ${k}`, `${who} gets ${mine} part${plural(mine)}: ${k} × ${mine} = ${mine * k}`],
    picture: { type: 'ratio', parts: [a, b], each: `${k}` },
  };
}

function ratioGap(rng: Rng, story: Story): Draft {
  const [a, b] = until<[number, number]>(() => [int(rng, 1, 5), int(rng, 2, 7)], ([x, y]) => x !== y && hcf(x, y) === 1);
  const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
  const k = int(rng, 3, 9);
  const gap = (hi - lo) * k;
  const { first, second, items } = story.two;
  return {
    kind: 'number',
    prompt: `${first} and ${second} ${items} are in the ratio ${hi}:${lo}. There are ${gap} more ${first.toLowerCase()} than ${second}. How many ${items} are there altogether?`,
    answer: rat((hi + lo) * k),
    mistakes: [slip(hi * k, `That is just the ${first.toLowerCase()} ${items}.`), slip(rat(gap, hi + lo), `The ${gap} is the difference between them, not the total.`), slip(gap * (hi + lo), `First find what one part is worth: ${gap} is ${hi - lo} part${plural(hi - lo)}.`)].filter(({ value }) => !same(value, rat((hi + lo) * k))),
    hint: `How many parts is the difference? ${hi} - ${lo}`,
    steps: [`The difference is ${hi - lo} part${plural(hi - lo)}, and that is ${gap}.`, `One part = ${k}`, `Altogether ${hi + lo} parts: ${hi + lo} × ${k} = ${(hi + lo) * k}`],
    picture: { type: 'ratio', parts: [hi, lo], each: `${k}` },
  };
}

function simplifyRatio(rng: Rng): Draft {
  const [a, b] = until<[number, number]>(() => [int(rng, 1, 7), int(rng, 1, 7)], ([x, y]) => x !== y && hcf(x, y) === 1);
  const k = pick(rng, [4, 6, 8, 9, 10, 12]);
  const part = [2, 3, 5].find((p) => k % p === 0)!;
  const answer = `${a}:${b}`;
  return {
    kind: 'text',
    prompt: `Write the ratio ${a * k}:${b * k} in its simplest form.`,
    answer,
    wrong: wrongOnes(answer, [
      [`${(a * k) / part}:${(b * k) / part}`, `That is equal, but you can still divide both sides by ${k / part}.`],
      [`${b}:${a}`, 'The order matters. Keep the first number first.'],
      [`${a}:${b * k}`, 'Divide both sides by the same number.'],
    ]),
    hint: `What is the biggest number that goes into both ${a * k} and ${b * k}?`,
    steps: [`${k} goes into both sides.`, `${a * k} ÷ ${k} = ${a} and ${b * k} ÷ ${k} = ${b}`, `The simplest form is ${answer}`],
  };
}

const RECIPE = 'A recipe always keeps the same balance. If you times one thing, you have to times the other by the same.';

export const ratio: Skill = {
  id: 'ratio', name: 'Ratio and recipes', strand: 'Number',
  levels: [
    { year: 4, make: recipe([1, 1], [2, 6]), idea: RECIPE },
    { year: 7, make: recipe([2, 5], [2, 7]), idea: RECIPE },
    { year: 8, make: shareInRatio, idea: 'Add up all the parts, then share the total between them. Once you know one part, the rest is easy.' },
    { year: 9, make: simplifyRatio, idea: 'A ratio works like a fraction. Divide both sides by the same number until you can’t go any further.' },
    { year: 9, make: ratioGap, idea: 'Work out what one part is worth. Then you can find anything else you need.' },
  ],
};

const coins = (kinds: readonly number[], most: number) => (rng: Rng): Draft => {
  const inDollars = kinds[0]! >= 100;
  const scale = inDollars ? 100 : 1;
  const cents = until(() => Array.from({ length: int(rng, 2, most) }, () => pick(rng, kinds)).sort((a, b) => b - a), (list) => new Set(list).size > 1 && (inDollars || list.reduce((x, y) => x + y, 0) < 100));
  const running = cents.map((_, i) => cents.slice(0, i + 1).reduce((x, y) => x + y, 0) / scale);
  const total = running.at(-1)!;
  const say = (v: number): string => (inDollars ? `$${v}` : `${v}c`);
  return {
    kind: 'number',
    prompt: 'How much money is this?',
    answer: rat(total),
    unit: inDollars ? '$' : 'c',
    mistakes: [slip(cents.length, 'That is how many coins there are. Look at the number on each coin.'), slip(running.at(-2)!, 'One coin was missed.'), slip(total + cents[0]! / scale, 'One coin was counted twice.')],
    hint: 'Start with the biggest coins.',
    steps: [`Start with the biggest coin: ${say(running[0]!)}`, 'Add the coins one at a time.', running.map(say).join(', ')],
    picture: { type: 'coins', cents },
  };
};

function wholeDollars(rng: Rng, story: Story): Draft {
  const [first, second] = until(() => [pick(rng, story.goods), pick(rng, story.goods)] as const, ([x, y]) => x[0] !== y[0]);
  const [a, b] = until(() => [int(rng, first[1], first[2]) + int(rng, 0, 12), int(rng, second[1], second[2]) + int(rng, 0, 12)] as const, ([x, y]) => x !== y);
  const total = a + b;
  const paid = total < 20 ? 20 : 50;
  return {
    kind: 'number',
    prompt: `A ${first[0]} costs $${a} and a ${second[0]} costs $${b}. You pay with $${paid}. How much change do you get?`,
    answer: rat(paid - total),
    unit: '$',
    mistakes: [slip(total, 'That is what they cost. How much is left over?'), slip(paid - a, `Do not forget the ${second[0]}.`), slip(paid - total + 10, 'Check the tens again.')],
    hint: 'Add the two prices first.',
    steps: [`$${a} + $${b} = $${total}`, `Take that away from $${paid}.`, `$${paid} - $${total} = $${paid - total}`],
  };
}

function change(rng: Rng, story: Story): Draft {
  const [item, lo, hi] = pick(rng, story.goods);
  const price = int(rng, lo, hi) * 100 + pick(rng, [50, 20, 80, 30, 90]);
  const paid = price < 500 && flip(rng) ? 500 : pick(rng, [1000, 2000]);
  const left = paid - price;
  const whole = Math.ceil(price / 100);
  const cents = `$${(price / 100).toFixed(2)}`;
  return {
    kind: 'number',
    prompt: `A ${item} costs ${cents}. You pay with $${paid / 100}. How much change do you get?`,
    answer: rat(left, 100),
    unit: '$',
    mistakes: [slip(rat(paid + price, 100), 'Change is what is left, so take away.'), slip(rat(left + 100, 100), `Count up from ${cents} again. One dollar too many.`), slip(rat(price, 100), 'That is the price. How much is left over?')].filter(({ value }) => !same(value, rat(left, 100))),
    hint: `Count up from ${cents} to $${paid / 100}.`,
    steps: [`${cents} to $${whole} is ${whole * 100 - price}c.`, `$${whole} to $${paid / 100} is $${paid / 100 - whole}.`, `The change is $${(left / 100).toFixed(2)}`],
  };
}

export const money: Skill = {
  id: 'money', name: 'Money', strand: 'Number',
  levels: [
    { year: 1, make: coins([100, 200], 5), idea: 'Every coin has a number on it, so read that instead of counting coins. Start with the biggest one.' },
    { year: 2, make: coins([10, 20, 50], 4), idea: 'Start with the biggest coins and keep adding. The numbers get easier as you go.' },
    { year: 4, make: wholeDollars, idea: 'Find out what it all costs first. The change is what is left from the money you gave.' },
    { year: 5, make: change, idea: 'To find the change, count up from the price to the money you gave. Go to the next dollar first.' },
  ],
};

function withGst(rng: Rng, story: Story): Draft {
  const base = int(rng, 2, 15) * 20;
  const tax = (base * 15) / 100;
  const total = base + tax;
  return {
    kind: 'number',
    prompt: `A ${pick(rng, [story.dearer, story.cheaper])} costs $${base} before GST. GST is 15%. What is the price with GST?`,
    answer: rat(total),
    unit: '$',
    mistakes: [slip(tax, 'That is only the GST. Add it to the price.'), slip(base + 15, '15% is not the same as $15.'), slip(base + base / 10, 'That is only 10% more. GST is 15%.')].filter(({ value }) => !same(value, rat(total))),
    hint: '15% is 10% and 5% together.',
    steps: [`10% is $${base / 10} and 5% is $${base / 20}.`, `The GST is $${tax}.`, `$${base} + $${tax} = $${total}`],
  };
}

function simpleInterest(rng: Rng): Draft {
  const [saved, p, years] = until(() => [int(rng, 1, 10) * 100, pick(rng, [2, 3, 4, 5, 10]), int(rng, 2, 5)] as const, ([, q, y]) => q !== y);
  const each = (saved * p) / 100;
  return {
    kind: 'number',
    prompt: `You save $${saved}. The bank pays ${p}% simple interest each year. How much interest do you get in ${years} years?`,
    answer: rat(each * years),
    unit: '$',
    mistakes: [slip(each, `That is one year. There are ${years}.`), slip(saved + each * years, 'That is your savings and the interest. Just give the interest.'), slip(p * years, `${p}% is not the same as $${p}.`)].filter(({ value }) => !same(value, rat(each * years))),
    hint: `How much is ${p}% of $${saved}?`,
    steps: [`1% of $${saved} is $${saved / 100}, so ${p}% is $${each}.`, `You get that every year for ${years} years.`, `$${each} × ${years} = $${each * years}`],
  };
}

function compoundInterest(rng: Rng): Draft {
  const [start, p] = pick(rng, [[100, 10], [200, 10], [300, 10], [400, 10], [500, 10], [600, 10], [400, 5], [800, 5], [100, 20], [200, 20], [300, 20], [500, 20], [1000, 10], [2000, 5]] as const);
  const one = start + (start * p) / 100;
  const two = one + (one * p) / 100;
  return {
    kind: 'number',
    prompt: `You save $${start}. Each year the bank adds ${p}% of what is there. How much is there after 2 years?`,
    answer: rat(two),
    unit: '$',
    mistakes: [slip(start + (start * p * 2) / 100, `In year 2 you get ${p}% of $${one}, not of $${start}.`), slip(one, 'That is after 1 year. Do it once more.'), slip(two - start, 'That is only the extra money.')],
    hint: 'Do it one year at a time.',
    steps: [`Year 1: ${p}% of $${start} is $${one - start}, so there is $${one}.`, `Year 2: ${p}% of $${one} is $${two - one}.`, `$${one} + $${two - one} = $${two}`],
  };
}

export const gst: Skill = {
  id: 'gst', name: 'GST and interest', strand: 'Number',
  levels: [
    { year: 9, make: withGst, idea: 'GST is 15% added on to the price. Find 10%, halve it to get 5%, and put them together.' },
    { year: 9, make: simpleInterest, idea: 'Simple interest is the same amount every year. Work out one year, then times it by the years.' },
    { year: 10, make: compoundInterest, idea: 'With compound interest, your interest earns interest too. Each year you start from the new total.' },
  ],
};
