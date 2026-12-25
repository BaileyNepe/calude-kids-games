import { clamp, fbm, smoothstep } from '../engine/math';

export const BAY = { x: 10, z: 25, r: 12 };
export const JETTY = { x: 10, from: 11.4, to: 23.4, half: 1.02, top: 0.62 };
export const SUB_SPOT = { x: 13.2, z: 20.6 };
export const POND = { x: -22, z: 9.4, r: 3.5, turn: Math.PI / 2, half: 0.5, top: 0.2 };
export const COTTAGE = { x: -9.5, z: -1.5, turn: 0.75 };
export const PATHS: [number, number][][] = [
  [[0, 5], [4, 8.5], [9, 10.2], [10, 12.5]],
  [[0, 5], [-3, 3.2], [-6.6, 1.6]],
  [[0, 5], [1.5, 0], [2.6, -5], [2.4, -9]],
  [[2.6, -5], [8, -4.6], [12, -4]],
  [[9, 10.2], [13, 9], [17, 6.8]],
  [[-3, 3.2], [-6, 6.6], [-11, 9], [-16.4, 9.4]],
  [[-11, 9], [-15, 5.6], [-16.6, 1], [-17.4, -4]],
];

export interface Box {
  x: number;
  z: number;
  turn: number;
  w: number;
  d: number;
}
export type House = 'cottage' | 'cathouse' | 'dressing';
export const HOUSES: (Box & { id: House })[] = [
  { id: 'cottage', ...COTTAGE, w: 4.6, d: 4.6 },
  { id: 'cathouse', x: 2.2, z: -12.6, turn: -0.12, w: 4.6, d: 6.6 },
  { id: 'dressing', x: 14, z: -5.6, turn: -0.75, w: 4.6, d: 4.6 },
];
export const GARDEN: Box = { x: -21.8, z: -4.6, turn: Math.PI / 2, w: 7.4, d: 5.2 };
export const LIGHTHOUSE = { x: 19.5, z: 5.5, r: 1.9, turn: -1.1 };
export const STALLS: Box[] = [
  { x: 6.2, z: 1.2, turn: -0.7, w: 2.1, d: 1.2 },
  { x: 9.8, z: 3.4, turn: -0.5, w: 2.1, d: 1.2 },
];

export function inland(x: number, z: number): number {
  const turn = Math.atan2(z, x);
  const edge = 25 + 2.4 * Math.sin(turn * 3 + 1) + 1.4 * Math.sin(turn * 5 + 2) + 10 * smoothstep(0.15, 0.75, -Math.cos(turn));
  const shore = edge - Math.hypot(x, z);
  const bay = Math.hypot(x - BAY.x, z - BAY.z) - BAY.r;
  const both = Math.min(shore, bay);
  const blend = clamp(0.5 + (0.5 * (bay - shore)) / 3, 0, 1);
  return Math.min(both - 3 * blend * (1 - blend) * 0.5, (Math.hypot(x - POND.x, z - POND.z) - POND.r) * 2.4);
}

export function height(x: number, z: number): number {
  const inside = inland(x, z);
  if (inside < 0) return Math.max(-5, inside * 0.24 - 0.02);
  const beach = 0.42 * smoothstep(0, 3.4, inside) + 0.45 * smoothstep(3, 7.5, inside);
  const hill = smoothstep(-11, -21, z + x * 0.12) * smoothstep(1, 8, inside) * (1.6 + 2.6 * fbm(x * 0.11 + 5, z * 0.11 + 2, 3));
  const bumps = smoothstep(5, 9, inside) * (fbm(x * 0.16, z * 0.16, 3) - 0.45) * 0.5;
  return beach + hill + bumps;
}

export const onJetty = (x: number, z: number, slack = 0): boolean => Math.abs(x - JETTY.x) < JETTY.half + slack && z > JETTY.from - 0.2 && z < JETTY.to + slack;

export const onStones = (x: number, z: number): boolean => Math.abs(z - POND.z) < POND.half && Math.abs(x - POND.x) < POND.r + 0.6;

export const ground = (x: number, z: number): number => (onJetty(x, z) ? Math.max(JETTY.top, height(x, z)) : onStones(x, z) ? Math.max(POND.top, height(x, z)) : height(x, z));

export function pathNear(x: number, z: number): number {
  let best = Infinity;
  for (const path of PATHS) {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1]!;
      const [bx, bz] = path[i]!;
      const [dx, dz] = [bx - ax, bz - az];
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  }
  return best;
}

export function insideBox(box: Box, x: number, z: number, slack = 0): boolean {
  const [dx, dz] = [x - box.x, z - box.z];
  const [c, s] = [Math.cos(box.turn), Math.sin(box.turn)];
  return Math.abs(dx * c - dz * s) < box.w / 2 + slack && Math.abs(dx * s + dz * c) < box.d / 2 + slack;
}

export const built = (x: number, z: number, slack = 0): boolean =>
  [...HOUSES, ...STALLS, GARDEN].some((b) => insideBox(b, x, z, slack)) || Math.hypot(x - LIGHTHOUSE.x, z - LIGHTHOUSE.z) < LIGHTHOUSE.r + slack;

export function canStand(x: number, z: number): boolean {
  if (onJetty(x, z, -0.22) || onStones(x, z)) return true;
  return height(x, z) > 0.07 && !built(x, z, 0.32);
}

export function outside(box: Pick<Box, 'x' | 'z' | 'turn'>, x: number, z: number): { x: number; z: number } {
  const [c, s] = [Math.cos(box.turn), Math.sin(box.turn)];
  return { x: box.x + x * c + z * s, z: box.z - x * s + z * c };
}

export interface Floor {
  stand(x: number, z: number): boolean;
  height(x: number, z: number): number;
  follow(x: number, z: number): boolean;
  roam(x: number, z: number): boolean;
}

export const ISLAND: Floor = {
  stand: canStand,
  height: ground,
  follow: (x, z) => canStand(x, z) && inland(x, z) > 0.9,
  roam: (x, z) => canStand(x, z) && inland(x, z) > 4,
};
