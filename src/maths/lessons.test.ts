import { describe, expect, it } from 'vitest';
import { IDEAS, ideaFor } from './ideas';
import { makeLesson, sameQuestion } from './lessons';
import { answerText, makeQuestion } from './questions';
import { SKILLS } from './skills';
import type { Level } from './types';

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEVELS: readonly Level[] = [1, 2, 3];

describe('the ideas', () => {
  it('cover every topic and nothing else', () => {
    expect(Object.keys(IDEAS).sort()).toEqual(SKILLS.map((s) => s.id).sort());
  });

  describe.each(SKILLS.map((s) => s.id))('%s', (skill) => {
    it.each(LEVELS)('level %i explains every question', (level) => {
      const rng = seeded(level * 7 + 1);
      for (let i = 0; i < 150; i++) {
        const idea = ideaFor(makeQuestion(skill, level, rng));
        expect(idea.length).toBeLessThan(150);
        expect(idea).not.toMatch(/—/);
      }
    });

    it.each(LEVELS)('level %i gives an example and a different turn with the same idea', (level) => {
      const rng = seeded(level * 13 + 5);
      for (let i = 0; i < 12; i++) {
        const { example, turn, idea } = makeLesson(skill, level, rng);
        expect(turn.kind).toBe(example.kind);
        expect(ideaFor(turn)).toBe(idea);
        expect(sameQuestion(turn, example)).toBe(false);
        expect(example.steps).toHaveLength(3);
        if (turn.kind !== 'mistake') expect(answerText(turn)).not.toBe(answerText(example));
      }
    });
  });
});
