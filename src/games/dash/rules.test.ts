import { describe, expect, it } from 'vitest';
import { makeRng } from '../../engine/math';
import { makeQuestion } from '../../maths/questions';
import { levelsOf, SKILLS } from '../../maths/skills';
import { GATES, gateCoins, gatesFor, LANES, makeRun, nearest, raceWinner, steer, type Racer } from './rules';

describe('the course', () => {
  it('always leaves a way through', () => {
    const rng = makeRng(3);
    const rows = Array.from({ length: 500 }, () => Array.from({ length: GATES }, (_, leg) => makeRun(leg, rng))).flat(2).filter((row) => row.kind !== 'bar');
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter((row) => row.lanes.length >= LANES.length)).toEqual([]);
    expect(rows.filter((row) => row.stars !== null && row.lanes.includes(row.stars))).toEqual([]);
  });

  it('opens with a row you steer round, never a leap', () => {
    const rng = makeRng(8);
    for (let i = 0; i < 100; i++) expect(makeRun(0, rng)[0]!.kind).toBe('rocks');
  });
});

describe('the gates', () => {
  it.each(SKILLS)('have three different answers and one right one for $id', (topic) => {
    const { id } = topic;
    const rng = makeRng(12);
    for (const level of levelsOf(topic)) {
      for (let i = 0; i < 40; i++) {
        const gates = gatesFor(makeQuestion(id, level, rng), rng);
        if (!gates) continue;
        expect(gates).toHaveLength(3);
        expect(new Set(gates.map((g) => g.label)).size).toBe(3);
        expect(gates.filter((g) => g.correct)).toHaveLength(1);
      }
    }
  });

  it.each([['charts', 3], ['duration', 6], ['turns', 5], ['symmetry', 1], ['graphs', 4], ['chance', 5]] as const)('leave the picture for %s level %i to the big card', (id, level) => {
    const rng = makeRng(4);
    const pictured = Array.from({ length: 60 }, () => makeQuestion(id, level, rng)).filter((q) => q.picture);
    expect(pictured.length).toBeGreaterThan(0);
    for (const q of pictured) expect(gatesFor(q, rng)).toBeNull();
  });

  it('only steer to gates that are open', () => {
    expect(steer(1, 1, [0, 1, 2])).toBe(2);
    expect(steer(2, 1, [0, 1, 2])).toBe(2);
    expect(steer(0, 1, [0, 2])).toBe(2);
    expect(steer(2, -1, [0, 2])).toBe(0);
    expect(nearest(1, [2])).toBe(2);
  });

  it('never pay more for a miss', () => {
    const at = (misses: number): number => gateCoins({ misses, hinted: false, seconds: 5 });
    expect(at(0)).toBeGreaterThan(at(1));
    expect(at(1)).toBeGreaterThanOrEqual(at(2));
    expect(at(2)).toBeGreaterThanOrEqual(0);
  });
});

describe('a race', () => {
  const rng = makeRng(6);
  const racer = (first: boolean): Racer => {
    const clean = Math.floor(rng() * (GATES + 1));
    return { clean, mended: Math.floor(rng() * (GATES - clean + 1)), stars: Math.floor(rng() * 40), first };
  };

  it('has the same result on both screens', () => {
    const mirror = { me: 'friend', friend: 'me', both: 'both' } as const;
    for (let i = 0; i < 300; i++) {
      const [a, b] = [racer(i % 2 === 0), racer(i % 2 === 1)];
      expect(raceWinner(b, a)).toBe(mirror[raceWinner(a, b)!]);
    }
  });

  it('goes to the better answers, however fast or starry the other was', () => {
    const quick = { stars: 40, first: true };
    const slow = { stars: 0, first: false };
    expect(raceWinner({ clean: 8, mended: 0, ...slow }, { clean: 7, mended: 1, ...quick })).toBe('me');
    expect(raceWinner({ clean: 5, mended: 1, ...slow }, { clean: 5, mended: 0, ...quick })).toBe('me');
  });

  it('goes to the one who finished first when the answers and stars are level', () => {
    expect(raceWinner({ clean: 6, mended: 1, stars: 3, first: true }, { clean: 6, mended: 1, stars: 3, first: false })).toBe('me');
  });

  it('is a tie when both did exactly the same', () => {
    const one = racer(true);
    expect(raceWinner(one, { ...one })).toBe('both');
  });
});
