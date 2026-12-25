import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { skillById } from '../maths/skills';
import type { Level } from '../maths/types';
import { BED_SKILLS, judgeBed, makeBedPlan, MOST } from './garden/beds';
import { fewest, GOODS, judgeOrder, makeOrder, MARKET_SKILLS, MOST_ON_TRAY, price, type Good, type Tray } from './market/orders';
import type { Puzzle } from './rounds';
import { HOPS, judgeHop, makeTrail, SHOWN, STONE_SKILLS } from './stones/trails';

const LEVELS: Level[] = [1, 2, 3];
const each = <S extends string>(skills: readonly S[]): (readonly [S, Level])[] => skills.flatMap((s) => LEVELS.map((l) => [s, l] as const));
const many = <T>(make: (rng: () => number) => T): T[] => Array.from({ length: 300 }, (_, i) => make(makeRng(i * 37 + 11)));

const reads = (p: Puzzle): void => {
  for (const text of [p.order, p.hint, ...p.steps]) expect(text).not.toMatch(/NaN|undefined|Infinity|null|\d\.\d{3,}|\u2014|\b1 (flowers|rows|apples|cupcakes|pears|carrots)\b/);
  expect(p.steps.length).toBeGreaterThan(0);
};

describe.each(each(STONE_SKILLS))('stepping stones: %s at level %i', (skill, level) => {
  const trails = many((rng) => makeTrail(skill, level, rng));

  it('offers one right stone and two wrong ones at every hop', () => {
    for (const t of trails) {
      expect(t.shown).toHaveLength(SHOWN);
      expect(t.answers).toHaveLength(HOPS);
      t.options.forEach((options, hop) => {
        expect(new Set(options).size).toBe(3);
        expect(options.filter((o) => judgeHop(t, hop, o))).toHaveLength(1);
        expect(options.every((o) => Number.isInteger(o) && Math.abs(o) < 1000)).toBe(true);
      });
      if (skill !== 'sequences') expect([...t.shown, ...t.options.flat()].every((n) => n >= 0)).toBe(true);
      reads(t);
    }
  });

  it('puts the right stone in every place', () => {
    const places = new Set(trails.flatMap((t) => t.options.map((o, hop) => o.indexOf(t.answers[hop]!))));
    expect([...places].sort()).toEqual([0, 1, 2]);
  });

  it('does not give the answer away before the last step', () => {
    for (const t of trails) expect(t.order).not.toContain(String(t.steps[0]));
  });
});

describe.each(each(BED_SKILLS))('garden beds: %s at level %i', (skill, level) => {
  const beds = many((rng) => makeBedPlan(skill, level, rng));

  it('can be planted, and says what is wrong when it is not', () => {
    for (const b of beds) {
      expect(b.rows).toBeGreaterThan(0);
      expect(b.rows).toBeLessThanOrEqual(MOST);
      expect(b.each).toBeLessThanOrEqual(MOST);
      expect(judgeBed(b, b.rows, b.each).correct).toBe(true);
      let works = 0;
      for (let r = 1; r <= MOST; r++) for (let e = 1; e <= MOST; e++) {
        const verdict = judgeBed(b, r, e);
        if (verdict.correct) works++;
        expect(verdict.message).not.toMatch(/NaN|undefined|\b1 (rows|flowers)\b/);
      }
      expect(works).toBeGreaterThan(0);
      expect(works).toBeLessThanOrEqual(b.fixedRows ? MOST : 2);
      if (b.fixedRows) expect(b.fixedRows).toBe(b.rows);
      reads(b);
    }
  });
});

describe('garden beds: area', () => {
  it('takes a bed either way round when only area and perimeter are given', () => {
    for (const b of many((rng) => makeBedPlan('area', 2, rng))) expect(judgeBed(b, b.each, b.rows).correct).toBe(true);
  });
});

describe.each(each(MARKET_SKILLS))('market orders: %s at level %i', (skill, level) => {
  const orders = many((rng) => makeOrder(skill, level, rng));

  it('can be filled from what is on the shelf', () => {
    for (const o of orders) {
      const tray: Tray = o.kind === 'coins' ? fewest(o.cents, o.purse) : GOODS.flatMap((g) => Array<Good>(o.wants[g] ?? 0).fill(g));
      expect(tray.length).toBeGreaterThan(0);
      expect(tray.length).toBeLessThanOrEqual(MOST_ON_TRAY);
      expect(judgeOrder(o, tray).correct).toBe(true);
      expect(judgeOrder(o, tray.slice(1)).correct).toBe(false);
      expect(judgeOrder(o, [...tray, tray[0]!]).message).toMatch(/much|fewer/);
      if (o.kind === 'goods') expect(Object.keys(o.wants).every((g) => o.shelf.includes(g as Good))).toBe(true);
      else {
        expect(o.cents % 10).toBe(0);
        expect(tray.length).toBeLessThanOrEqual(9);
      }
      reads(o);
    }
  });
});

describe('prices', () => {
  it('reads like a price tag', () => {
    expect([50, 100, 170, 2000].map(price)).toEqual(['50c', '$1', '$1.70', '$20']);
  });
});

describe('every age', () => {
  it.each([5, 6, 7, 8, 9, 10, 11, 12, 13, 14])('has something to do in each new game at %i', (age) => {
    const suits = (skill: string): boolean => skillById(skill).ages[0] <= age && age <= (skillById(skill).last ?? 14);
    for (const skills of [STONE_SKILLS, BED_SKILLS, MARKET_SKILLS]) expect(skills.some(suits), `${skills}`).toBe(true);
  });
});
