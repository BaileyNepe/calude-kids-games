import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { skillById } from '../maths/skills';
import type { Level } from '../maths/types';
import { num, rat } from '../maths/rational';
import { BALANCE_SKILLS, fewest as fewestWeights, judgeLoad, makeLoad, MOST_WEIGHTS, weigh } from './balance/loads';
import { BRIDGE_SKILLS, judgeGap, makeGap, type Gap } from './bridge/gaps';
import { FACTORY_SKILLS, judgeBatch, makeBatch, MOST_SWEETS } from './factory/boxes';
import { BED_SKILLS, judgeBed, makeBedPlan, MOST } from './garden/beds';
import { fewest, GOODS, judgeOrder, makeOrder, MARKET_SKILLS, MOST_ON_TRAY, price, type Good, type Tray } from './market/orders';
import { houseName, judgeDrop, makeStreet, POST_SKILLS } from './post/streets';
import { BLOCKS, FITS, judgeBlocks, makeQuarry, PYRAMID_SKILLS } from './pyramid/blocks';
import { judgeLaunch, makeLaunch, reading, ROCKET_SKILLS, time, turn } from './rocket/launches';
import type { Puzzle } from './rounds';
import { HOPS, judgeHop, makeTrail, SHOWN, STONE_SKILLS } from './stones/trails';

const LEVELS: Level[] = [1, 2, 3];
const each = <S extends string>(skills: readonly S[]): (readonly [S, Level])[] => skills.flatMap((s) => LEVELS.map((l) => [s, l] as const));
const many = <T>(make: (rng: () => number) => T): T[] => Array.from({ length: 300 }, (_, i) => make(makeRng(i * 37 + 11)));

