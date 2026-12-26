import { clamp, fbm, smoothstep } from '../engine/math';
import { PLANS, type Plan } from './plans';
import { findPaths } from './paths';

export interface Pose {
  x: number;
  z: number;
  turn: number;
}
export interface Box extends Pose {
  w: number;
  d: number;
}
export interface Deck extends Box {
  top: number;
  arch?: number;
  inset?: number;
}
export interface Start {
  x: number;
  z: number;
  yaw: number;
  facing: number;
}

const CAMERA_ROOM = 7.5;

export const inView = (arrivals: readonly Start[], x: number, z: number, wide: number): boolean =>
  arrivals.some((from) => {
    const [ahead, across] = [Math.sin(from.yaw), Math.cos(from.yaw)];
    const back = clamp((x - from.x) * ahead + (z - from.z) * across, 0, CAMERA_ROOM);
    return Math.hypot(x - from.x - ahead * back, z - from.z - across * back) < wide;
  });

export type House = 'cottage' | 'cathouse' | 'dressing';
export const HOUSE_SIZES: Record<House, { w: number; d: number }> = { cottage: { w: 4.6, d: 4.6 }, cathouse: { w: 4.6, d: 6.6 }, dressing: { w: 4.6, d: 4.6 } };
export const HOUSE_IDS = Object.keys(HOUSE_SIZES) as House[];
export const isHouse = (id: unknown): id is House => HOUSE_IDS.includes(id as House);

export type Plot = 'garden' | 'market' | 'post' | 'bridge' | 'rocket' | 'balance' | 'pyramid' | 'factory';
export const PLOT_SIZES: Record<Plot, { w: number; d: number; tall: number }> = {
  garden: { w: 7.4, d: 5.2, tall: 1 },
  market: { w: 2.1, d: 1.2, tall: 3 },
  post: { w: 3, d: 3, tall: 4.6 },
  bridge: { w: 4.4, d: 2.6, tall: 1.8 },
  rocket: { w: 3.8, d: 3.8, tall: 5.4 },
  balance: { w: 4.2, d: 3.4, tall: 4 },
  pyramid: { w: 4.8, d: 4.8, tall: 3 },
  factory: { w: 4.6, d: 3.2, tall: 3.6 },
};
export const PLOT_IDS = Object.keys(PLOT_SIZES) as Plot[];
export const isPlot = (id: string): id is Plot => id in PLOT_SIZES;

export const POND_SIZE = 3.5;
export const STONES = { half: 0.5, top: 0.2 };
export const JETTY = { half: 1.02, top: 0.62 };
export const LIGHTHOUSE_SIZE = 1.9;
const SECOND_STALL = { x: 4.17, z: -0.64, turn: 0.2 };

export function insideBox(box: Box, x: number, z: number, slack = 0): boolean {
  const [dx, dz] = [x - box.x, z - box.z];
  const [c, s] = [Math.cos(box.turn), Math.sin(box.turn)];
  return Math.abs(dx * c - dz * s) < box.w / 2 + slack && Math.abs(dx * s + dz * c) < box.d / 2 + slack;
}

function boxGap(box: Box, x: number, z: number): number {
  const [dx, dz] = [x - box.x, z - box.z];
  const [c, s] = [Math.cos(box.turn), Math.sin(box.turn)];
  return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - box.w / 2), Math.max(0, Math.abs(dx * s + dz * c) - box.d / 2));
}

export function outside(from: Pose, x: number, z: number): { x: number; z: number } {
  const [c, s] = [Math.cos(from.turn), Math.sin(from.turn)];
  return { x: from.x + x * c + z * s, z: from.z - x * s + z * c };
}

export interface Floor {
  stand(x: number, z: number): boolean;
  height(x: number, z: number): number;
  follow(x: number, z: number): boolean;
  roam(x: number, z: number): boolean;
}

export const EDGE_OF_MAP = 64;
const TRODDEN = 2;
const LEVEL_OUT = 2.6;

class Grid {
  readonly across: number;
  readonly cells: Float32Array;

  constructor(readonly fine: number) {
    this.across = EDGE_OF_MAP * 2 * fine + 1;
    this.cells = new Float32Array(this.across * this.across);
  }

