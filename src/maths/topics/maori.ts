import { rat } from '../rational';
import { flip, int, pick, slip, until, wrongOnes, type Rng } from '../tools';
import type { Draft, Skill } from '../types';

const ONES = ['kore', 'tahi', 'rua', 'toru', 'whā', 'rima', 'ono', 'whitu', 'waru', 'iwa'];

export function maoriNumber(n: number): string {
  const [tens, ones] = [Math.floor(n / 10), n % 10];
  if (!tens) return ONES[ones]!;
  const ten = tens === 1 ? 'tekau' : `${ONES[tens]} tekau`;
  return ones ? `${ten} mā ${ONES[ones]}` : ten;
}

const numbers = (least: number, most: number) => (rng: Rng): Draft => {
  const n = int(rng, least, most);
  const word = maoriNumber(n);
  const [tens, ones] = [Math.floor(n / 10), n % 10];
  const parts = tens && ones ? [`${maoriNumber(tens * 10)} is ${tens * 10}.`, `mā ${ONES[ones]} means and ${ones}.`] : tens > 1 ? [`${ONES[tens]} is ${tens} and tekau is 10.`, `${tens} tens make ${n}.`] : ['Count up from one in te reo Māori.', `${Array.from({ length: Math.min(n, 3) }, (_, i) => ONES[i + 1] ?? 'tekau').join(', ')} ...`];
  const flipped = until(() => pick(rng, [n + 1, n - 1, n + 10, n - 10, ones * 10 + tens]), (v) => v >= 1 && v !== n && v <= Math.max(most, 10));
  if (flip(rng)) {
    return {
      kind: 'number',
      prompt: `What number is ${word}?`,
      answer: rat(n),
      mistakes: [slip(flipped, `${flipped} is ${maoriNumber(flipped)}.`), ...(tens && ones ? [slip(ones, `That is just ${ONES[ones]}. There are tens as well.`)] : [])],
      hint: n <= 10 ? 'Say the numbers in order until you get to it.' : 'tekau means ten, and mā means and.',
      steps: [...parts, `So ${word} is ${n}`],
    };
  }
  const near = [...new Set([flipped, n + 1, n - 1, n + 2, n - 2, n + 3, n - 3])].filter((v) => v >= 1 && v <= 99 && v !== n);
  return {
    kind: 'text',
    prompt: `How do you say ${n} in te reo Māori?`,
    answer: word,
    wrong: wrongOnes(word, near.map((v) => [maoriNumber(v), `That is ${v}.`])),
    hint: n <= 10 ? 'Say the numbers in order until you get there.' : 'Say the tens first, then mā, then the ones.',
    steps: [...parts, `So ${n} is ${word}`],
  };
};

const TENS = 'tekau is ten, and mā means and. So tekau mā rua is ten and two, which makes 12.';

export const maori: Skill = {
  id: 'maori', name: 'Numbers in te reo Māori', strand: 'Number',
  levels: [
    { year: 1, make: numbers(1, 10), idea: 'Say them in order: tahi, rua, toru, whā, rima, ono, whitu, waru, iwa, tekau. That is one to ten!' },
    { year: 1, make: numbers(11, 30), idea: TENS },
    { year: 2, make: numbers(21, 99), idea: 'Say how many tens there are, then the ones. rua tekau is two tens, so rua tekau mā whā is 24.' },
  ],
};
