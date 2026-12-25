import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { finderDone, FINDER_LENGTH, finderQuestion, foundStage, noteAnswer, startFinder, type Finder } from './finder';
import { STAGES } from './learner';
import { skillById } from './skills';

function play(start: number | null, right: (age: number) => boolean, seed = 1): Finder {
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
    expect(play(9, () => true).tried).toHaveLength(FINDER_LENGTH);
    expect(FINDER_LENGTH).toBeLessThanOrEqual(10);
  });

  it.each(STAGES)('asks age %i questions when it is at age %i', (age) => {
    const rng = makeRng(age);
    for (let i = 0; i < 60; i++) {
      const q = finderQuestion({ at: age, tried: [] }, rng);
      expect(skillById(q.skill).ages[q.level - 1]).toBe(age);
      expect(['number', 'text']).toContain(q.kind);
    }
  });

  it.each(STAGES)('finds a child who works at age %i and told us their age', (age) => {
    const found = foundStage(play(age, (asked) => asked <= age));
    expect(Math.abs(found - age)).toBeLessThanOrEqual(1);
  });

  it.each(STAGES)('gets close to age %i with no age given', (age) => {
    const found = foundStage(play(null, (asked) => asked <= age));
    expect(Math.abs(found - age)).toBeLessThanOrEqual(2);
  });

  it('finds a child who is well ahead of, or behind, their age', () => {
    expect(foundStage(play(7, (asked) => asked <= 11))).toBeGreaterThanOrEqual(10);
    expect(foundStage(play(12, (asked) => asked <= 8))).toBeLessThanOrEqual(9);
  });

  it('forgives one slip', () => {
    let asked = 0;
    const found = foundStage(play(10, (age) => age <= 10 && ++asked !== 2));
    expect(Math.abs(found - 10)).toBeLessThanOrEqual(1);
  });

  it('never leaves ages 5 to 14', () => {
    for (const right of [true, false]) for (const age of [5, 14, null]) for (const t of play(age, () => right).tried) expect(STAGES).toContain(t.age);
  });
});
