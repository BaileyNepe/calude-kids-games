import { clamp, smoothstep } from '../engine/math';

export type Point = readonly [x: number, z: number];
export type Blob = readonly [x: number, z: number, r: number];
export type Shore = (x: number, z: number) => number;

const TAU = Math.PI * 2;

export function polygon(points: readonly Point[]): Shore {
  const xs = Float64Array.from(points, ([x]) => x);
  const zs = Float64Array.from(points, ([, z]) => z);
  return (x, z) => {
    let best = Infinity;
    let inside = false;
    for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
      const ax = xs[i]!;
      const az = zs[i]!;
      const ex = xs[j]! - ax;
      const ez = zs[j]! - az;
      const wx = x - ax;
      const wz = z - az;
      const t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1)));
      const dx = wx - ex * t;
      const dz = wz - ez * t;
      const far = dx * dx + dz * dz;
      if (far < best) best = far;
      if (az > z !== az + ez > z && x < (ex * wz) / ez + ax) inside = !inside;
    }
    return inside ? Math.sqrt(best) : -Math.sqrt(best);
  };
}

export const around = (radius: (turn: number) => number, x = 0, z = 0, count = 72): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const turn = (i / count) * TAU;
    return [x + Math.cos(turn) * radius(turn), z + Math.sin(turn) * radius(turn)];
  });

export const disc = (cx: number, cz: number, r: number): Shore => (x, z) => r - Math.hypot(x - cx, z - cz);

export function capsule(ax: number, az: number, bx: number, bz: number, r: number, far = r): Shore {
  const [ex, ez] = [bx - ax, bz - az];
  return (x, z) => {
    const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
    return r + (far - r) * t - Math.hypot(x - ax - ex * t, z - az - ez * t);
  };
}

export const join = (soft: number, ...shores: readonly Shore[]): Shore => (x, z) =>
  shores.map((shore) => shore(x, z)).reduce((a, b) => {
    const blend = clamp(0.5 + (0.5 * (a - b)) / soft, 0, 1);
    return b + (a - b) * blend + soft * blend * (1 - blend);
  });

export const cut = (soft: number, whole: Shore, hole: Shore): Shore => {
  const both = join(soft, (x, z) => -whole(x, z), hole);
  return (x, z) => -both(x, z);
};

export const wavy = (shore: Shore, size: number, seed: number): Shore => (x, z) =>
  shore(x, z) + size * (Math.sin(x * 0.31 + seed) * Math.cos(z * 0.27 - seed * 2) + 0.5 * Math.sin((x + z) * 0.52 + seed * 3));

export function star(points: number, out: number, dent: number, x = 0, z = 0, turn = -Math.PI / 2, jag = 0): Point[] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = turn + (i / (points * 2)) * TAU;
    const r = i % 2 ? dent + jag * 0.5 * Math.sin(i * 2.3) : out + jag * Math.sin(i * 1.7 + 1);
    return [x + Math.cos(a) * r, z + Math.sin(a) * r];
  });
}

export const heart = (size: number, x = 0, z = 0): Point[] =>
  Array.from({ length: 64 }, (_, i) => {
    const t = (i / 64) * TAU;
    return [x + size * Math.sin(t) ** 3, z - (size / 16) * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];
  });

export const arc = (radius: number, thick: number, from: number, to: number, x = 0, z = 0): Shore => (px, pz) => {
  const middle = (from + to) / 2;
  const half = (to - from) / 2;
  const turn = Math.atan2(pz - z, px - x);
  const off = Math.atan2(Math.sin(turn - middle), Math.cos(turn - middle));
  if (Math.abs(off) <= half) return thick - Math.abs(Math.hypot(px - x, pz - z) - radius);
  const end = middle + Math.sign(off) * half;
  return thick - Math.hypot(px - x - Math.cos(end) * radius, pz - z - Math.sin(end) * radius);
};

export const mound = (cx: number, cz: number, wide: number, tall: number): Shore => (x, z) => tall * smoothstep(wide, 0, Math.hypot(x - cx, z - cz));

export interface Span {
  x: number;
  z: number;
  turn: number;
  w: number;
  d: number;
}

export function between([ax, az, ar]: Blob, [bx, bz, br]: Blob, w: number, onto = 3): Span {
  const long = Math.hypot(bx - ax, bz - az);
  const middle = (ar + long - br) / 2 / long;
  return { x: ax + (bx - ax) * middle, z: az + (bz - az) * middle, turn: Math.atan2(bx - ax, bz - az), w, d: long - ar - br + onto * 2 };
}
