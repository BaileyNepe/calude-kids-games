import { describe, expect, it } from 'vitest';
import { DOOR_REACH, doorstep, floorOf, INDOORS } from './indoors';
import { EDGE } from '../live/protocol';
import { canStand, COTTAGE, GARDEN, ground, height, HOUSES, inland, JETTY, outside, PATHS, POND, SUB_SPOT } from './land';

function reachable(from: { x: number; z: number }, stand: (x: number, z: number) => boolean, step = 0.2): (x: number, z: number, near: number) => boolean {
  const seen = new Set<string>();
  const spots: [number, number][] = [[Math.round(from.x / step), Math.round(from.z / step)]];
  for (let i = 0; i < spots.length; i++) {
    const [a, b] = spots[i]!;
    for (const [c, d] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]] as [number, number][]) {
      if (seen.has(`${c},${d}`) || !stand(c * step, d * step)) continue;
      seen.add(`${c},${d}`);
      spots.push([c, d]);
    }
  }
  return (x, z, near) => spots.some(([a, b]) => Math.hypot(a * step - x, b * step - z) < near);
}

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

  it('lets you cross the pond on the stones but not swim in it', () => {
    for (let x = -6; x <= 6; x += 0.2) expect(canStand(POND.x + x, POND.z), `blocked at ${x}`).toBe(true);
    for (let x = -5; x < 5; x += 0.1) expect(Math.abs(ground(POND.x + x + 0.1, POND.z) - ground(POND.x + x, POND.z))).toBeLessThan(0.45);
    expect(canStand(POND.x, POND.z + 1.5)).toBe(false);
    expect(canStand(POND.x, POND.z - 1.5)).toBe(false);
  });

  it('puts the garden and the pond where you can walk to them', () => {
    const near = reachable({ x: 0, z: 5 }, (x, z) => canStand(x, z) && inland(x, z) > 0, 0.4);
    const [plot, shore] = [outside(GARDEN, 0, GARDEN.d / 2 + 1.1), outside(POND, 0, POND.r + 1.5)];
    expect(near(plot.x, plot.z, 0.6)).toBe(true);
    expect(near(shore.x, shore.z, 0.6)).toBe(true);
  });

  it('stays inside the area other players can stand in', () => {
    for (let turn = 0; turn < 6.28; turn += 0.02) expect(inland(Math.cos(turn) * (EDGE - 1), Math.sin(turn) * (EDGE - 1))).toBeLessThan(0);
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

describe('the houses', () => {
  it('each have a front door you can walk to', () => {
    const near = reachable({ x: 0, z: 5 }, (x, z) => canStand(x, z) && inland(x, z) > 0, 0.4);
    for (const house of HOUSES) {
      const step = outside(house, -1, house.d / 2 + 0.6);
      expect(near(step.x, step.z, 0.6), house.id).toBe(true);
    }
  });

  it.each(HOUSES.map(({ id }) => id))('%s has room to walk to everything', (id) => {
    const indoors = INDOORS[id];
    const { stand } = floorOf(indoors);
    const step = doorstep(indoors);
    expect(stand(step.x, step.z + 1.15)).toBe(true);
    const near = reachable({ x: step.x, z: step.z + 1.15 }, stand);
    expect(near(step.x, step.z, DOOR_REACH)).toBe(true);
    expect(near(indoors.main.x, indoors.main.z, indoors.main.reach - 0.3)).toBe(true);
    for (const { x, z } of indoors.beds) expect(near(x, z, 1.4), `cat at ${x}, ${z}`).toBe(true);
    expect(Math.hypot(indoors.main.x - step.x, indoors.main.z - step.z - 1.15)).toBeGreaterThan(indoors.main.reach);
  });
});
