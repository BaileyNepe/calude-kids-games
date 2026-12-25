import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { CHALLENGE_LENGTH, CHALLENGE_PASS, challengeQuestion, passed, toPractise, type Mark } from './challenge';
import { newLearner, onlyTopic } from './learner';
import { skillById } from './skills';

const marks = (right: number): Mark[] => Array.from({ length: CHALLENGE_LENGTH }, (_, i) => ({ skill: 'times', correct: i < right }));

describe('the lighthouse challenge', () => {
  it('needs eight out of ten', () => {
    expect(passed(marks(CHALLENGE_PASS))).toBe(true);
    expect(passed(marks(CHALLENGE_PASS - 1))).toBe(false);
  });

  it.each([5, 7, 10, 14])('asks questions a child of %i can meet', (stage) => {
    const rng = makeRng(stage);
    const seen: Mark[] = [];
    for (let i = 0; i < 80; i++) {
      const q = challengeQuestion(newLearner(stage), seen, 0, rng);
      expect(skillById(q.skill).ages[q.level - 1]!).toBeLessThanOrEqual(stage);
      expect(q.skill).not.toBe(seen.at(-1)?.skill);
      seen.push({ skill: q.skill, correct: true });
    }
  });

  it('keeps to the topics that are switched on', () => {
    const learner = onlyTopic(newLearner(11), 'percent');
    for (let i = 0; i < 20; i++) expect(challengeQuestion(learner, [], 0).skill).toBe('percent');
  });

  it('says what to practise, most missed first', () => {
    const missed: Mark[] = [{ skill: 'times', correct: false }, { skill: 'ratio', correct: false }, { skill: 'ratio', correct: false }, { skill: 'data', correct: true }];
    expect(toPractise(missed)).toEqual(['ratio', 'times']);
  });
});
