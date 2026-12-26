import { makeRng, range } from '../engine/math';
import { findsFor, type Find } from '../save/finds';
import type { Entry } from './doors';
import type { Post } from './islanders';
import { outside, POND_SIZE, type Land, type Pose } from './land';

export const POSTS: readonly Post[] = ['jetty', 'cottage', 'dressing', 'pond'];
const APART = 4;
const CLEAR = 3.1;

const gap = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const doorGap = (doors: readonly Entry[], spot: { x: number; z: number }): number => Math.min(...doors.map(({ at }) => gap(at, spot)));

export function folkSpots(land: Land, doors: readonly Entry[]): Record<Post, Pose> {
  if (land.plan.folk) return land.plan.folk;
  const [cottage, , dressing] = land.houses;
  const homes: Record<Post, { x: number; z: number }> = {
    jetty: outside(land.jetty, 0, -1),
    cottage: outside(cottage!, 0, cottage!.d / 2 + 1.5),
    dressing: outside(dressing!, 0, dressing!.d / 2 + 1.5),
    pond: outside(land.pond, 0, POND_SIZE + 1.5),
  };
  const taken: Pose[] = [];
  const find = (home: { x: number; z: number }): Pose => {
    let best: { pose: Pose; score: number } | null = null;
    for (let out = 1.5; out <= 9; out += 0.5) for (let turn = 0; turn < 6.28; turn += 0.35) {
      const spot = { x: home.x + Math.sin(turn) * out, z: home.z + Math.cos(turn) * out };
      const path = land.pathNear(spot.x, spot.z);
      if (path < 1.05 || path > 4 || !land.stand(spot.x, spot.z) || land.inland(spot.x, spot.z) < 1.2 || land.built(spot.x, spot.z, 0.9)) continue;
      if (land.deckAt(spot.x, spot.z, 1) || doorGap(doors, spot) < CLEAR || taken.some((t) => gap(t, spot) < APART) || gap(land.start, spot) < CLEAR) continue;
      const score = out + Math.abs(path - 1.5) * 2;
      if (!best || score < best.score) best = { pose: { ...spot, turn: Math.atan2(home.x - spot.x, home.z - spot.z) }, score };
    }
    if (!best) throw new Error(`Nowhere to stand on ${land.jetty.x}`);
    taken.push(best.pose);
    return best.pose;
  };
  return Object.fromEntries(POSTS.map((post) => [post, find(homes[post])])) as Record<Post, Pose>;
}

export type Cover = 'bush' | 'mound' | 'crate';

export interface Hiding {
  find: Find;
  cover: Cover;
  x: number;
  z: number;
  turn: number;
}

export function hidingPlaces(land: Land, doors: readonly Entry[], folk: Record<Post, Pose>, place: number, luck: number): Hiding[] {
  const rng = makeRng(luck + place * 7919);
  const finds = findsFor(place).map((find) => ({ find, roll: rng() })).sort((a, b) => a.roll - b.roll);
  const { west, east, north, south } = land.bounds;
  const out: Hiding[] = [];
  for (let tries = 0; out.length < finds.length && tries < 12000; tries++) {
    const ease = tries / 12000;
    const spot = { x: range(rng, west, east), z: range(rng, north, south) };
    const inside = land.inland(spot.x, spot.z);
    if (inside < 1.4 || !land.stand(spot.x, spot.z) || land.built(spot.x, spot.z, 1) || land.deckAt(spot.x, spot.z, 1.2)) continue;
    if (land.pathNear(spot.x, spot.z) < 4.6 - ease * 2.4 || doorGap(doors, spot) < 5 - ease * 1.4) continue;
    if (Object.values(folk).some((f) => gap(f, spot) < 4) || out.some((h) => gap(h, spot) < 17 - ease * 9) || gap(land.start, spot) < 8) continue;
    const cover: Cover = inside < 4.2 ? 'mound' : rng() < 0.62 ? 'bush' : 'crate';
    out.push({ find: finds[out.length]!.find, cover, ...spot, turn: rng() * 6.28 });
  }
  return out;
}

export function whereabouts(land: Land, spot: { x: number; z: number }): string {
  const marks: [string, { x: number; z: number }][] = [
    ['the jetty', land.jetty], ['the pond', land.pond], ['the lighthouse', land.lighthouse],
    ['the cottage', land.houses[0]!], ['the cat house', land.houses[1]!], ['the dressing room', land.houses[2]!],
  ];
  return marks.sort((a, b) => gap(a[1], spot) - gap(b[1], spot))[0]![0];
}
