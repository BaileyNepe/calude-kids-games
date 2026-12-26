import { topicsOn, yearOf, type Learner } from '../maths/learner';
import type { Level, Year } from '../maths/types';
import { pick } from './pick';

export type GameLevels<S extends string = string> = Record<S, readonly Year[]>;

const REACH = 1;

export function levelsAt(years: readonly Year[], year: number): Level[] {
  const best = Math.max(...years.filter((y) => y <= year));
  return best >= year - REACH ? years.flatMap((y, i) => (y === best ? [i + 1] : [])) : [];
}

export const skillsIn = <S extends string>(levels: GameLevels<S>): S[] => Object.keys(levels) as S[];

export const openIn = <S extends string>(learner: Learner, levels: GameLevels<S>): S[] =>
  topicsOn(learner, skillsIn(levels)).filter((id) => levelsAt(levels[id as S], yearOf(learner, id)).length) as S[];

export const gameLevel = <S extends string>(learner: Learner, levels: GameLevels<S>, skill: S, rng: () => number): Level => pick(rng, levelsAt(levels[skill], yearOf(learner, skill)));
