import type { Shore } from '../island/shapes';

const REACH = 58;
const STEP = 1.6;
const COUNT = Math.ceil((REACH * 2) / STEP);

export interface Outline {
  path: string;
  west: number;
  east: number;
  north: number;
  south: number;
}

export function outline(shore: Shore, inland: number): Outline {
  const at = (i: number): number => -REACH + i * STEP;
  const rows = Array.from({ length: COUNT + 1 }, (_, j) => Array.from({ length: COUNT + 1 }, (_, i) => shore(at(i), at(j)) - inland));
  const next = new Map<string, string>();
  const points = new Map<string, readonly [number, number]>();
  const flat = (i: number, j: number): string => {
    const [a, b] = [rows[j]![i]!, rows[j]![i + 1]!];
    const key = `h${i},${j}`;
    points.set(key, [at(i) + (STEP * a) / (a - b), at(j)]);
    return key;
  };
  const tall = (i: number, j: number): string => {
    const [a, b] = [rows[j]![i]!, rows[j + 1]![i]!];
    const key = `v${i},${j}`;
    points.set(key, [at(i), at(j) + (STEP * a) / (a - b)]);
    return key;
  };
  for (let j = 0; j < COUNT; j++) {
    for (let i = 0; i < COUNT; i++) {
      const sides = [() => flat(i, j), () => tall(i + 1, j), () => flat(i, j + 1), () => tall(i, j)];
      const corners = [rows[j]![i]! > 0, rows[j]![i + 1]! > 0, rows[j + 1]![i + 1]! > 0, rows[j + 1]![i]! > 0];
      corners.forEach((land, k) => {
        if (!land || corners[(k + 1) % 4]) return;
        let back = k;
        while (corners[(back + 3) % 4]) back = (back + 3) % 4;
        next.set(sides[k]!(), sides[(back + 3) % 4]!());
      });
    }
  }
  let path = '';
  const box = { west: REACH, east: -REACH, north: REACH, south: -REACH };
  while (next.size) {
    const loop: string[] = [];
    let [key] = next.keys();
    while (key !== undefined && next.has(key)) {
      const [x, z] = points.get(key)!;
      loop.push(`${x.toFixed(1)} ${z.toFixed(1)}`);
      box.west = Math.min(box.west, x);
      box.east = Math.max(box.east, x);
      box.north = Math.min(box.north, z);
      box.south = Math.max(box.south, z);
      const to = next.get(key);
      next.delete(key);
      key = to;
    }
    if (loop.length > 3) path += `M${loop.join('L')}Z`;
  }
  return { path, ...box };
}
