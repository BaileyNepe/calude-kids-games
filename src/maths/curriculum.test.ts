import { describe, expect, it } from 'vitest';
import { FIRST_YEAR, LAST_YEAR, newLearner, topicsOn, YEARS, yearOf } from './learner';
import { SKILLS, skillById, STRANDS } from './skills';
import type { Strand } from './types';

const PROBABILITY_STARTS = 5;
const taught = STRANDS.flatMap((strand) => YEARS.filter((year) => strand !== 'Probability' || year >= PROBABILITY_STARTS).map((year) => ({ strand, year })));
const inStrand = (strand: Strand, year: number): string[] => topicsOn(newLearner(year)).filter((id) => skillById(id).strand === strand);

describe('the New Zealand curriculum', () => {
  it.each(SKILLS)('$id climbs through the school years in order', ({ levels }) => {
    const years = levels.map((l) => l.year);
    expect([...years].sort((a, b) => a - b)).toEqual(years);
    expect(years[0]).toBeGreaterThanOrEqual(FIRST_YEAR);
    expect(years.at(-1)).toBeLessThanOrEqual(LAST_YEAR);
    years.slice(1).forEach((year, i) => expect(year - years[i]!).toBeLessThanOrEqual(4));
  });

  it.each(taught)('has $strand for Year $year, close to that year', ({ strand, year }) => {
    const learner = newLearner(year);
    expect(inStrand(strand, year).some((id) => yearOf(learner, id) >= year - 1)).toBe(true);
  });

  it('leaves chance until Year 5', () => {
    for (let year = FIRST_YEAR; year < PROBABILITY_STARTS; year++) expect(inStrand('Probability', year)).toEqual([]);
  });

  it.each(YEARS)('has at least eight levels that belong to Year %i itself', (year) => {
    expect(SKILLS.flatMap((s) => s.levels.filter((l) => l.year === year)).length).toBeGreaterThanOrEqual(8);
  });

  it('gives every topic its own id and name', () => {
    expect(new Set(SKILLS.map((s) => s.id)).size).toBe(SKILLS.length);
    expect(new Set(SKILLS.map((s) => s.name)).size).toBe(SKILLS.length);
    for (const { strand } of SKILLS) expect(STRANDS).toContain(strand);
  });
});