const reads = (p: Puzzle): void => {
  for (const text of [p.order, p.hint, ...p.steps]) expect(text).not.toMatch(/NaN|undefined|Infinity|null|\d\.\d{3,}|\u2014|\b1 (flowers|rows|apples|cupcakes|pears|carrots|boxes|sweets|tens|ones|hundreds|jumps|houses|sides|tanks|blocks)\b/);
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
      const verdicts = Array.from({ length: MOST * MOST }, (_, i) => judgeBed(b, Math.floor(i / MOST) + 1, (i % MOST) + 1));
      expect(verdicts.filter(({ message }) => /NaN|undefined|\b1 (rows|flowers)\b/.test(message))).toEqual([]);
      const works = verdicts.filter(({ correct }) => correct).length;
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

describe.each(each(POST_SKILLS))('owl post: %s at level %i', (skill, level) => {
  const streets = many((rng) => makeStreet(skill, level, rng));

  it('has one right house, and the owl does not start there', () => {
    for (const s of streets) {
      const names = s.up.flatMap((_, y) => s.across.map((__, x) => houseName(s, { x, y })));
      expect(new Set(names).size).toBe(names.length);
      const right = s.up.flatMap((_, y) => s.across.map((__, x) => ({ x, y }))).filter((spot) => judgeDrop(s, spot).correct);
      expect(right).toEqual([s.at]);
      expect(s.start).not.toEqual(s.at);
      reads(s);
    }
  });

  it('does not write the number on the right house, unless the child is just learning to read numbers', () => {
    for (const s of streets) if (s.up.length === 1 && !(skill === 'count' && level === 1) && !(skill === 'place' && level === 3)) expect(s.shown).not.toContain(s.at.x);
  });
});

const picks = (count: number): number[][] => Array.from({ length: 2 ** count }, (_, bits) => Array.from({ length: count }, (__, i) => i).filter((i) => bits & (1 << i)));

describe.each(each(BRIDGE_SKILLS))('snow bridges: %s at level %i', (skill, level) => {
  const gaps = many((rng) => makeGap(skill, level, rng));

  it('can be crossed, and says so when a bridge is too short or too long', () => {
    for (const g of gaps) {
      expect(new Set(g.planks.map((p) => p.name)).size).toBe(g.planks.length);
      expect(g.planks.every((p) => p.size.n > 0 && num(p.size) < num(g.gap.size))).toBe(true);
      const works = picks(g.planks.length).filter((p) => judgeGap(g, p).correct);
      expect(works.length).toBeGreaterThan(0);
      const odd = picks(g.planks.length).slice(1).map((p) => judgeGap(g, p)).filter(({ correct, message, left }) => correct !== (left.n === 0) || (!correct && !message.includes(left.n > 0 ? 'short' : 'long')) || /NaN|undefined|\d\.\d{3,}/.test(message));
      expect(odd).toEqual([]);
      reads(g);
    }
  });
});

describe('snow bridges: fractions', () => {
  it('adds them up properly', () => {
    const plank = (n: number, d: number) => ({ size: rat(n, d), name: `${n}/${d}` });
    const gap = { skill: 'fraction-sums', level: 3, order: '', hint: '', steps: [''], laid: [], gap: { size: rat(17, 12), name: '1 5/12' }, planks: [plank(2, 3), plank(3, 4), plank(1, 2)] } satisfies Gap;
    expect(judgeGap(gap, [0, 1]).correct).toBe(true);
    expect(judgeGap(gap, [0, 2]).message).toBe('2/3 + 1/2 = 1 1/6. It is too short.');
  });
});

describe.each(each(ROCKET_SKILLS))('rocket launches: %s at level %i', (skill, level) => {
  const launches = many((rng) => makeLaunch(skill, level, rng));

  it('can be set on the dial', () => {
    for (const l of launches) {
      const { least, most, steps, start } = l.dial;
      expect(l.want).toBeGreaterThanOrEqual(least);
      expect(l.want).toBeLessThanOrEqual(most);
      expect((l.want - start) % steps[0]!).toBe(0);
      expect(l.want).not.toBe(start);
      expect(judgeLaunch(l, l.want).correct).toBe(true);
      expect(judgeLaunch(l, turn(l.dial, l.want, l.want === most ? -steps[0]! : steps[0]!)).correct).toBe(false);
      reads(l);
    }
  });

  it('agrees with a sum worked out by the computer', () => {
    for (const l of launches) {
      const sum = /^Work out (.*)\. Set/.exec(l.order)?.[1];
      if (!sum || /power/.test(sum)) continue;
      const code = sum.replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/²/g, '**2').replace(/³/g, '**3').replace(/×/g, '*').replace(/÷/g, '/');
      expect(Function(`return ${code}`)()).toBe(l.want);
    }
  });
});

describe('the launch clock', () => {
  it('reads like a clock and goes round', () => {
    const { dial } = makeLaunch('clock', 3, makeRng(4));
    expect([0, 30, 65, 719].map(time)).toEqual(['12:00', '12:30', '1:05', '11:59']);
    expect(turn(dial, 0, -5)).toBe(715);
    expect(turn(dial, 715, 5)).toBe(0);
    expect(reading(dial, 65)).toBe('1:05');
  });
});

describe.each(each(BALANCE_SKILLS))('balance temple: %s at level %i', (skill, level) => {
  const loads = many((rng) => makeLoad(skill, level, rng));

  it('can be balanced, and tips when it is not', () => {
    for (const l of loads) {
      expect(l.answer).toBeGreaterThan(0);
      if (l.kind === 'solve') {
        expect(l.answer).toBeLessThanOrEqual(l.most);
        const works = Array.from({ length: l.most }, (_, i) => i + 1).filter((box) => judgeLoad(l, { box, added: [] }).correct);
        expect(works).toEqual([l.answer]);
        expect(l.left.boxes).toBeLessThanOrEqual(6);
      } else {
        const added = fewestWeights(l.answer, l.shelf);
        expect(added.length).toBeGreaterThan(0);
        expect(added.length).toBeLessThan(MOST_WEIGHTS);
        expect(judgeLoad(l, { box: 0, added }).correct).toBe(true);
        expect(judgeLoad(l, { box: 0, added: added.slice(1) }).tip).toBeLessThan(0);
        expect(judgeLoad(l, { box: 0, added: [...added, l.shelf[0]!] }).tip).toBeGreaterThan(0);
        expect(weigh(l.left, 0) - weigh(l.right, 0)).toBe(l.answer);
      }
      reads(l);
    }
  });
});

