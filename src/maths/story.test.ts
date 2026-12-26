import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { ISLANDS } from '../save/islands';
import { newLearner, STAGES, topicsOn } from './learner';
import { answerText, makeQuestion } from './questions';
import { SKILLS } from './skills';
import { STORIES, storyFor } from './story';

const WORDED = ['divide', 'percent', 'ratio', 'negatives', 'data', 'groups', 'money', 'area', 'count'];

describe('island stories', () => {
  it('has one for every island', () => {
    expect(STORIES).toHaveLength(ISLANDS.length);
    expect(new Set(STORIES.map((s) => s.trip.riders + s.finders.who)).size).toBe(ISLANDS.length);
  });

  it('changes the words of a question but never the maths', () => {
    for (const id of WORDED) for (const level of [1, 2, 3] as const) for (let seed = 1; seed < 40; seed++) {
      const numbers = (text: string): string => (text.match(/\d[\d.,]*/g) ?? []).join(' ').replace(/[.,](?= |$)/g, '');
      const [a, b] = [storyFor(3), storyFor(9)].map((story) => makeQuestion(id, level, makeRng(seed), story));
      if (id === 'money' && level === 3) continue;
      expect(numbers(a!.prompt), `${a!.prompt} | ${b!.prompt}`).toBe(numbers(b!.prompt));
      expect(answerText(a!).replace(/[^\d./-]/g, '')).toBe(answerText(b!).replace(/[^\d./-]/g, ''));
    }
  });

  it('never leaves a gap in the wording', () => {
    for (const story of STORIES) for (const { id } of SKILLS) for (const level of [1, 2, 3] as const) for (let seed = 1; seed < 12; seed++) {
      const q = makeQuestion(id, level, makeRng(seed), story);
      const all = [q.prompt, q.hint, ...q.steps].join(' ');
      expect(all, all).not.toMatch(/undefined|\[object|NaN| {2}| \.(?!\.)| a [aeio][a-z]+ is | a [aeio][a-z]+ costs/);
    }
  });
});

describe('island topics', () => {
  it('are real topics with no repeats', () => {
    for (const { topics } of ISLANDS) {
      expect(new Set(topics).size).toBe(topics.length);
      for (const id of topics) expect(SKILLS.some((s) => s.id === id), id).toBe(true);
    }
  });

  it('are not the same set on any two islands', () => {
    expect(new Set(ISLANDS.map((i) => [...i.topics].sort().join())).size).toBe(ISLANDS.length);
  });

  it.each(STAGES)('give a child of %i something to do on every island', (age) => {
    for (const { topics } of ISLANDS) expect(topicsOn(newLearner(age), topics).length, topics.join()).toBeGreaterThanOrEqual(2);
  });
});
