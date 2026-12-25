import { keepInRange, STAGES } from './learner';
import { makeQuestion } from './questions';
import { SKILLS } from './skills';
import { pick, until, type Rng } from './tools';
import type { Level, Question } from './types';

export const FINDER_LENGTH = 8;
const NOT_KNOWN = 8;
const POOR_SIGNS = ['shapes', 'estimate', 'detective'];
const LEVELS: readonly Level[] = [1, 2, 3];

export interface Tried {
  age: number;
  skill: string;
  correct: boolean;
}

export interface Finder {
  at: number;
  tried: Tried[];
}

export const startFinder = (age: number | null): Finder => ({ at: age === null ? NOT_KNOWN : keepInRange(age - 1), tried: [] });

export const finderDone = ({ tried }: Finder): boolean => tried.length >= FINDER_LENGTH;

export function jump(tried: readonly Tried[]): number {
  return tried.at(-1)?.correct ? 1 : -1;
}

export function finderQuestion({ at, tried }: Finder, rng: Rng = Math.random): Question {
  const fits = SKILLS.filter((s) => !POOR_SIGNS.includes(s.id) && at <= (s.last ?? Infinity)).flatMap((s) => LEVELS.filter((l) => s.ages[l - 1] === at).map((level) => ({ id: s.id, level })));
  const asked = tried.filter((t) => t.age === at).map((t) => t.skill);
  const fresh = fits.filter(({ id }) => !asked.includes(id));
  return until(
    () => {
      const { id, level } = pick(rng, fresh.length ? fresh : fits);
      return makeQuestion(id, level, rng);
    },
    (q) => q.kind === 'number' || q.kind === 'text',
  );
}

export function noteAnswer(finder: Finder, skill: string, correct: boolean): Finder {
  const tried = [...finder.tried, { age: finder.at, skill, correct }];
  return { at: keepInRange(finder.at + jump(tried)), tried };
}

export function foundStage({ tried }: Finder): number {
  const fit = (stage: number): number => tried.filter(({ age, correct }) => correct === (age <= stage)).length;
  return STAGES.reduce((best, stage) => (fit(stage) > fit(best) ? stage : best));
}