describe.each(each(PYRAMID_SKILLS))('pyramid blocks: %s at level %i', (skill, level) => {
  const quarries = many((rng) => makeQuarry(skill, level, rng));

  it('has exactly three blocks that fit, all different', () => {
    for (const q of quarries) {
      expect(q.blocks).toHaveLength(BLOCKS);
      const right = q.blocks.flatMap((b, i) => (b.fits ? [i] : []));
      expect(right).toHaveLength(FITS);
      expect(judgeBlocks(q, right).correct).toBe(true);
      expect(judgeBlocks(q, right.slice(1)).message).toMatch(/Find 1 more/);
      q.blocks.forEach((b, i) => {
        if (b.fits) return;
        expect(judgeBlocks(q, [right[0]!, right[1]!, i]).message).toBe(b.why);
        expect(b.why).toMatch(/\w/);
      });
      if (!(skill === 'shapes')) expect(new Set(q.blocks.map((b) => JSON.stringify(b.face))).size).toBe(BLOCKS);
      reads(q);
    }
  });
});

const worth = (text: string, n: number): number => Function('n', `return ${text.replace(/×/g, '*').replace(/(\d)n/g, '$1*n').replace(/(\d)\(/g, '$1*(')}`)(n) as number;

describe('pyramid blocks: algebra', () => {
  it('only takes blocks that are worth the same whatever n is', () => {
    for (const level of LEVELS) for (const q of many((rng) => makeQuarry('expressions', level, rng))) {
      const want = /same as (.*)\.$/.exec(q.order)![1]!;
      for (const b of q.blocks) expect([2, 5, 11].every((n) => worth(b.name, n) === worth(want, n))).toBe(b.fits);
    }
  });
});

describe.each(each(FACTORY_SKILLS))('candy factory: %s at level %i', (skill, level) => {
  const batches = many((rng) => makeBatch(skill, level, rng));

  it('can be packed with the dials', () => {
    for (const b of batches) {
      expect(b.want).toHaveLength(b.knobs.length);
      b.want.forEach((n, i) => {
        const { least, most, start, fixed } = b.knobs[i]!;
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(Math.max(least, 1));
        expect(n).toBeLessThanOrEqual(most);
        if (fixed) expect(n).toBe(start);
      });
      if (b.kind === 'mix') {
        expect(b.sweets).toBeLessThanOrEqual(MOST_SWEETS);
        expect(b.want.reduce((x, y) => x + y)).toBe(b.size ?? b.sweets);
      }
      expect(judgeBatch(b, b.want).correct).toBe(true);
      const off = b.want.map((n, i) => (i === b.want.length - 1 ? n + 1 : n));
      expect(judgeBatch(b, off).correct).toBe(false);
      expect(judgeBatch(b, off).message).not.toMatch(/NaN|undefined|\b1 (sweets|boxes)\b/);
      reads(b);
    }
  });
});

describe('every age', () => {
  it.each([5, 6, 7, 8, 9, 10, 11, 12, 13, 14])('has something to do in each new game at %i', (age) => {
    const suits = (skill: string): boolean => skillById(skill).ages[0] <= age && age <= (skillById(skill).last ?? 14);
    for (const skills of [STONE_SKILLS, BED_SKILLS, MARKET_SKILLS, POST_SKILLS, BRIDGE_SKILLS, ROCKET_SKILLS, BALANCE_SKILLS, PYRAMID_SKILLS, FACTORY_SKILLS]) expect(skills.some(suits), `${skills}`).toBe(true);
  });
});
