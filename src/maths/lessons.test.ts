import { describe, expect, it } from 'vitest';
import { ideaFor } from './ideas';
import { makeLesson, sameQuestion } from './lessons';
import { answerText, makeQuestion } from './questions';
import { levelsOf, SKILLS } from './skills';

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the ideas', () => {
  describe.each(SKILLS)('$id', (topic) => {
    const { id: skill } = topic;

    it.each(levelsOf(topic))('level %i explains every question', (level) => {
      const rng = seeded(level * 7 + 1);
      for (let i = 0; i < 150; i++) {
        const idea = ideaFor(makeQuestion(skill, level, rng));
        expect(idea.length).toBeLessThan(150);
        expect(idea).not.toMatch(/—/);
      }
    });

    it.each(levelsOf(topic))('level %i gives an example and a different turn with the same idea', (level) => {
      const rng = seeded(level * 13 + 5);
      for (let i = 0; i < 12; i++) {
        const { example, turn, idea } = makeLesson(skill, level, rng);
        expect(turn.kind).toBe(example.kind);
        expect(ideaFor(turn)).toBe(idea);
        expect(sameQuestion(turn, example)).toBe(false);
        expect(example.steps).toHaveLength(3);
        if (turn.kind !== 'mistake' && !turn.prompt.endsWith('⁰')) expect(answerText(turn)).not.toBe(answerText(example));
      }
    });
  });
});
