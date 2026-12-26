import { decimal, fraction, rat, same, type Rat } from '../rational';
import type { Story } from '../story';
import { bracketed, flip, int, pick, shuffled, signed, slip, term, THINGS, until, wrongOnes, type Rng } from '../tools';
import type { Draft, Skill, Thing } from '../types';

function balance(rng: Rng): Draft {
  const total = int(rng, 5, 10);
  const [a, c] = until(() => [int(rng, 1, total - 1), int(rng, 1, total - 1)] as const, ([x, y]) => x !== y && x + y !== total);
  const [b, d] = [total - a, total - c];
  return {
    kind: 'number',
    prompt: `${a} + ${b} = ${c} + ?`,
    answer: rat(d),
    mistakes: [slip(total, 'That is what one side makes. The other side already has some.'), slip(d + 1, 'One too many. Both sides have to match.'), slip(d - 1, 'One too few. Both sides have to match.')],
    hint: `What does ${a} + ${b} make?`,
    steps: [`${a} + ${b} = ${total}`, `The other side has to make ${total} too.`, `${c} + ${d} = ${total}`],
  };
}

function balanceOrCompare(rng: Rng): Draft {
  if (flip(rng)) {
    const [a, b] = until(() => [int(rng, 6, 9), int(rng, 5, 9)] as const, ([x, y]) => x + y > 11 && y !== 20 - 2 * x);
    const [total, start] = [a + b, 10];
    const d = total - start;
    return {
      kind: 'number',
      prompt: `${a} + ${b} = 10 + ?`,
      answer: rat(d),
      mistakes: [slip(total, 'That is what one side makes. The other side already has 10.'), slip(b, `10 is more than ${a}, so you need less than ${b}.`), slip(b + 10 - a, `10 is more than ${a}, so you need less than ${b}, not more.`)],
      hint: `${10 - a} from the ${b} can help the ${a} get to 10.`,
      steps: [`${a} + ${b} = ${total}`, `The other side has to make ${total} too.`, `10 + ${d} = ${total}`],
    };
  }
  const [t, o] = until(() => [int(rng, 1, 9), int(rng, 1, 9)] as const, ([x, y]) => x !== y);
  const [small, big] = [t * 10 + o, o * 10 + t].sort((x, y) => x - y) as [number, number];
  const less = flip(rng);
  const answer = less ? `${small} < ${big}` : `${big} > ${small}`;
  const no = `${small} is less than ${big}.`;
  return {
    kind: 'text',
    prompt: 'Which of these is true?',
    answer,
    wrong: [{ label: `${small} > ${big}`, why: no }, { label: `${big} < ${small}`, why: no }, { label: `${small} = ${big}`, why: 'Those two numbers are not the same.' }],
    hint: 'The open side of the sign points to the bigger number.',
    steps: [`Look at the tens: ${big} is bigger than ${small}.`, 'The open side goes next to the bigger number.', answer],
    spoken: `Which one is right about ${small} and ${big}?`,
  };
}

function missingStart(rng: Rng): Draft {
  const [b, x] = until(() => [int(rng, 12, 48), int(rng, 13, 49)] as const, ([p, q]) => p % 10 !== 0 && q % 10 !== 0 && p !== q);
  const plus = flip(rng);
  const c = plus ? x + b : x;
  const answer = plus ? x : x + b;
  return {
    kind: 'number',
    prompt: `? ${plus ? '+' : '-'} ${b} = ${c}`,
    answer: rat(answer),
    mistakes: [slip(plus ? c + b : Math.abs(c - b), plus ? 'That is too big. Take away to go backwards.' : 'Something was taken away, so it started out bigger.'), slip(answer + 10, 'Check the tens again.'), slip(answer - 10, 'Check the tens again.')].filter(({ value }) => !same(value, rat(answer))),
    hint: plus ? `Go backwards from ${c}.` : `${b} was taken away. Put it back.`,
    steps: [plus ? 'Adding and taking away undo each other.' : 'To undo taking away, add it back.', `${c} ${plus ? '-' : '+'} ${b} = ${answer}`, `So ${answer} ${plus ? '+' : '-'} ${b} = ${c}`],
  };
}

function missingFactor(rng: Rng): Draft {
  const [a, b] = until(() => [int(rng, 3, 9), int(rng, 3, 10)] as const, ([x, y]) => x !== y);
  const kind = pick(rng, ['times', 'over', 'start'] as const);
  const total = a * b;
  if (kind === 'start') {
    return {
      kind: 'number',
      prompt: `? ÷ ${a} = ${b}`,
      answer: rat(total),
      mistakes: [slip(a + b, `It was shared into ${a} groups of ${b}, so multiply.`), slip(total + a, `That would make ${b + 1} in each group.`), slip(total - a, `That would make ${b - 1} in each group.`)],
      hint: `${a} groups with ${b} in each. How many altogether?`,
      steps: ['Times and divide undo each other.', `${b} × ${a} = ${total}`, `So ${total} ÷ ${a} = ${b}`],
    };
  }
  const over = kind === 'over';
  return {
    kind: 'number',
    prompt: over ? `${total} ÷ ? = ${b}` : flip(rng) ? `${a === b ? a : b} × ? = ${total}` : `? × ${b} = ${total}`,
    answer: rat(a),
    mistakes: [slip(total - b, 'That is taking away. Think of your times tables.'), slip(a + 1, `${b} × ${a + 1} = ${b * (a + 1)}, which is too many.`), slip(a - 1, `${b} × ${a - 1} = ${b * (a - 1)}, which is not enough.`)],
    hint: `What times ${b} makes ${total}?`,
    steps: [`Ask: ${b} × ? = ${total}`, `${b} × ${a} = ${total}`, `The missing number is ${a}`],
  };
}

