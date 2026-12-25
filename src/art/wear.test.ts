import { describe, expect, it } from 'vitest';
import type { Look } from './looks';
import { LEVELS } from '../save/cats';
import { dressed, knownWear, SLOTS, WEAR, wearFor, wearItem } from './wear';

const look: Look = { id: 'girl', name: 'Mira', body: 'girl', skin: 1, hair: 'Hair_Buns', hairColor: 2, bloom: 'cream', eyes: 'blue', outfit: 'Peasant', top: 3, trim: 4, legs: 5, boots: 6 };

describe('clothes', () => {
  it('has a unique id, a name and a fair price for everything', () => {
    expect(new Set(WEAR.map((w) => w.id)).size).toBe(WEAR.length);
    for (const w of WEAR) {
      expect(w.id.startsWith(`${w.slot}-`)).toBe(true);
      expect(w.name.length).toBeLessThan(20);
      expect(w.price).toBeGreaterThan(0);
    }
    for (const slot of SLOTS) expect(WEAR.filter((w) => w.slot === slot).length).toBeGreaterThan(3);
  });

  it('opens something new at every level and something for every rack at the start', () => {
    for (const { number } of LEVELS) expect(wearFor(number).length, `level ${number}`).toBeGreaterThan(1);
    for (const slot of SLOTS) {
      expect(wearFor(1).some((w) => w.slot === slot)).toBe(true);
      const levels = WEAR.filter((w) => w.slot === slot).map((w) => w.level);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    }
  });

  it('changes only the part that was put on', () => {
    expect(dressed(look, {})).toEqual(look);
    expect(dressed(look, { shoes: 'shoes-red' })).toMatchObject({ outfit: 'Peasant', top: 3, legs: 5, boots: wearItem('shoes-red')!.slot === 'shoes' ? 0xf0435a : 0 });
    expect(dressed(look, { top: 'top-forest' })).toMatchObject({ outfit: 'Ranger', legsCut: 'Peasant', legs: 5 });
    expect(dressed(look, { top: 'top-forest', legs: 'legs-mint' })).toMatchObject({ outfit: 'Ranger', legsCut: 'Ranger' });
    expect(look.top).toBe(3);
  });

  it('ignores clothes it does not know', () => {
    expect(knownWear({ top: 'top-sunny', legs: 'top-sunny', head: 'crown-of-doom', hair: 7 })).toEqual({ top: 'top-sunny' });
    expect(knownWear('top-sunny')).toEqual({});
  });
});