  column(n: number): number {
    return clamp((n + EDGE_OF_MAP) * this.fine, 0, this.across - 1.001);
  }

  at(x: number, z: number): number {
    const { cells, across } = this;
    const [u, v] = [this.column(x), this.column(z)];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    const from = j * across + i;
    return (cells[from]! * (1 - a) + cells[from + 1]! * a) * (1 - b) + (cells[from + across]! * (1 - a) + cells[from + across + 1]! * a) * b;
  }

  each(set: (x: number, z: number, at: number) => void): void {
    for (let j = 0; j < this.across; j++) for (let i = 0; i < this.across; i++) set(i / this.fine - EDGE_OF_MAP, j / this.fine - EDGE_OF_MAP, j * this.across + i);
  }
}

export interface Bounds {
  west: number;
  east: number;
  north: number;
  south: number;
  size: number;
}

export class Land {
  readonly houses: readonly (Box & { id: House })[];
  readonly plots: readonly (Box & { id: Plot })[];
  readonly stalls: readonly Box[];
  readonly jetty: Pose & { long: number };
  readonly pond: Pose;
  readonly lighthouse: Pose;
  readonly start: Start;
  readonly paths: readonly (readonly (readonly [number, number])[])[];
  readonly decks: readonly Deck[];
  readonly solid: readonly Box[];
  readonly floor: Floor;
  readonly bounds: Bounds;
  private readonly shores = new Grid(1);
  private readonly track = new Grid(TRODDEN);
  private readonly flat: readonly (Box & { y: number })[];

  constructor(readonly plan: Plan) {
    this.houses = HOUSE_IDS.map((id) => ({ id, ...plan.houses[id], ...HOUSE_SIZES[id] }));
    this.plots = PLOT_IDS.flatMap((id) => (plan.plots[id] ? [{ id, ...plan.plots[id], ...PLOT_SIZES[id] }] : []));
    const { market } = plan.plots;
    const stall = PLOT_SIZES.market;
    this.stalls = market ? [{ ...market, ...stall }, { ...outside(market, SECOND_STALL.x, SECOND_STALL.z), turn: market.turn + SECOND_STALL.turn, ...stall }] : [];
    this.jetty = plan.jetty;
    this.pond = plan.pond;
    this.lighthouse = plan.lighthouse;
    this.start = plan.start;
    this.solid = [...this.houses, ...this.plots, ...this.stalls.slice(1)];
    this.decks = [
      { ...outside(plan.jetty, 0, plan.jetty.long / 2 - 0.1), turn: plan.jetty.turn, w: JETTY.half * 2, d: plan.jetty.long + 0.2, top: JETTY.top, inset: 0.22 },
      { ...plan.pond, w: STONES.half * 2, d: (POND_SIZE + 0.6) * 2, top: STONES.top },
      ...(plan.bridges ?? []),
    ];
    const bounds = { west: 0, east: 0, north: 0, south: 0, size: 0 };
    this.shores.each((x, z, at) => {
      const inside = plan.shore(x, z);
      this.shores.cells[at] = inside;
      if (inside < 0) return;
      bounds.size++;
      bounds.west = Math.min(bounds.west, x);
      bounds.east = Math.max(bounds.east, x);
      bounds.north = Math.min(bounds.north, z);
      bounds.south = Math.max(bounds.south, z);
    });
    this.bounds = bounds;
    this.flat = [];
    this.flat = [...this.solid, { ...plan.lighthouse, w: 3, d: 3 }].map((box) => ({ ...box, y: this.height(box.x, box.z) }));
    this.paths = plan.paths ?? findPaths(this, this.doorsteps());
    this.track.cells.fill(99);
    this.tread();
    this.floor = {
      stand: this.stand,
      height: (x, z) => this.ground(x, z),
      follow: (x, z) => this.stand(x, z) && (this.deckAt(x, z) !== undefined || this.inland(x, z) > 0.9),
      roam: (x, z) => this.stand(x, z) && this.inland(x, z) > 4,
    };
  }

