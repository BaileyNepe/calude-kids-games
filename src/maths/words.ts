import { answerText } from './questions';
import type { Question } from './types';

export interface Reading {
  given: string[];
  ask: string;
  plain: boolean;
}

const SENTENCE = /(?<=[.?!])\s+(?=[A-Z0-9-])/;
const WORDS = /[A-Za-z]{2,}/;
const wordless = (text: string): boolean => !WORDS.test(text.replace(/\bof\b/g, ''));

export function read(prompt: string): Reading {
  if (wordless(prompt)) return { given: [], ask: prompt, plain: true };
  const parts = prompt.split(SENTENCE).map((s) => s.trim());
  const asked = parts.map((s) => s.endsWith('?')).lastIndexOf(true);
  const at = asked < 0 ? parts.length - 1 : asked;
  const given = parts.filter((_, i) => i !== at).map((s) => (wordless(s) && !s.endsWith('..') ? s.replace(/\.$/, '') : s));
  return { given, ask: parts[at]!, plain: false };
}

export function spokenPrompt(q: Question): string {
  const asked = q.spoken ?? q.prompt;
  return q.kind === 'mistake' ? `${asked} ${q.lines.join('. ')}` : asked;
}

export const isSum = (text: string): boolean => wordless(text);

export function howTo(q: Question, choosing = false): string {
  switch (q.kind) {
    case 'number':
      if (choosing) return 'Pick the right answer.';
      return q.format === 'fraction' ? 'Type a fraction. Use the yellow fraction key for the line.' : 'Type your answer.';
    case 'text':
      return 'Pick the right answer.';
    case 'line':
      return 'Slide the pin to the right place.';
    case 'order':
      return 'Drag the tiles, or tap two to swap them.';
    case 'point':
      return 'Tap the grid to mark the point.';
    case 'mistake':
      return 'Tap the first line that is wrong.';
  }
}

export function rightLine(q: Question): string {
  const answer = answerText(q);
  if (q.kind === 'mistake') return q.why;
  if (q.kind === 'number' && q.prompt.includes('?/')) return q.prompt.replace('?', answer);
  if (q.kind === 'number' && read(q.prompt).plain) return q.prompt.includes('?') ? q.prompt.replace('?', answer) : `${q.prompt} = ${answer}`;
  return q.kind === 'order' ? answer : `The answer is ${answer}.`;
}
