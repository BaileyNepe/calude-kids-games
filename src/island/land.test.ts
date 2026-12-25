import { describe, expect, it } from 'vitest';
import { canStand, COTTAGE, ground, height, JETTY, PATHS, SUB_SPOT } from './land';

describe('the island', () => {
  it('lets you walk every path from end to end', () => {
    for (const path of PATHS) {
      for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1]!;
        const [bx, bz] = path[i]!;
        for (let t = 0; t <= 1; t += 0.05) expect(canStand(ax + (bx - ax) * t, az + (bz - az) * t), `blocked at ${ax + (bx - ax) * t}, ${az + (bz - az) * t}`).toBe(true);
      }
    }
  });

  it('lets you walk the whole jetty but not off it', () => {
    for (let z = 10; z < JETTY.to - 0.3; z += 0.2) expect(canStand(JETTY.x, z), `blocked at z ${z}`).toBe(true);
    expect(canStand(JETTY.x, JETTY.to + 1)).toBe(false);
    expect(canStand(JETTY.x + 2, JETTY.to - 2)).toBe(false);
  });

  it('has no cliffs at the start of the jetty', () => {
    for (let z = 9; z < 14; z += 0.1) expect(Math.abs(ground(JETTY.x, z + 0.1) - ground(JETTY.x, z))).toBeLessThan(0.45);
  });

  it('keeps the submarine in deep enough water and people out of the sea and the cottage', () => {
    expect(height(SUB_SPOT.x, SUB_SPOT.z)).toBeLessThan(-1);
    expect(canStand(0, 40)).toBe(false);
    expect(canStand(COTTAGE.x, COTTAGE.z)).toBe(false);
  });
});