function twoStepBalance(rng: Rng): Draft {
  if (flip(rng)) {
    const [a, b, c] = until(() => [int(rng, 3, 9), int(rng, 4, 12), int(rng, 2, 9)] as const, ([x, y, z]) => x !== z && y !== z && (x * y) % z === 0 && (x * y) / z <= 20 && (x * y) / z !== x);
    const total = a * b;
    return {
      kind: 'number',
      prompt: `${a} × ${b} = ${c} × ?`,
      answer: rat(total / c),
      mistakes: [slip(total, `That is what one side makes. Now divide it by ${c}.`), slip(b, `${c} is not the same as ${a}, so the other number has to change too.`), slip(Math.abs(a + b - c), 'These are times sums, so multiply. Do not add.')].filter(({ value }) => value.n > 0 && !same(value, rat(total / c))),
      hint: `What does ${a} × ${b} make?`,
      steps: [`${a} × ${b} = ${total}`, `${c} × ? has to make ${total} too.`, `${total} ÷ ${c} = ${total / c}`],
    };
  }
  const [a, x, b] = [int(rng, 3, 9), int(rng, 3, 10), int(rng, 2, 9)];
  const plus = flip(rng);
  const c = plus ? a * x + b : a * x - b;
  return {
    kind: 'number',
    prompt: `${a} × ? ${plus ? '+' : '-'} ${b} = ${c}`,
    answer: rat(x),
    mistakes: [slip(a * x, `Now divide by ${a} to finish.`), slip(x + 1, `${a} × ${x + 1} ${plus ? '+' : '-'} ${b} = ${plus ? a * (x + 1) + b : a * (x + 1) - b}, which is too big.`), slip(x - 1, `${a} × ${x - 1} ${plus ? '+' : '-'} ${b} = ${plus ? a * (x - 1) + b : a * (x - 1) - b}, which is too small.`)],
    hint: `Undo the ${plus ? '+' : '-'} ${b} first.`,
    steps: [`${c} ${plus ? '-' : '+'} ${b} = ${a * x}`, `So ${a} × ? = ${a * x}`, `${a * x} ÷ ${a} = ${x}`],
  };
}

export const sentences: Skill = {
  id: 'sentences', name: 'Number sentences', strand: 'Algebra',
  levels: [
    { year: 1, make: balance, idea: 'The = sign means both sides are the same. Work out one side, then make the other side match.' },
    { year: 2, make: balanceOrCompare, idea: [[/true/, 'The sign opens up to the bigger number, like a hungry mouth. = means they are just the same.'], [/./, 'Both sides of = have to make the same. Work out the side you can, then fill the gap.']] },
    { year: 3, make: missingStart, idea: 'Adding and taking away undo each other. Go backwards to find the number you started with.' },
    { year: 4, make: missingFactor, idea: 'Times and divide undo each other. Turn it into a times sum you know.' },
    { year: 5, make: twoStepBalance, idea: [[/= \d+ ×/, 'Both sides of = have to make the same. Work out the side you can, then divide.'], [/./, 'Go backwards one step at a time. Undo the adding or taking away first, then the times.']] },
  ],
};

type Core = readonly (0 | 1 | 2)[];
const CORES: readonly Core[] = [[0, 1], [0, 0, 1], [0, 1, 1], [0, 1, 2]];

function repeating(rng: Rng, story: Story): { core: Thing[]; more: Thing[] } {
  const shape = pick(rng, CORES);
  const kinds = shuffled(rng, [...new Set([...story.things, 'star', 'shell', 'apple', 'moon'] as Thing[])]);
  return { core: shape.map((i) => kinds[i]!), more: [...kinds, ...shuffled(rng, THINGS)] };
}

const nth = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;

function nextInRow(rng: Rng, story: Story): Draft {
  const { core, more } = repeating(rng, story);
  const shown = core.length * (core.length === 2 ? 3 : 2) + int(rng, 0, core.length - 1);
  const things = Array.from({ length: shown }, (_, i) => core[i % core.length]!);
  const answer = core[shown % core.length]!;
  return {
    kind: 'text',
    prompt: 'What comes next?',
    answer,
    wrong: wrongOnes(answer, more.map((t) => [t, core.includes(t) ? 'Say the pattern out loud from the start.' : 'That one is not in the pattern.'])),
    hint: 'Say the pattern out loud from the start.',
    steps: [`The part that repeats is ${core.join(', ')}.`, `The last one is ${things.at(-1)}.`, `Next comes ${answer}`],
    picture: { type: 'row', things },
  };
}

function farInRow(rng: Rng, story: Story): Draft {
  const { core, more } = repeating(rng, story);
  const shown = core.length * 2;
  const n = until(() => int(rng, shown + 2, 12), (v) => v % 10 !== 0 || core.length !== 2 || rng() < 0.5);
  const answer = core[(n - 1) % core.length]!;
  const full = Math.floor((n - 1) / core.length) * core.length;
  return {
    kind: 'text',
    prompt: `This pattern keeps going. What will the ${nth(n)} one be?`,
    answer,
    wrong: wrongOnes(answer, more.map((t) => [t, core.includes(t) ? 'Count along the pattern again.' : 'That one is not in the pattern.'])),
    hint: `The part that repeats has ${core.length} things in it.`,
    steps: [`The part that repeats is ${core.join(', ')}.`, full ? `After ${full} it starts again.` : 'Count along it.', `Number ${n} is ${answer}`],
    picture: { type: 'row', things: Array.from({ length: shown }, (_, i) => core[i % core.length]!) },
  };
}

const growing = (jumps: readonly number[], least: number, most: number) => (rng: Rng): Draft => {
  const d = pick(rng, jumps);
  const a = until(() => int(rng, least, most), (n) => n % d !== 0);
  const at = (n: number): number => a + d * (n - 1);
  return {
    kind: 'number',
    prompt: `What comes next? ${[1, 2, 3, 4].map(at).join(', ')}, ...`,
    answer: rat(at(5)),
    mistakes: [slip(at(6), 'That is one step too far.'), slip(at(4) + d + 1, `Check the gap: ${at(2)} - ${at(1)} = ${d}`), slip(at(4) + 1, 'Each jump is bigger than one.')],
    hint: 'How big is each jump?',
    steps: [`${at(2)} - ${at(1)} = ${d}`, `It goes up by ${d} each time.`, `${at(4)} + ${d} = ${at(5)}`],
  };
};

