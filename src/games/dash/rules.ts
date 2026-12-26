import type { Rng } from '../../engine/math';
import type { Winner } from '../../live/match';
import { choices } from '../../maths/questions';
import type { Choice, Picture, Question } from '../../maths/types';

export const GATES = 8;
export const LANES = [0, 1, 2] as const;
export type Lane = (typeof LANES)[number];
export const ROW_GAP = 13;
export const FIRST_ROW = 16;

export type Row = { kind: 'rocks'; lanes: Lane[]; stars: Lane | null } | { kind: 'bar'; stars: Lane | null };

const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;

export function makeRun(leg: number, rng: Rng): Row[] {
  const count = leg === 0 ? 3 : 4;
  return Array.from({ length: count }, (_, i) => {
    const starry = i % 2 === leg % 2;
    if (i > 0 && rng() < 0.36) return { kind: 'bar', stars: starry ? pick(rng, LANES) : null };
    const free = pick(rng, LANES);
    const others = LANES.filter((l) => l !== free);
    const crowded = leg > 1 && rng() < 0.3 + leg * 0.05;
    return { kind: 'rocks', lanes: crowded ? others : [pick(rng, others)], stars: starry ? free : null };
  });
}

const LONGEST = 13;
const CLOSE_UP: readonly Picture['type'][] = ['grid', 'table', 'map', 'mirror', 'moved', 'chart'];

export function gatesFor(question: Question, rng: Rng): Choice[] | null {
  if (question.kind !== 'number' && question.kind !== 'text') return null;
  if (question.picture && CLOSE_UP.includes(question.picture.type)) return null;
  const offered = choices(question, LANES.length, rng);
  if (offered.length > LANES.length) {
    const right = offered.find((c) => c.correct)!;
    const kept = [right, ...offered.filter((c) => !c.correct).slice(0, LANES.length - 1)];
    return fits(offered.filter((c) => kept.includes(c)));
  }
  return offered.length === LANES.length ? fits(offered) : null;
}

const fits = (offered: Choice[]): Choice[] | null => (offered.every((c) => c.label.length <= LONGEST && !/[\^_]/.test(c.label)) ? offered : null);

export function steer(from: Lane, way: -1 | 1, open: readonly Lane[]): Lane {
  const ahead = open.filter((l) => (way > 0 ? l > from : l < from));
  if (!ahead.length) return from;
  return way > 0 ? ahead[0]! : ahead[ahead.length - 1]!;
}

export const nearest = (from: Lane, open: readonly Lane[]): Lane => [...open].sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0] ?? from;

export interface Passed {
  misses: number;
  hinted: boolean;
  seconds: number;
}

export function gateCoins({ misses }: Passed): number {
  if (misses === 0) return 10;
  return misses === 1 ? 5 : 0;
}

export interface Racer {
  clean: number;
  mended: number;
  stars: number;
  first: boolean;
}

export function raceScore({ clean, mended, stars, first }: Racer): number {
  return clean * 20 + mended * 10 + Math.min(stars, 5) + (first ? 4 : 0);
}

export function raceWinner(mine: Racer, theirs: Racer): Winner {
  const ahead = raceScore(mine) - raceScore(theirs);
  if (ahead === 0) return 'both';
  return ahead > 0 ? 'me' : 'friend';
}
