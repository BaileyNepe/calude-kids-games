import { describe, expect, it } from 'vitest';
import { makeRng } from '../../engine/math';
import { add, compare, rat, sub, type Rat } from '../../maths/rational';
import type { Level } from '../../maths/types';
import { judgeLineUp, judgeMix, judgePour, makeLineUp, makeMix, makePour, type Pour } from './recipes';

const LEVELS: Level[] = [1, 2, 3];
const clean = (texts: string[]): void => {
  for (const text of texts) expect(text).not.toMatch(/NaN|undefined|Infinity|\d\.\d{5,}|\u2014/);
};

function reachable(recipe: Pour): number | null {
  const seen = new Set<string>();
  let edge: Rat[] = [rat(0)];
  for (let pours = 0; pours <= 14 && edge.length; pours++) {
    const next: Rat[] = [];
    for (const level of edge) {
      if (compare(level, recipe.target) === 0) return pours;
      for (const jug of recipe.jugs) {
        const more = add(level, jug.size);
        const key = `${more.n}/${more.d}`;
        if (compare(more, recipe.target) <= 0 && !seen.has(key)) {
          seen.add(key);
          next.push(more);
        }
      }
    }
    edge = next;
  }
  return null;
}

describe.each((['fraction-sums', 'decimals', 'percent'] as const).flatMap((s) => LEVELS.map((l) => [s, l] as const)))('pouring %s at level %i', (skill, level) => {
  const recipes = Array.from({ length: 80 }, (_, i) => makePour(skill, level, makeRng(i * 17 + 3)));

  it('can always be poured in a sensible number of goes', () => {
    for (const r of recipes) {
      const pours = reachable(r);
      expect(pours).not.toBeNull();
      expect(pours!).toBeGreaterThan(1);
      expect(pours!).toBeLessThanOrEqual(9);
      expect(compare(r.target, r.holds)).toBeLessThan(0);
    }
  });

  it('judges the level exactly', () => {
    for (const r of recipes) {
      expect(judgePour(r, r.target).correct).toBe(true);
      expect(judgePour(r, sub(r.target, r.jugs.at(-1)!.size)).message).toContain('little');
      expect(judgePour(r, add(r.target, r.jugs.at(-1)!.size)).message).toContain('much');
      clean([r.order, r.hint, ...r.steps, judgePour(r, rat(0)).message]);
    }
  });
});

describe.each(LEVELS)('mixing at level %i', (level) => {
  const recipes = Array.from({ length: 300 }, (_, i) => makeMix(level, makeRng(i * 13 + 5)));

  it('has whole drops in the right ratio', () => {
    for (const r of recipes) {
      expect(r.answer.reduce((a, b) => a + b, 0)).toBe(r.holds);
      r.answer.forEach((n, i) => expect(n * r.ratio[0]!).toBe(r.answer[0]! * r.ratio[i]!));
      expect(judgeMix(r, r.answer).correct).toBe(true);
      expect(judgeMix(r, r.answer.map((n) => n * 2)).message).toContain('ratio is right');
      expect(judgeMix(r, r.answer.map(() => 0)).correct).toBe(false);
      clean([r.order, r.hint, ...r.steps]);
    }
  });
});

describe.each((['decimals', 'equivalent', 'percent'] as const).flatMap((s) => LEVELS.map((l) => [s, l] as const)))('lining up %s at level %i', (skill, level) => {
  const recipes = Array.from({ length: 200 }, (_, i) => makeLineUp(skill, level, makeRng(i * 11 + 1)));

  it('has one right order and does not start in it', () => {
    for (const r of recipes) {
      const order = r.items.map((_, i) => i).sort((a, b) => compare(r.items[a]!.value, r.items[b]!.value));
      expect(judgeLineUp(r, order).correct).toBe(true);
      expect(judgeLineUp(r, r.items.map((_, i) => i)).correct).toBe(false);
      expect(new Set(r.items.map((i) => i.label)).size).toBe(r.items.length);
      clean([r.order, r.hint, ...r.steps, ...r.items.map((i) => i.label)]);
    }
  });
});
