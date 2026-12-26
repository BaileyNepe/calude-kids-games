import { describe, expect, it } from 'vitest';
import { EDGE } from '../live/protocol';
import { MAX_LEVEL } from '../save/cats';
import { findsFor } from '../save/finds';
import { ISLANDS } from '../save/islands';
import { entries, subSpot } from './doors';
import { DOOR_REACH, doorstep, floorOf, INDOORS, TREASURE_ROOM, type Indoors } from './indoors';
import { HOUSE_IDS, isPlot, landFor, outside, POND_SIZE } from './land';
import { PLANS } from './plans';
import { folkSpots, hidingPlaces, POSTS } from './spots';

const PLACES = ISLANDS.map((_, i) => i + 1);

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

describe('the list of islands', () => {
  it('has a plan, games and topics for every island', () => {
    expect(PLANS).toHaveLength(MAX_LEVEL);
    expect(ISLANDS).toHaveLength(MAX_LEVEL);
  });

  it('never repeats a game from the island before, until the last one has them all', () => {
    for (let i = 1; i < ISLANDS.length - 1; i++) expect(ISLANDS[i]!.games.filter((g) => ISLANDS[i - 1]!.games.includes(g)), `island ${i + 1}`).toEqual([]);
    expect(ISLANDS.at(-1)!.games).toHaveLength(12);
  });

  it('gives every island a different shape', () => {
    const outlines = PLACES.map((place) => {
      const { bounds } = landFor(place);
      return [bounds.west, bounds.east, bounds.north, bounds.south, bounds.size].join();
    });
    expect(new Set(outlines).size).toBe(MAX_LEVEL);
  });
});

describe.each(PLACES)('island %i', (place) => {
  const land = landFor(place);
  const { games } = ISLANDS[place - 1]!;
  const doors = entries(land, games);
  const folk = folkSpots(land, doors);
  const near = reachable(land.start, land.stand, 0.4);

  it('has room for each of its games and nothing left over', () => {
    expect(doors.map((d) => d.id).filter((id) => (games as readonly string[]).includes(id)).sort()).toEqual([...games].sort());
    expect(land.plots.map((p) => p.id).sort()).toEqual(games.filter(isPlot).sort());
  });

  it('lets you walk every path from end to end', () => {
    for (const path of land.paths) for (let i = 1; i < path.length; i++) {
      const [[ax, az], [bx, bz]] = [path[i - 1]!, path[i]!];
      for (let t = 0; t <= 1; t += 0.05) expect(land.stand(ax + (bx - ax) * t, az + (bz - az) * t), `blocked at ${ax + (bx - ax) * t}, ${az + (bz - az) * t}`).toBe(true);
    }
  });

  it('lets you walk to every door and back out of it', () => {
    for (const { id, at, reach, leave } of doors) {
      expect(near(at.x, at.z, reach - 0.2), `cannot reach ${id}`).toBe(true);
      expect(land.stand(leave.x, leave.z), `stuck leaving ${id}`).toBe(true);
      expect(near(leave.x, leave.z, 0.6), `cut off leaving ${id}`).toBe(true);
    }
  });

  it('puts the islanders where you can talk to them', () => {
    for (const post of POSTS) {
      expect(land.stand(folk[post].x, folk[post].z), post).toBe(true);
      expect(near(folk[post].x, folk[post].z, 1.2), post).toBe(true);
    }
  });

  it('hides every decoration somewhere you can walk to, in a new spot for each player', () => {
    const spots = new Set<string>();
    for (let luck = 1; luck <= 25; luck++) {
      const hidden = hidingPlaces(land, doors, folk, place, luck);
      expect(hidden.map((h) => h.find.id).sort()).toEqual(findsFor(place).map((f) => f.id).sort());
      for (const { x, z, find } of hidden) {
        expect(near(x, z, 1.4), `${find.id} with luck ${luck}`).toBe(true);
        for (const door of doors) expect(Math.hypot(door.at.x - x, door.at.z - z), `${find.id} beside ${door.id}`).toBeGreaterThan(door.reach);
        spots.add(`${x.toFixed(1)},${z.toFixed(1)}`);
      }
      expect(hidingPlaces(land, doors, folk, place, luck)).toEqual(hidden);
    }
    expect(spots.size).toBeGreaterThan(60);
  });

  it('lets you walk the whole jetty but not off it', () => {
    const { jetty } = land;
    for (let z = 0; z < jetty.long - 0.3; z += 0.2) {
      const { x, z: deep } = outside(jetty, 0, z);
      expect(land.stand(x, deep), `blocked ${z} m along`).toBe(true);
      const next = outside(jetty, 0, z + 0.1);
      expect(Math.abs(land.ground(next.x, next.z) - land.ground(x, deep))).toBeLessThan(0.45);
    }
    for (const [x, z] of [[0, jetty.long + 1], [2, jetty.long - 2], [-2, jetty.long - 2]] as const) {
      const off = outside(jetty, x, z);
      expect(land.stand(off.x, off.z)).toBe(false);
    }
  });

  it('lets you cross the pond on the stones but not swim in it', () => {
    for (let z = -POND_SIZE - 0.5; z <= POND_SIZE + 0.5; z += 0.2) {
      const { x, z: at } = outside(land.pond, 0, z);
      expect(land.stand(x, at), `blocked at ${z}`).toBe(true);
    }
    for (const side of [-1.5, 1.5]) {
      const { x, z } = outside(land.pond, side, 0);
      expect(land.stand(x, z)).toBe(false);
    }
  });

  it('stays inside the area other players can stand in', () => {
    for (let at = -EDGE; at <= EDGE; at += 0.5) for (const [x, z] of [[at, EDGE - 1], [at, 1 - EDGE], [EDGE - 1, at], [1 - EDGE, at]] as const) expect(land.shoreline(x, z), `${x}, ${z}`).toBeLessThan(0);
  });

  it('keeps swimmers in the water and people out of the sea and the houses', () => {
    if (games.includes('dive')) {
      const { x, z } = subSpot(land);
      expect(land.height(x, z)).toBeLessThan(-1);
    }
    expect(games.includes('dash')).toBe(land.plan.ride !== undefined);
    if (land.plan.ride) expect(land.height(...land.plan.ride.swim)).toBeLessThan(-0.6);
    expect(land.stand(EDGE, EDGE)).toBe(false);
    for (const { x, z } of land.houses) expect(land.stand(x, z)).toBe(false);
  });
});

describe('inside the houses', () => {
  it.each<[string, Indoors]>([...HOUSE_IDS.map((id): [string, Indoors] => [id, INDOORS[id]]), ['cottage with a chest', TREASURE_ROOM]])('%s has room to walk to everything', (_, indoors) => {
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
