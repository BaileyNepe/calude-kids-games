export interface Ground {
  stand(x: number, z: number): boolean;
  inland(x: number, z: number): number;
  height(x: number, z: number): number;
  deckAt(x: number, z: number): unknown;
  start: { x: number; z: number };
}

type Spot = readonly [number, number];
const HALF = 54;
const ACROSS = HALF * 2 + 1;
const BETWEEN = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

class Heap {
  private readonly items: { at: number; cost: number }[] = [];

  push(at: number, cost: number): void {
    const { items } = this;
    items.push({ at, cost });
    for (let i = items.length - 1; i > 0;) {
      const up = (i - 1) >> 1;
      if (items[up]!.cost <= items[i]!.cost) return;
      [items[up], items[i]] = [items[i]!, items[up]!];
      i = up;
    }
  }

  pop(): { at: number; cost: number } | undefined {
    const { items } = this;
    const top = items[0];
    const last = items.pop();
    if (!top || !last || !items.length) return top;
    items[0] = last;
    for (let i = 0; ;) {
      const [l, r] = [i * 2 + 1, i * 2 + 2];
      let least = i;
      if (l < items.length && items[l]!.cost < items[least]!.cost) least = l;
      if (r < items.length && items[r]!.cost < items[least]!.cost) least = r;
      if (least === i) return top;
      [items[least], items[i]] = [items[i]!, items[least]!];
      i = least;
    }
  }
}

const cellOf = (x: number, z: number): number => (Math.round(z) + HALF) * ACROSS + Math.round(x) + HALF;
const spotOf = (at: number): [number, number] => [(at % ACROSS) - HALF, Math.floor(at / ACROSS) - HALF];

function smooth(points: Spot[]): Spot[] {
  let line = points;
  for (let pass = 0; pass < 2; pass++) {
    line = line.flatMap((p, i): Spot[] => {
      const q = line[i + 1];
      if (!q) return [p];
      const near = (t: number): Spot => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      return i === 0 ? [p, near(0.75)] : i === line.length - 2 ? [near(0.25)] : [near(0.25), near(0.75)];
    });
  }
  return line;
}

function thin(points: Spot[], slack: number): Spot[] {
  if (points.length < 3) return points;
  const [a, b] = [points[0]!, points.at(-1)!];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let [far, at] = [0, 0];
  points.forEach(([x, z], i) => {
    const off = Math.abs((b[0] - a[0]) * (a[1] - z) - (a[0] - x) * (b[1] - a[1])) / long;
    if (off > far) [far, at] = [off, i];
  });
  return far <= slack ? [a, b] : [...thin(points.slice(0, at + 1), slack).slice(0, -1), ...thin(points.slice(at), slack)];
}

function clear(land: Ground, line: readonly Spot[]): boolean {
  return line.slice(1).every(([x, z], i) => {
    const [a, b] = line[i]!;
    const steps = Math.ceil(Math.hypot(x - a, z - b) / 0.1);
    return Array.from({ length: steps + 1 }, (_, k) => k / steps).every((t) => land.stand(a + (x - a) * t, b + (z - b) * t));
  });
}

function tidy(land: Ground, line: Spot[]): Spot[] {
  const tries = [thin(smooth(thin(line, 0.8)), 0.12), thin(smooth(thin(line, 0.4)), 0.06), smooth(line), line];
  return tries.find((one) => clear(land, one)) ?? line;
}

export function findPaths(land: Ground, goals: readonly { x: number; z: number }[]): Spot[][] {
  const cells = ACROSS * ACROSS;
  const cost = new Float32Array(cells);
  const tall = new Float32Array(cells);
  const tight = new Uint8Array(cells);
  for (let at = 0; at < cells; at++) {
    const [x, z] = spotOf(at);
    const inside = land.inland(x, z);
    tall[at] = land.height(x, z);
    tight[at] = WAYS.some(([dx, dz]) => !land.stand(x + dx * 0.8, z + dz * 0.8)) ? 1 : 0;
    cost[at] = !land.stand(x, z) ? Infinity : land.deckAt(x, z) ? 1 : 1 + 5 * Math.max(0, 1 - inside / 5) + tight[at]! * 4;
  }
  const trodden = new Uint8Array(cells);
  trodden[cellOf(land.start.x, land.start.z)] = 1;
  const paths: Spot[][] = [];
  const best = new Float32Array(cells);
  const from = new Int32Array(cells);
  const order = [...goals].sort((a, b) => Math.hypot(a.x - land.start.x, a.z - land.start.z) - Math.hypot(b.x - land.start.x, b.z - land.start.z));
  for (const goal of order) {
    best.fill(Infinity);
    from.fill(-1);
    const queue = new Heap();
    const first = cellOf(goal.x, goal.z);
    best[first] = 0;
    queue.push(first, 0);
    for (let next = queue.pop(); next; next = queue.pop()) {
      const { at } = next;
      if (next.cost > best[at]! + 0.001) continue;
      if (trodden[at]) {
        const line: Spot[] = [];
        for (let c = at; c >= 0; c = from[c]!) {
          trodden[c] = 1;
          line.push(spotOf(c));
        }
        if (land.stand(goal.x, goal.z)) line[line.length - 1] = [goal.x, goal.z];
        if (line.length > 1) paths.push(tidy(land, line));
        break;
      }
      const [x, z] = spotOf(at);
      for (const [dx, dz] of WAYS) {
        if (Math.abs(x + dx) > HALF || Math.abs(z + dz) > HALF) continue;
        const to = cellOf(x + dx, z + dz);
        if ((tight[at] || tight[to]) && !BETWEEN.every((t) => land.stand(x + dx * t, z + dz * t))) continue;
        const total = next.cost + Math.hypot(dx, dz) * (cost[to]! + Math.abs(tall[to]! - tall[at]!) * 2);
        if (total >= best[to]!) continue;
        best[to] = total;
        from[to] = at;
        queue.push(to, total);
      }
    }
  }
  return paths;
}