  doorsteps(): { x: number; z: number }[] {
    return [
      ...this.houses.map((h) => outside(h, -1, h.d / 2 + 1)),
      ...this.plots.map((p) => outside(p, 0, p.d / 2 + 1.1)),
      outside(this.pond, 0, POND_SIZE + 1.5),
      outside(this.lighthouse, 0, 2.7),
      outside(this.jetty, 0, 0.6),
      ...(this.plan.ride ? [{ x: this.plan.ride.x, z: this.plan.ride.z }] : []),
    ];
  }

  shoreline(x: number, z: number): number {
    return this.shores.at(x, z);
  }

  inland(x: number, z: number): number {
    return Math.min(this.shoreline(x, z), (Math.hypot(x - this.pond.x, z - this.pond.z) - POND_SIZE) * 2.4);
  }

  private wild(x: number, z: number, inside: number): number {
    const beach = 0.42 * smoothstep(0, 3.4, inside) + 0.45 * smoothstep(3, 7.5, inside);
    const bumps = smoothstep(5, 9, inside) * (fbm(x * 0.16, z * 0.16, 3) - 0.45) * 0.5;
    return beach + bumps + smoothstep(1, 8, inside) * this.plan.hill(x, z);
  }

  height(x: number, z: number): number {
    const inside = this.inland(x, z);
    if (inside < 0) return Math.max(-5, inside * 0.24 - 0.02 - 5 * smoothstep(52, 62, Math.max(Math.abs(x), Math.abs(z))));
    let y = this.wild(x, z, inside);
    if (this.plan.level === false) return y;
    for (const box of this.flat) {
      const gap = boxGap(box, x, z);
      if (gap < LEVEL_OUT) y += (box.y - y) * smoothstep(LEVEL_OUT, 0.5, gap);
    }
    return y;
  }

  deckAt(x: number, z: number, slack = 0): Deck | undefined {
    return this.decks.find((deck) => insideBox(deck, x, z, slack));
  }

  onJetty(x: number, z: number, slack = 0): boolean {
    return insideBox(this.decks[0]!, x, z, slack);
  }

  ground(x: number, z: number): number {
    const deck = this.deckAt(x, z);
    if (!deck) return this.height(x, z);
    const { arch = 0 } = deck;
    const along = arch ? ((x - deck.x) * Math.sin(deck.turn) + (z - deck.z) * Math.cos(deck.turn)) / (deck.d / 2) : 0;
    return Math.max(deck.top + arch * (1 - along * along), this.height(x, z));
  }

  private tread(): void {
    const reach = 7;
    const { track } = this;
    for (const path of this.paths) for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1]!;
      const [bx, bz] = path[i]!;
      const [dx, dz] = [bx - ax, bz - az];
      const [left, right, top, bottom] = [Math.min(ax, bx) - reach, Math.max(ax, bx) + reach, Math.min(az, bz) - reach, Math.max(az, bz) + reach].map((n) => Math.round(track.column(n))) as [number, number, number, number];
      for (let v = top; v <= bottom; v++) for (let u = left; u <= right; u++) {
        const [x, z] = [u / TRODDEN - EDGE_OF_MAP, v / TRODDEN - EDGE_OF_MAP];
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const at = v * track.across + u;
        track.cells[at] = Math.min(track.cells[at]!, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
    }
  }

  pathNear(x: number, z: number): number {
    return this.track.at(x, z);
  }

  built(x: number, z: number, slack = 0): boolean {
    return this.solid.some((b) => insideBox(b, x, z, slack)) || Math.hypot(x - this.lighthouse.x, z - this.lighthouse.z) < LIGHTHOUSE_SIZE + slack;
  }

  readonly stand = (x: number, z: number): boolean => {
    if (this.decks.some((deck) => insideBox(deck, x, z, -(deck.inset ?? 0)))) return true;
    return this.height(x, z) > 0.07 && !this.built(x, z, 0.32);
  };
}

const made = new Map<number, Land>();

export function landFor(place: number): Land {
  const at = clamp(place, 1, PLANS.length);
  const land = made.get(at) ?? new Land(PLANS[at - 1]!);
  made.set(at, land);
  return land;
}
