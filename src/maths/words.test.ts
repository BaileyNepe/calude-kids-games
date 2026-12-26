import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { makeQuestion } from './questions';
import { levelsOf, SKILLS } from './skills';
import { howTo, read, rightLine, spokenPrompt } from './words';

describe('reading a question', () => {
  it('keeps a bare sum whole', () => {
    expect(read('1/4 of 48')).toEqual({ given: [], ask: '1/4 of 48', plain: true });
    expect(read('63.31 - 38.9').plain).toBe(true);
  });

  it('pulls the facts away from what is asked', () => {
    expect(read('A lamp costs $60. The price goes up by 40%. What is the new price?')).toEqual({ given: ['A lamp costs $60.', 'The price goes up by 40%.'], ask: 'What is the new price?', plain: false });
    expect(read('5x + 1 = 3x + 21. What is x?')).toEqual({ given: ['5x + 1 = 3x + 21'], ask: 'What is x?', plain: false });
    expect(read('What comes next? 5, 10, 20, 40, ...')).toEqual({ given: ['5, 10, 20, 40, ...'], ask: 'What comes next?', plain: false });
  });

  it('leaves decimals in one piece', () => {
    expect(read('Round 76.89 to 1 decimal place.').ask).toBe('Round 76.89 to 1 decimal place.');
  });

  it.each(SKILLS)('loses nothing from $id', (topic) => {
    const { id } = topic;
    const rng = makeRng(9);
    for (const level of levelsOf(topic)) {
      for (let i = 0; i < 40; i++) {
        const q = makeQuestion(id, level, rng);
        const { given, ask } = read(q.prompt);
        const squash = (s: string): string => [...s.replace(/[\s.]/g, '')].sort().join('');
        expect(squash([...given, ask].join(''))).toBe(squash(q.prompt));
        expect(ask.length).toBeGreaterThan(0);
        expect(howTo(q)).toMatch(/\.$/);
        expect(rightLine(q)).not.toBe('');
        expect(spokenPrompt(q)).toMatch(q.kind === 'mistake' ? /\?.*\d/ : /\S/);
      }
    }
  });
});
