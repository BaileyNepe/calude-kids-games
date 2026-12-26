import { nextSkill, pitch, topicsOn, type Learner } from './learner';
import { makeQuestion } from './questions';
import type { Story } from './story';
import type { Rng } from './tools';
import type { Question } from './types';

export const CHALLENGE_LENGTH = 10;
export const CHALLENGE_PASS = 8;
const TO_PRACTISE = 3;
const ENOUGH = 3;

export interface Mark {
  skill: string;
  correct: boolean;
}

export interface Test {
  topics: readonly string[];
  story: Story;
}

export function challengeQuestion(learner: Learner, { topics, story }: Test, marks: readonly Mark[], now: number, rng: Rng = Math.random): Question {
  const own = topicsOn(learner, topics);
  const skill = nextSkill(learner, now, rng, own.length >= ENOUGH ? own : topicsOn(learner), marks.at(-1)?.skill, own);
  return makeQuestion(skill, pitch(learner, skill), rng, story);
}

export const score = (marks: readonly Mark[]): number => marks.filter((m) => m.correct).length;
export const passed = (marks: readonly Mark[]): boolean => score(marks) >= CHALLENGE_PASS;

export function toPractise(marks: readonly Mark[]): string[] {
  const missed = marks.filter((m) => !m.correct).map((m) => m.skill);
  const times = (id: string): number => missed.filter((m) => m === id).length;
  return [...new Set(missed)].sort((a, b) => times(b) - times(a)).slice(0, TO_PRACTISE);
}
