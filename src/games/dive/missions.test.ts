import { describe, expect, it } from 'vitest';
import { makeRng } from '../../engine/math';
import type { Level } from '../../maths/types';
import { DEPTH_SKILLS, judge, makeMission, markFor } from './missions';

const cases = DEPTH_SKILLS.flatMap((skill) => ([1, 2, 3] as Level[]).map((level) => [skill, level] as const));

describe.each(cases)('%s dives at level %i', (skill, level) => {
  const missions = Array.from({ length: 300 }, (_, i) => makeMission(skill, level, makeRng(i * 31 + 7)));

  it('can always be reached', () => {
    for (const m of missions) {
      expect(m.target).toBeLessThan(0);
      expect(m.target).toBeGreaterThan(m.floor);
      expect(m.start).toBeLessThanOrEqual(0);
      expect(m.start).toBeGreaterThan(m.floor);
      expect(Math.abs(m.start - m.target)).toBeGreaterThan(m.tolerance);
      if (m.tick) expect(Math.abs(Math.round(m.target / m.tick) - m.target / m.tick)).toBeLessThan(1e-6);
    }
  });

  it('has a readable scale', () => {
    for (const m of missions) {
      expect(m.labels[0]).toBe(0);
      expect(m.labels.at(-1)).toBe(m.floor);
      expect(m.labels.length).toBeLessThanOrEqual(11);
      if (m.tick) expect(-m.floor / m.tick).toBeLessThanOrEqual(300);
    }
  });

  it('accepts the target and turns down a miss', () => {
    for (const m of missions) {
      expect(judge(m, m.target).correct).toBe(true);
      const miss = m.target - m.tolerance * 2.5;
      expect(judge(m, miss).correct).toBe(false);
      expect(judge(m, miss).message).toMatch(m.positive ? /^This is \d+\. / : /^This is .* m\. /);
    }
  });

  it('keeps minus signs away from little ones', () => {
    for (const m of missions.filter((x) => x.positive)) {
      for (const label of m.labels) expect(markFor(m, label)).toMatch(/^\d+$/);
      expect(m.order).not.toMatch(/-/);
      expect(Number(m.steps.at(-1)!.match(/\d+/)![0])).toBe(-m.target);
    }
    expect(missions.every((m) => Boolean(m.positive) === ['count', 'sums', 'skip', 'two-digit'].includes(skill))).toBe(true);
  });

  it('writes clean numbers', () => {
    for (const m of missions) for (const text of [m.order, m.hint, ...m.steps]) {
      expect(text).not.toMatch(/NaN|undefined|Infinity|\d\.\d{4,}|--|- -|\u2014|-0\b(?!\.)/);
    }
  });
});