function multiplying(rng: Rng): Draft {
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

function decimalJumps(rng: Rng): Draft {
  const d = pick(rng, [2, 3, 4, 5, 6, 7, 15, 25]);
  const s = d > 9 ? 100 : 10;
  const a = int(rng, 1, 30) * (s === 100 ? 5 : 1);
  const down = rng() < 0.35;
  const at = (n: number): Rat => rat(down ? a + d * (6 - n) : a + d * (n - 1), s);
  const step = decimal(rat(d, s));
  return {
    kind: 'number',
    prompt: `What comes next? ${[1, 2, 3, 4].map((n) => decimal(at(n))).join(', ')}, ...`,
    answer: at(5),
    mistakes: [slip(at(6), 'That is one step too far.'), slip(at(3), 'That is going the other way.'), slip(rat(at(4).n * s + (down ? -d : d) * at(4).d * 10, at(4).d * s), `Each jump is ${step}. Check the decimal point.`)].filter(({ value }) => value.n > 0 && !same(value, at(5))),
    hint: 'How big is each jump?',
    steps: [`Each jump goes ${down ? 'down' : 'up'} by ${step}.`, `The last number is ${decimal(at(4))}.`, `${decimal(at(4))} ${down ? '-' : '+'} ${step} = ${decimal(at(5))}`],
  };
}

function farAlong(rng: Rng): Draft {
  const d = until(() => int(rng, -6, 9), (n) => Math.abs(n) > 1);
  const a = int(rng, 2, 20);
  const at = (n: number): number => a + d * (n - 1);
  const n = pick(rng, [10, 11, 20].filter((k) => Math.abs(d) * (k - 1) <= 100));
  return {
    kind: 'number',
    prompt: `${[1, 2, 3, 4].map(at).join(', ')}, ... What is the ${n}th number?`,
    answer: rat(at(n)),
    signed: true,
    mistakes: [slip(a + d * n, `There are only ${n - 1} jumps from the 1st to the ${n}th.`), slip(d * n, `Do not forget where it starts.`), slip(at(4) + d * n, 'Count the jumps from the first number.')].filter(({ value }) => !same(value, rat(at(n)))),
    hint: `How many jumps are there from the 1st to the ${n}th?`,
    steps: [`Each jump is ${d}.`, `From the 1st to the ${n}th is ${n - 1} jumps: ${n - 1} × ${bracketed(d)} = ${d * (n - 1)}`, `${a} ${signed(d * (n - 1))} = ${at(n)}`],
  };
}

function nthRule(rng: Rng): Draft {
  const [d, a] = until(() => [int(rng, -6, 9), int(rng, 2, 20)] as const, ([p, q]) => Math.abs(p) > 1 && ![0, 1, q].includes(q - p) && Math.abs(q - p) !== Math.abs(p));
  const zero = a - d;
  const rule = (m: number, c: number): string => `${term(m, 'n')} ${signed(c)}`;
  return {
    kind: 'text',
    prompt: `Which rule makes ${[1, 2, 3, 4].map((n) => a + d * (n - 1)).join(', ')}, ... ?`,
    answer: rule(d, zero),
    wrong: wrongOnes(rule(d, zero), [
      [rule(d, a), `Test it with n = 1. It gives ${d + a}, not ${a}.`],
      [`n ${signed(d)}`, `Going up by ${d} each time means ${term(d, 'n')}, not n ${signed(d)}.`],
      [rule(zero, d), `The jump (${d}) goes in front of the n.`],
      [rule(d, -zero), `Test it with n = 1. It gives ${d - zero}, not ${a}.`],
    ]),
    hint: 'The size of each jump goes in front of the n.',
    steps: [`Each jump is ${d}, so the rule starts with ${term(d, 'n')}.`, `When n = 1, ${term(d, 'n')} is ${d}, but we need ${a}. That is ${signed(zero)}.`, rule(d, zero)],
  };
}

function famousNumbers(rng: Rng): Draft {
  const kind = pick(rng, ['triangular', 'square', 'cube'] as const);
  const f = { triangular: (n: number) => (n * (n + 1)) / 2, square: (n: number) => n * n, cube: (n: number) => n ** 3 }[kind];
  const from = kind === 'cube' ? 1 : int(rng, 1, 5);
  const list = [0, 1, 2, 3].map((i) => f(from + i));
  const answer = f(from + 4);
  const gap = list[3]! - list[2]!;
  return {
    kind: 'number',
    prompt: `What comes next? ${list.join(', ')}, ...`,
    answer: rat(answer),
    mistakes: [slip(list[3]! + gap, 'The gaps are not all the same. Look at how they change.'), slip(f(from + 5), 'That is one step too far.'), slip(list[3]! + gap + (kind === 'triangular' ? 2 : 1), 'Look at how much bigger each gap gets.')],
    hint: kind === 'cube' ? 'Try 1 × 1 × 1, then 2 × 2 × 2.' : 'Look at how the gaps grow.',
    steps: kind === 'triangular'
      ? [`The gaps are ${list.slice(1).map((v, i) => v - list[i]!).join(', ')}.`, `The next gap is ${gap + 1}.`, `${list[3]} + ${gap + 1} = ${answer}`]
      : [`These are the ${kind} numbers.`, `${list[0]} is ${from}${kind === 'square' ? '²' : '³'}, and ${list[3]} is ${from + 3}${kind === 'square' ? '²' : '³'}.`, `${from + 4}${kind === 'square' ? '²' : '³'} = ${answer}`],
  };
}

const REPEATS = 'Look for the part that keeps coming back. Say it out loud, and you’ll hear what comes next.';

export const sequences: Skill = {
  id: 'sequences', name: 'Patterns', strand: 'Algebra',
  levels: [
    { year: 1, make: nextInRow, idea: REPEATS },
    { year: 2, make: farInRow, idea: 'Find the part that repeats and count how many are in it. Then jump along in lots of that many.' },
    { year: 3, make: growing([3, 4, 5, 10], 1, 19), idea: 'Look at the gap between each number and the next. If the gaps match, just add the same again.' },
    { year: 4, make: (rng) => (flip(rng) ? growing([6, 7, 8, 9, 11, 12], 2, 20) : multiplying)(rng), idea: 'Look at the gaps between the numbers. If the gaps stay the same, it is adding. If they keep growing, try timesing.' },
    { year: 5, make: decimalJumps, idea: 'Patterns can jump by bits of a number too. Take one number away from the next to find the jump.' },
    { year: 7, make: farAlong, idea: 'To go a long way along a pattern, count the jumps and not the numbers. There is always one jump fewer.' },
    { year: 8, make: nthRule, idea: 'The size of the jump goes in front of the n. Then check it with the first number, to see what to add or take away.' },
    { year: 8, make: famousNumbers, idea: 'Sometimes the gaps grow in a pattern of their own. Look for square numbers and cube numbers too.' },
  ],
};

function oneStep(rng: Rng): Draft {
  const x = int(rng, 2, 12);
  const a = int(rng, 3, 9);
  if (flip(rng)) {
    const b = int(rng, 6, 30);
    const plus = flip(rng);
    const c = plus ? x + b : x;
    const answer = plus ? x : x + b;
    return {
      kind: 'number',
      prompt: `x ${plus ? '+' : '-'} ${b} = ${c}. What is x?`,
      answer: rat(answer),
      mistakes: [slip(plus ? c + b : Math.abs(c - b), plus ? `To undo + ${b}, take ${b} away from both sides.` : `To undo - ${b}, add ${b} to both sides.`)].filter(({ value }) => !same(value, rat(answer))),
      hint: plus ? `What do you add to ${b} to get ${c}?` : `What do you take ${b} away from to get ${c}?`,
      steps: [plus ? `Take ${b} away from both sides.` : `Add ${b} to both sides.`, `x = ${c} ${plus ? '-' : '+'} ${b}`, `x = ${answer}`],
    };
  }
  return {
    kind: 'number',
    prompt: `${a}x = ${a * x}. What is x?`,
    answer: rat(x),
    mistakes: [slip(a * x - a, `${a}x means ${a} times x, so undo it by dividing.`), slip(a * x * a, 'Divide to undo times, do not multiply again.')].filter(({ value }) => !same(value, rat(x))),
    hint: `${a}x means ${a} × x.`,
    steps: [`Divide both sides by ${a}.`, `x = ${a * x} ÷ ${a}`, `x = ${x}`],
  };
}

const twoStep = (kind: 'whole' | 'awkward') => (rng: Rng): Draft => {
  const whole = kind === 'whole';
  const halves = !whole && flip(rng);
  const a = halves ? pick(rng, [2, 4, 6]) : int(rng, 2, 9);
  const x = whole ? rat(int(rng, 2, 12)) : halves ? rat(until(() => int(rng, 3, 19), (n) => n % 2 !== 0), 2) : rat(-int(rng, 1, 9));
  const ax = (x.n * a) / x.d;
  const b = until(() => int(rng, -15, 20), (n) => n !== 0);
  const c = ax + b;
  return {
    kind: 'number',
    prompt: `${term(a)} ${signed(b)} = ${c}. What is x?`,
    answer: x,
    signed: true,
    mistakes: [slip(rat(c + b, a), b > 0 ? `Undo + ${b} by taking ${b} away.` : `Undo - ${-b} by adding ${-b}.`), slip(c - b, `Now divide by ${a} to finish.`), slip(c - b - a, `${a}x means ${a} times x, so divide.`)].filter(({ value }) => !same(value, x)),
    hint: `Undo the ${signed(b).replace(' ', '')} first.`,
    steps: [`${b > 0 ? 'Take' : 'Add'} ${Math.abs(b)} ${b > 0 ? 'away from' : 'to'} both sides: ${term(a)} = ${ax}`, `Divide both sides by ${a}.`, `x = ${decimal(x)}`],
  };
};

function bothSides(rng: Rng): Draft {
  const x = int(rng, 2, 12);
  const [a, c] = until<[number, number]>(() => [int(rng, 3, 9), int(rng, 2, 7)], ([p, q]) => p > q);
  const b = until(() => int(rng, -9, 12), (n) => n !== 0 && (a - c) * x + n !== 0);
  const d = (a - c) * x + b;
  return {
    kind: 'number',
    prompt: `${term(a)} ${signed(b)} = ${term(c)} ${signed(d)}. What is x?`,
    answer: rat(x),
    signed: true,
    mistakes: [slip(rat(d - b, a + c), `Take ${c}x away from both sides. Adding it makes more x’s.`), slip(rat(d + b, a - c), 'Check the sign when you moved the plain number.'), ...(a - c > 1 ? [slip(d - b, `You have ${a - c}x. Divide by ${a - c}.`)] : [])].filter(({ value }) => !same(value, rat(x))),
    hint: 'Get all the x’s on one side first.',
    steps: [`Take ${term(c)} from both sides: ${term(a - c)} ${signed(b)} = ${d}`, `${b > 0 ? `Take ${b} away` : `Add ${-b}`}: ${term(a - c)} = ${d - b}`, `x = ${x}`],
  };
}

const UNDO = 'Undo things one at a time. Deal with the adding or taking away first, then the times.';

export const equations: Skill = {
  id: 'equations', name: 'Solving equations', strand: 'Algebra',
  levels: [
    { year: 7, make: oneStep, idea: [[/^\d+x/, 'A number stuck to a letter means times. To undo times, divide both sides.'], [/./, 'An equation is like a set of scales. Do the same to both sides and it stays level.']] },
    { year: 7, make: twoStep('whole'), idea: UNDO },
    { year: 8, make: twoStep('awkward'), idea: 'The answer doesn’t have to be a tidy number. Undo one thing at a time, and x can be a half or a minus.' },
    { year: 9, make: bothSides, idea: 'Get all the x’s on one side first. Take the smaller lot of x’s away from both sides.' },
  ],
};

function swapLetter(rng: Rng): Draft {
  const [a, x] = until<[number, number]>(() => [int(rng, 2, 9), int(rng, 2, 9)], ([p, q]) => p !== q);
  const b = int(rng, 1, 12);
  return {
    kind: 'number',
    prompt: `If n = ${x}, what is ${a}n + ${b}?`,
    answer: rat(a * x + b),
    mistakes: [slip(a * 10 + x + b, `${a}n means ${a} × n, not the digits ${a} and ${x} side by side.`), slip(a + x + b, `${a}n means ${a} times n.`), slip(a * (x + b), `Only the n is multiplied by ${a}.`)].filter(({ value }) => !same(value, rat(a * x + b))),
    hint: `${a}n means ${a} × n.`,
    steps: [`Swap n for ${x}: ${a} × ${x} + ${b}`, `${a} × ${x} = ${a * x}`, `${a * x} + ${b} = ${a * x + b}`],
  };
}

const plusTerm = (k: number, x: string): string => (k < 0 ? `- ${term(-k, x)}` : `+ ${term(k, x)}`);

function collect(rng: Rng): Draft {
  const [a, b, c, d] = until(() => [int(rng, 3, 9), int(rng, 2, 9), int(rng, 2, 7), int(rng, 2, 8)] as const, ([p, q, r, s]) => p !== r && q !== s && p + r !== q + s && p + q + r - s > 1);
  const answer = `${a + c}x ${plusTerm(b - d, 'y')}`;
  return {
    kind: 'text',
    prompt: `Simplify ${a}x + ${b}y + ${c}x - ${d}y`,
    answer,
    wrong: [
      { label: `${a + c}x + ${b + d}y`, why: `It says minus ${d}y, so take it away.` },
      { label: `${a + b + c - d}xy`, why: 'x and y are different things, so they cannot be joined together.' },
      { label: `${a * c}x ${plusTerm(b - d, 'y')}`, why: `Add the x’s: ${a} lots and ${c} more lots.` },
    ],
    hint: 'Collect the x’s together, then the y’s.',
    steps: [`x’s: ${a} + ${c} = ${a + c}`, `y’s: ${b} - ${d} = ${b - d}`, answer],
  };
}

function expand(rng: Rng): Draft {
  const a = int(rng, 2, 7);
  const [b, c] = until<[number, number]>(() => [int(rng, 2, 6), int(rng, 2, 9)], ([p, q]) => p !== q);
  const [s, o] = flip(rng) ? ['-', '+'] : ['+', '-'];
  return {
    kind: 'text',
    prompt: `Expand ${a}(${b}x ${s} ${c})`,
    answer: `${a * b}x ${s} ${a * c}`,
    wrong: wrongOnes(`${a * b}x ${s} ${a * c}`, [
      [`${a * b}x ${s} ${c}`, `The ${a} multiplies everything in the brackets, including the ${c}.`],
      [`${a * b}x ${o} ${a * c}`, 'Keep the sign that is inside the brackets.'],
      [`${a + b}x ${s} ${a + c}`, 'A number outside brackets means multiply, not add.'],
      [`${b}x ${s} ${a * c}`, `The ${a} multiplies the ${b}x as well.`],
    ]),
    hint: `The ${a} multiplies both parts.`,
    steps: [`${a} × ${b}x = ${a * b}x`, `${a} × ${c} = ${a * c}`, `${a * b}x ${s} ${a * c}`],
  };
}

function factorise(rng: Rng): Draft {
  const a = pick(rng, [4, 5, 6, 7, 8, 9, 10]);
  const [b, c] = pick(rng, [[1, 2], [1, 3], [2, 3], [3, 2], [2, 5], [3, 4], [4, 3], [5, 2], [1, 4], [3, 5], [5, 3]] as const);
  const s = pick(rng, ['+', '-']);
  const half = [2, 3].find((k) => a % k === 0);
  const answer = `${a}(${term(b)} ${s} ${c})`;
  return {
    kind: 'text',
    prompt: `Factorise ${a * b}x ${s} ${a * c} fully`,
    answer,
    wrong: wrongOnes(answer, [
      ...(half ? [[`${half}(${term((a / half) * b)} ${s} ${(a / half) * c})`, `That is equal, but ${a / half} still goes into both parts.`] as const] : []),
      [`${a}(${term(b)} ${s} ${a * c})`, `Divide the ${a * c} by ${a} as well.`],
      [`${a}(${term(b)} ${s === '+' ? '-' : '+'} ${c})`, 'Keep the sign the same.'],
      [`${a}(${a * b}x ${s} ${c})`, `Divide the ${a * b}x by ${a} as well.`],
    ]),
    hint: `What is the biggest number that goes into ${a * b} and ${a * c}?`,
    steps: [`${a} goes into both ${a * b} and ${a * c}.`, `${a * b}x ÷ ${a} = ${term(b)} and ${a * c} ÷ ${a} = ${c}`, answer],
  };
}

export const expressions: Skill = {
  id: 'expressions', name: 'Letters for numbers', strand: 'Algebra',
  levels: [
    { year: 7, make: swapLetter, idea: 'A letter is just standing in for a number. Swap it for the number, and remember that 3n means 3 times n.' },
    { year: 7, make: collect, idea: 'You can only join things that are the same kind. Put the x’s with the x’s and the y’s with the y’s.' },
    { year: 8, make: expand, idea: 'The number outside a bracket times everything inside it, not just the first part.' },
    { year: 8, make: factorise, idea: 'Factorising is expanding backwards. Find the biggest number that goes into both parts, and put it outside.' },
  ],
};

const plot = (corner: boolean) => (rng: Rng): Draft => {
  const target = until<[number, number]>(() => (corner ? [int(rng, 0, 6), int(rng, 0, 6)] : [int(rng, -5, 5), int(rng, -5, 5)]), ([x, y]) => x !== y && (corner ? x + y > 2 : x !== 0 && y !== 0 && (x < 0 || y < 0)));
  const [x, y] = target;
  return {
    kind: 'point',
    prompt: `Mark the point (${x}, ${y}).`,
    size: 6,
    target,
    hint: 'Along first, then up or down.',
    steps: [`Start at (0, 0) and go ${Math.abs(x)} ${x < 0 ? 'left' : 'right'}.`, `Then go ${Math.abs(y)} ${y < 0 ? 'down' : 'up'}.`, `That is (${x}, ${y})`],
    picture: { type: 'grid', size: 6, points: [target] },
  };
};

const lineRule = (m: number, c: number): string => `y = ${term(m)} ${signed(c)}`;
const slopeAndStart = (rng: Rng): [number, number] => [until(() => int(rng, -4, 5), (n) => n !== 0 && n !== 1), until(() => int(rng, -6, 8), (n) => n !== 0)];

function useRule(rng: Rng): Draft {
  const [m, c] = slopeAndStart(rng);
  const x = until(() => int(rng, -3, 6), (n) => n !== 0 && n !== 1);
  return {
    kind: 'number',
    prompt: `A line has the rule ${lineRule(m, c)}. What is y when x = ${x}?`,
    answer: rat(m * x + c),
    signed: true,
    mistakes: [slip(m * (x + c), 'Multiply x first, then add or take away.'), slip(m + x + c, `${term(m)} means ${m} times x.`), slip(m * x - c, 'Check the sign of the last number.')].filter(({ value }) => !same(value, rat(m * x + c))),
    hint: `Swap x for ${x}.`,
    steps: [`y = ${m} × ${bracketed(x)} ${signed(c)}`, `${m} × ${bracketed(x)} = ${m * x}`, `y = ${m * x + c}`],
  };
}

function readRule(rng: Rng): Draft {
  if (flip(rng)) {
    const [m, c] = until(() => [pick(rng, [-3, -2, -1, 1, 2, 3]), int(rng, -4, 4)] as const, ([p, q]) => q !== 0 && Math.abs(p) !== Math.abs(q));
    return {
      kind: 'text',
      prompt: 'Which rule matches this line?',
      answer: lineRule(m, c),
      wrong: wrongOnes(lineRule(m, c), [
        [lineRule(c, m), `The line crosses the y-axis at ${c}, so ${c} goes at the end.`],
        [lineRule(-m, c), `As you go right, this line goes ${m > 0 ? 'up' : 'down'}.`],
        [lineRule(m, -c), `The line crosses the y-axis at ${c}, not ${-c}.`],
      ]),
      hint: 'Where does the line cross the y-axis?',
      steps: [`It crosses the y-axis at ${c}.`, `For every 1 along, it goes ${m > 0 ? 'up' : 'down'} ${Math.abs(m)}.`, `So the rule is ${lineRule(m, c)}`],
      picture: { type: 'grid', size: 6, points: [], line: { m, c } },
    };
  }
  const [m, c] = until(() => slopeAndStart(rng), ([p, q]) => p !== q);
  const slope = flip(rng);
  return {
    kind: 'number',
    prompt: `A line has the rule ${lineRule(m, c)}. ${slope ? 'What is its gradient?' : 'What is y where it crosses the y-axis?'}`,
    answer: rat(slope ? m : c),
    signed: true,
    mistakes: [slip(slope ? c : m, slope ? 'That is where it crosses the y-axis.' : 'That is the gradient, which tells you how steep it is.'), slip(slope ? -m : -c, 'Check the sign.')],
    hint: slope ? 'The gradient is the number stuck to the x.' : 'On the y-axis, x is 0.',
    steps: slope ? ['In y = mx + c, the m is the gradient.', 'It is the number in front of the x.', `The gradient is ${m}`] : ['On the y-axis, x is 0.', `${m} × 0 = 0, so only the ${c} is left.`, `y = ${c}`],
  };
}

function gradient(rng: Rng): Draft {
  const [m, c] = slopeAndStart(rng);
  const x1 = int(rng, -3, 2);
  const run = int(rng, 2, 5);
  const y1 = m * x1 + c;
  const y2 = y1 + m * run;
  return {
    kind: 'number',
    prompt: `A line goes through (${x1}, ${y1}) and (${x1 + run}, ${y2}). What is its gradient?`,
    answer: rat(m),
    signed: true,
    mistakes: [slip(rat(1, m), 'Gradient is up divided by along, not along divided by up.'), slip(y2 - y1, `That is how far it goes up. Divide by how far along: ${run}.`), slip(-m, `Does the line go up or down as you move right?`)].filter(({ value }) => !same(value, rat(m))),
    hint: 'Gradient = how far up ÷ how far along.',
    steps: [`Up: ${y2} - ${bracketed(y1)} = ${y2 - y1}`, `Along: ${x1 + run} - ${bracketed(x1)} = ${run}`, `Gradient: ${y2 - y1} ÷ ${run} = ${m}`],
  };
}

export const graphs: Skill = {
  id: 'graphs', name: 'Coordinates and lines', strand: 'Algebra',
  levels: [
    { year: 6, make: plot(true), idea: 'Two numbers tell you exactly where a point is. The first one is how far along, and the second is how far up.' },
    { year: 7, make: plot(false), idea: 'Go along first, then up or down. A minus sign means go left or go down.' },
    { year: 8, make: useRule, idea: 'The rule is like a machine. Put x in, follow the steps, and y comes out.' },
    { year: 9, make: readRule, idea: 'The number with the x tells you how steep the line is. The number on its own is where it crosses the y-axis.' },
    { year: 10, make: gradient, idea: 'The gradient tells you how steep a line is. It’s how far the line goes up for every 1 along.' },
  ],
};

const WHICH_LINE = 'One line has a mistake. Which one?';

function slipInFraction(rng: Rng): Draft {
  const [d, part, n] = [int(rng, 4, 9), int(rng, 3, 9), int(rng, 2, 3)];
  const total = d * part;
  const bad = int(rng, 1, 2);
  const p = bad === 1 ? part + 1 : part;
  const end = bad === 2 ? p + n : p * n;
  return {
    kind: 'mistake',
    prompt: WHICH_LINE,
    lines: [`Find ${n}/${d} of ${total}`, `One part: ${total} ÷ ${d} = ${p}`, `${n} parts: ${p} × ${n} = ${end}`],
    wrongLine: bad,
    why: bad === 1 ? `${total} ÷ ${d} is ${part}, not ${p}.` : `${p} × ${n} is ${p * n}. They added instead.`,
    hint: 'Check each sum on its own. Later lines may just be carrying on from the slip.',
    steps: [`${total} ÷ ${d} = ${part}`, `${part} × ${n} = ${part * n}`, `The slip is on line ${bad + 1}`],
  };
}

function slipInEquation(rng: Rng): Draft {
  const bad = int(rng, 1, 2);
  const [a, x, b] = until(() => [int(rng, 2, 6), int(rng, 3, 9), int(rng, 3, 12)] as const, ([p, , r]) => bad === 2 || (2 * r) % p === 0);
  const c = a * x + b;
  const mid = bad === 1 ? c + b : c - b;
  const end = bad === 2 ? rat(mid - a) : rat(mid, a);
  return {
    kind: 'mistake',
    prompt: WHICH_LINE,
    lines: [`Solve ${a}x + ${b} = ${c}`, `${a}x = ${mid}`, `x = ${fraction(end)}`],
    wrongLine: bad,
    why: bad === 1 ? `To undo + ${b} you take ${b} away. They added it.` : `${a}x means ${a} times x, so divide by ${a}. They took ${a} away.`,
    hint: 'What should happen to both sides at each step?',
    steps: [`Take away ${b}: ${a}x = ${c - b}`, `Divide by ${a}: x = ${x}`, `The slip is on line ${bad + 1}`],
  };
}

function slipInBrackets(rng: Rng): Draft {
  const [a, b, c] = until(() => [int(rng, 2, 6), int(rng, 2, 9), int(rng, 2, 9)] as const, ([p, , r]) => p !== r);
  const bad = int(rng, 1, 2);
  const inner = bad === 1 ? b : a * b;
  const end = bad === 2 ? `${a + c + inner}x` : `${a + c}x + ${inner}`;
  return {
    kind: 'mistake',
    prompt: WHICH_LINE,
    lines: [`Simplify ${a}(x + ${b}) + ${c}x`, `${a}x + ${inner} + ${c}x`, end],
    wrongLine: bad,
    why: bad === 1 ? `The ${a} multiplies the ${b} as well, giving ${a * b}.` : `${a + c}x and ${inner} are different kinds of thing, so they cannot be added together.`,
    hint: 'Check the brackets, then check which terms can be joined.',
    steps: [`Expand: ${a}x + ${a * b} + ${c}x`, `Collect the x’s: ${a + c}x + ${a * b}`, `The slip is on line ${bad + 1}`],
  };
}

export const detective: Skill = {
  id: 'detective', name: 'Spot the mistake', strand: 'Algebra',
  levels: [
    { year: 5, make: slipInFraction, idea: 'Check one line at a time, starting from the top. Stop at the first line that’s wrong.' },
    { year: 7, make: slipInEquation, idea: 'Both sides must be treated the same way at every step. Look for the line where that didn’t happen.' },
    { year: 8, make: slipInBrackets, idea: 'Check the brackets first, because the number outside times everything inside. Then look at what was joined together.' },
  ],
};

const FLIPPED: Record<string, string> = { '<': '>', '>': '<', '≤': '≥', '≥': '≤' };
const edge = (sign: string): string => ({ '<': '≤', '>': '≥', '≤': '<', '≥': '>' })[sign]!;

const inequality = (kind: 'one' | 'two' | 'flip') => (rng: Rng): Draft => {
  const sign = pick(rng, ['<', '>', '≤', '≥']);
  const flips = kind === 'flip';
  const x = until(() => int(rng, kind === 'one' ? 2 : flips ? -8 : -3, 12), (n) => n !== 0);
  const a = kind === 'one' ? 1 : flips ? -int(rng, 2, 6) : int(rng, 2, 6);
  const b = flips ? 0 : until(() => int(rng, -12, 12), (n) => n !== 0 && a * x + n !== 0);
  const c = a * x + b;
  const end = flips ? FLIPPED[sign]! : sign;
  const answer = `x ${end} ${x}`;
  const left = `${term(a)}${b ? ` ${signed(b)}` : ''}`;
  const undo = b > 0 ? `Take ${b} away from both sides` : `Add ${-b} to both sides`;
  return {
    kind: 'text',
    prompt: `Solve ${left} ${sign} ${c}`,
    answer,
    wrong: wrongOnes(answer, [
      [`x ${FLIPPED[end]} ${x}`, flips ? 'Dividing by a negative number turns the sign around.' : `Try x = ${x + (/[<≤]/.test(end) ? 1 : -1) * 2} in the question. It should not work.`],
      ...(b ? [[`x ${end} ${decimal(rat((c + b) * 60, 60))}`, b > 0 ? `Undo + ${b} by taking ${b} away.` : `Undo - ${-b} by adding ${-b}.`] as const] : [[`x ${end} ${-x}`, 'Check the sign: a negative divided by a negative is positive.'] as const]),
      ...(kind === 'two' ? [[`x ${end} ${a * x}`, `Now divide both sides by ${a}.`] as const] : []),
      [`x ${edge(end)} ${x}`, `Check the line under the sign. ${/[≤≥]/.test(sign) ? 'It says or equal to.' : 'It does not say or equal to.'}`],
      [`x = ${x}`, 'There is a whole range of answers, not just one.'],
    ]),
    hint: flips ? 'What happens to the sign when you divide by a negative number?' : 'Solve it just like an equation, but keep the sign.',
    steps: kind === 'one' ? [`${undo}.`, `${c} ${b > 0 ? '-' : '+'} ${Math.abs(b)} = ${x}`, answer] : flips ? [`Divide both sides by ${a}.`, 'Dividing by a negative turns the sign around.', answer] : [`${undo}: ${term(a)} ${sign} ${a * x}`, `Divide both sides by ${a}.`, answer],
  };
};

export const inequalities: Skill = {
  id: 'inequalities', name: 'Inequalities', strand: 'Algebra',
  levels: [
    { year: 8, make: inequality('one'), idea: 'An inequality has lots of answers, not just one. Solve it like an equation, and keep the sign.' },
    { year: 9, make: inequality('two'), idea: 'Undo things one at a time, just like an equation. The sign stays the same way round.' },
    { year: 9, make: inequality('flip'), idea: 'When you divide by a negative number, the sign has to turn around. Test a number to see why.' },
  ],
};

const pair = (rng: Rng): [number, number] => until(() => [until(() => int(rng, -7, 8), (n) => n !== 0), until(() => int(rng, -7, 8), (n) => n !== 0)] as [number, number], ([p, q]) => p + q !== 0 && p !== q && Math.abs(p) >= Math.abs(q) && Math.abs(p + q) !== Math.abs(p * q));
const bracketPair = (p: number, q: number): string => `(x ${signed(p)})(x ${signed(q)})`;
const quadratic = (b: number, c: number): string => `x² ${plusTerm(b, 'x')} ${signed(c)}`;

function expandPair(rng: Rng): Draft {
  const [p, q] = pair(rng);
  const answer = quadratic(p + q, p * q);
  return {
    kind: 'text',
    prompt: `Expand ${bracketPair(p, q)}`,
    answer,
    wrong: wrongOnes(answer, [
      [`x² ${signed(p * q)}`, 'There are four little times sums. Do not forget the two in the middle.'],
      [quadratic(p * q, p + q), 'The two numbers add for the x’s and multiply for the end.'],
      [quadratic(p + q, -p * q), `Check the sign: ${p} × ${bracketed(q)} = ${p * q}`],
      [quadratic(-(p + q), p * q), `Check the sign: ${p} + ${bracketed(q)} = ${p + q}`],
    ]),
    hint: 'Multiply everything in the first bracket by everything in the second.',
    steps: [`x × x = x², and ${p} × ${bracketed(q)} = ${p * q}`, `The x’s: ${term(q)} and ${term(p)} make ${term(p + q)}`, answer],
  };
}

function factorisePair(rng: Rng): Draft {
  const [p, q] = pair(rng);
  const answer = bracketPair(p, q);
  const test = (a: number, b: number): string => `${a} and ${b} add to ${a + b} and times to ${a * b}. You need ${p + q} and ${p * q}.`;
  const others = shuffled(rng, Array.from({ length: Math.abs(p * q) }, (_, i) => i + 1).filter((f) => (p * q) % f === 0).flatMap((f): [number, number][] => [[(p * q) / f, f], [(p * q) / -f, -f]])).filter(([a, b]) => ![a, b].includes(p) && Math.abs(a) >= Math.abs(b));
  return {
    kind: 'text',
    prompt: `Factorise ${quadratic(p + q, p * q)}`,
    answer,
    wrong: wrongOnes(answer, [[bracketPair(-p, -q), test(-p, -q)], ...others.map(([a, b]) => [bracketPair(a, b), test(a, b)] as const), [bracketPair(p, -q), test(p, -q)], [bracketPair(-p, q), test(-p, q)]]),
    hint: `Which two numbers multiply to ${p * q} and add to ${p + q}?`,
    steps: [`Look for two numbers that multiply to ${p * q} and add to ${p + q}.`, `${p} × ${bracketed(q)} = ${p * q} and ${p} + ${bracketed(q)} = ${p + q}`, answer],
  };
}

function solvePair(rng: Rng): Draft {
  const [p, q] = pair(rng);
  const roots = (a: number, b: number): string => `x = ${Math.min(a, b)} or x = ${Math.max(a, b)}`;
  const answer = roots(-p, -q);
  return {
    kind: 'text',
    prompt: `Solve ${quadratic(p + q, p * q)} = 0`,
    answer,
    wrong: wrongOnes(answer, [
      [roots(p, q), `x ${signed(p)} = 0 means x = ${-p}, so the signs change.`],
      [roots(-p, q), `Check them both: x ${signed(q)} = 0 means x = ${-q}.`],
      [roots(p, -q), `Check them both: x ${signed(p)} = 0 means x = ${-p}.`],
      [`x = ${p + q} or x = ${p * q}`, 'Those are the numbers from the question. Factorise it first.'],
    ]),
    hint: 'Factorise it first. Then one of the brackets has to be 0.',
    steps: [`Factorise: ${bracketPair(p, q)} = 0`, 'One of the brackets has to be 0.', answer],
  };
}

export const quadratics: Skill = {
  id: 'quadratics', name: 'Quadratics', strand: 'Algebra',
  levels: [
    { year: 10, make: expandPair, idea: 'Everything in the first bracket times everything in the second. That gives four parts, and two of them join up.' },
    { year: 10, make: factorisePair, idea: 'Find two numbers that times to make the end number and add to make the middle one.' },
    { year: 10, make: solvePair, idea: 'If two things times to make 0, one of them must be 0. Factorise, then make each bracket 0.' },
  ],
};
