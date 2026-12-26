import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { newLearner, YEARS } from '../maths/learner';
import { skillById } from '../maths/skills';
import { BALANCE_LEVELS } from './balance/loads';
import { BRIDGE_LEVELS } from './bridge/gaps';
import { DEPTH_LEVELS } from './dive/missions';
import { FACTORY_LEVELS } from './factory/boxes';
import { BED_LEVELS } from './garden/beds';
import { gameLevel, levelsAt, openIn, skillsIn, type GameLevels } from './levels';
import { MARKET_LEVELS } from './market/orders';
import { POST_LEVELS } from './post/streets';
import { STEP_LEVELS } from './potion/recipes';
import { PYRAMID_LEVELS } from './pyramid/blocks';
import { ROCKET_LEVELS } from './rocket/launches';
import { STONE_LEVELS } from './stones/trails';

const WORKSHOPS: Record<string, GameLevels> = { balance: BALANCE_LEVELS, bridge: BRIDGE_LEVELS, dive: DEPTH_LEVELS, factory: FACTORY_LEVELS, garden: BED_LEVELS, market: MARKET_LEVELS, post: POST_LEVELS, pyramid: PYRAMID_LEVELS, rocket: ROCKET_LEVELS, stones: STONE_LEVELS };
const STEPS: Record<string, GameLevels> = { 'potion pour': STEP_LEVELS.pour, 'potion mix': STEP_LEVELS.mix, 'potion line-up': STEP_LEVELS['line-up'] };
const every = Object.entries({ ...WORKSHOPS, ...STEPS }).flatMap(([game, levels]) => skillsIn(levels).map((skill) => ({ game, skill, years: levels[skill]! })));

describe('the school years of each puzzle', () => {
  it.each(every)('$game $skill goes up with the topic, and every puzzle can come up', ({ skill, years }) => {
    const topic = skillById(skill).levels.map((l) => l.year);
    expect([...years].sort((a, b) => a - b)).toEqual([...years]);
    expect(years[0]).toBeGreaterThanOrEqual(topic[0]!);
    expect(years.at(-1)).toBeLessThanOrEqual(topic.at(-1)!);
    const met = new Set(topic.flatMap((year) => (year < years[0]! ? [] : levelsAt(years, year))));
    expect([...met].sort((a, b) => a - b)).toEqual(years.map((_, i) => i + 1));
  });

  it('never asks a puzzle from a later year than the child', () => {
    const rng = makeRng(5);
    for (const year of YEARS) for (const levels of Object.values({ ...WORKSHOPS, ...STEPS })) for (const skill of openIn(newLearner(year), levels)) {
      const asked = levels[skill]![gameLevel(newLearner(year), levels, skill, rng) - 1]!;
      expect(asked).toBeLessThanOrEqual(year);
      expect(asked).toBeGreaterThanOrEqual(year - 3);
    }
  });

  it.each(Object.entries(WORKSHOPS))('%s has at least two topics open in every year', (_, levels) => {
    for (const year of YEARS) expect(openIn(newLearner(year), levels).length, `Year ${year}`).toBeGreaterThanOrEqual(2);
  });

  it('gives a potion something to do in every year', () => {
    for (const year of YEARS) expect(Object.values(STEPS).flatMap((levels) => openIn(newLearner(year), levels)).length, `Year ${year}`).toBeGreaterThanOrEqual(2);
  });
});
