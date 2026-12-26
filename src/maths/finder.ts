import { keepInRange, YEARS } from './learner';
import { makeQuestion } from './questions';
import { SKILLS } from './skills';
import { pick, until, type Rng } from './tools';
import type { Question } from './types';

export const FINDER_LENGTH = 8;
const NOT_KNOWN = 4;
const POOR_SIGNS = ['shapes', 'estimate', 'detective', 'maori', 'units', 'duration', 'turns', 'symmetry', 'charts'];

export interface Tried {
  year: number;
  skill: string;
  correct: boolean;
}

export interface Finder {
  at: number;
  tried: Tried[];
}

export const startFinder = (year: number | null): Finder => ({ at: year === null ? NOT_KNOWN : keepInRange(year - 1), tried: [] });

export const finderDone = ({ tried }: Finder): boolean => tried.length >= FINDER_LENGTH;

export function jump(tried: readonly Tried[]): number {
  return tried.at(-1)?.correct ? 1 : -1;
}

export function finderQuestion({ at, tried }: Finder, rng: Rng = Math.random): Question {
  const fits = SKILLS.filter((s) => !POOR_SIGNS.includes(s.id)).flatMap(({ id, levels }) => levels.flatMap(({ year }, i) => (year === at ? [{ id, level: i + 1 }] : [])));
  const asked = tried.filter((t) => t.year === at).map((t) => t.skill);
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
  const tried = [...finder.tried, { year: finder.at, skill, correct }];
  return { at: keepInRange(finder.at + jump(tried)), tried };
}

export function foundStage({ tried }: Finder): number {
  const fit = (stage: number): number => tried.filter(({ year, correct }) => correct === (year <= stage)).length;
  return YEARS.reduce((best, year) => (fit(year) > fit(best) ? year : best));
}
