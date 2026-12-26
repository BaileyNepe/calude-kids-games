import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { ISLANDS } from '../save/islands';
import { newLearner, topicsOn, YEARS } from './learner';
import { answerText, makeQuestion } from './questions';
import { levelsOf, SKILLS, skillById } from './skills';
import { STORIES, storyFor } from './story';

const WORDED = ['divide', 'percent', 'gst', 'ratio', 'negatives', 'data', 'spread', 'groups', 'area', 'count'];

describe('island stories', () => {
  it('has one for every island', () => {
    expect(STORIES).toHaveLength(ISLANDS.length);
    expect(new Set(STORIES.map((s) => s.trip.riders + s.finders.who)).size).toBe(ISLANDS.length);
  });

  it('changes the words of a question but never the maths', () => {
    for (const id of WORDED) for (const level of levelsOf(skillById(id))) for (let seed = 1; seed < 40; seed++) {
      const numbers = (text: string): string => (text.match(/\d[\d.,]*/g) ?? []).join(' ').replace(/[.,](?= |$)/g, '');
      const [a, b] = [storyFor(3), storyFor(9)].map((story) => makeQuestion(id, level, makeRng(seed), story));
      expect(numbers(a!.prompt), `${a!.prompt} | ${b!.prompt}`).toBe(numbers(b!.prompt));
      expect(answerText(a!).replace(/[^\d./-]/g, '')).toBe(answerText(b!).replace(/[^\d./-]/g, ''));
    }
  });

  it('never leaves a gap in the wording', () => {
    for (const story of STORIES) for (const skill of SKILLS) for (const level of levelsOf(skill)) for (let seed = 1; seed < 12; seed++) {
      const q = makeQuestion(skill.id, level, makeRng(seed), story);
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

  it('use every topic somewhere', () => {
    const used = new Set(ISLANDS.flatMap((i) => i.topics));
    expect(SKILLS.map((s) => s.id).filter((id) => !used.has(id))).toEqual([]);
  });

  it('are not the same set on any two islands', () => {
    expect(new Set(ISLANDS.map((i) => [...i.topics].sort().join())).size).toBe(ISLANDS.length);
  });

  it.each(YEARS)('give a child in Year %i something to do on every island', (year) => {
    for (const { topics } of ISLANDS) expect(topicsOn(newLearner(year), topics).length, topics.join()).toBeGreaterThanOrEqual(2);
  });
});
