import { nextSkill, pitch, type Learner } from './learner';
import { makeQuestion } from './questions';
import type { Rng } from './tools';
import type { Question } from './types';

export const CHALLENGE_LENGTH = 10;
export const CHALLENGE_PASS = 8;
const TO_PRACTISE = 3;

export interface Mark {
  skill: string;
  correct: boolean;
}

export function challengeQuestion(learner: Learner, marks: readonly Mark[], now: number, rng: Rng = Math.random): Question {
  const skill = nextSkill(learner, now, rng, undefined, marks.at(-1)?.skill);
  return makeQuestion(skill, pitch(learner, skill), rng);
}

export const score = (marks: readonly Mark[]): number => marks.filter((m) => m.correct).length;
export const passed = (marks: readonly Mark[]): boolean => score(marks) >= CHALLENGE_PASS;

export function toPractise(marks: readonly Mark[]): string[] {
  const missed = marks.filter((m) => !m.correct).map((m) => m.skill);
  const times = (id: string): number => missed.filter((m) => m === id).length;
  return [...new Set(missed)].sort((a, b) => times(b) - times(a)).slice(0, TO_PRACTISE);
}
