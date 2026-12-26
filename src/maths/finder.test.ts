import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { finderDone, FINDER_LENGTH, finderQuestion, foundStage, noteAnswer, startFinder, type Finder } from './finder';
import { YEARS } from './learner';
import { levelOf } from './skills';

function play(start: number | null, right: (year: number) => boolean, seed = 1): Finder {
  const rng = makeRng(seed);
  let finder = startFinder(start);
  while (!finderDone(finder)) {
    const q = finderQuestion(finder, rng);
    finder = noteAnswer(finder, q.skill, right(finder.at));
  }
  return finder;
}

describe('finding a level', () => {
  it('asks a short, quick set of questions', () => {
    expect(play(5, () => true).tried).toHaveLength(FINDER_LENGTH);
    expect(FINDER_LENGTH).toBeLessThanOrEqual(10);
  });

  it.each(YEARS)('asks Year %i questions when it is at Year %i', (year) => {
    const rng = makeRng(year);
    for (let i = 0; i < 60; i++) {
      const q = finderQuestion({ at: year, tried: [] }, rng);
      expect(levelOf(q.skill, q.level).year).toBe(year);
      expect(['number', 'text']).toContain(q.kind);
    }
  });

  it.each(YEARS)('finds a child who works at Year %i and told us their year', (year) => {
    const found = foundStage(play(year, (asked) => asked <= year));
    expect(Math.abs(found - year)).toBeLessThanOrEqual(1);
  });

  it.each(YEARS)('gets close to Year %i with no year given', (year) => {
    const found = foundStage(play(null, (asked) => asked <= year));
    expect(Math.abs(found - year)).toBeLessThanOrEqual(2);
  });

  it('finds a child who is well ahead of, or behind, their year', () => {
    expect(foundStage(play(3, (asked) => asked <= 7))).toBeGreaterThanOrEqual(6);
    expect(foundStage(play(8, (asked) => asked <= 4))).toBeLessThanOrEqual(5);
  });

  it('forgives one slip', () => {
    let asked = 0;
    const found = foundStage(play(6, (year) => year <= 6 && ++asked !== 2));
    expect(Math.abs(found - 6)).toBeLessThanOrEqual(1);
  });

  it('never leaves Years 1 to 10', () => {
    for (const right of [true, false]) for (const year of [1, 10, null]) for (const t of play(year, () => right).tried) expect(YEARS).toContain(t.year);
  });
});
