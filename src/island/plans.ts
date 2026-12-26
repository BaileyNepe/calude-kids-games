import { clamp, fbm, smoothstep } from '../engine/math';
import type { Post } from './islanders';
import type { Deck, House, Plot, Pose, Start } from './land';
import { arc, around, between, capsule, cut, disc, heart, join, mound, polygon, star, wavy, type Blob, type Point, type Shore } from './shapes';

export interface Crag {
  x: number;
  z: number;
  r: number;
  tall: number;
}

export interface Plan {
  shore: Shore;
  hill: Shore;
  start: Start;
  jetty: Pose & { long: number };
  pond: Pose;
  lighthouse: Pose;
  houses: Record<House, Pose>;
  plots: Partial<Record<Plot, Pose>>;
  ride?: { x: number; z: number; swim: Point };
  bridges?: Deck[];
  crag?: Crag;
  folk?: Record<Post, Pose>;
  paths?: Point[][];
  level?: false;
}

const pose = (x: number, z: number, turn: number): Pose => ({ x, z, turn });
const flat = (): number => 0;
const rolling = (size: number, tall: number, seed: number): Shore => (x, z) => tall * smoothstep(0.42, 0.72, fbm(x * size + seed, z * size + seed * 2, 3));

function meadow(x: number, z: number): number {
  const turn = Math.atan2(z, x);
  const edge = 25 + 2.4 * Math.sin(turn * 3 + 1) + 1.4 * Math.sin(turn * 5 + 2) + 10 * smoothstep(0.15, 0.75, -Math.cos(turn));
  const shore = edge - Math.hypot(x, z);
  const bay = Math.hypot(x - 10, z - 25) - 12;
  const blend = clamp(0.5 + (0.5 * (bay - shore)) / 3, 0, 1);
  return Math.min(shore, bay) - 3 * blend * (1 - blend) * 0.5;
}

const PUFFS: readonly Blob[] = [[-38, 19, 14], [-15, -6, 14.5], [8, 23, 15], [15, -29, 15], [39, 3, 14]];
const ARCHED = { top: 0.22, arch: 1.3, inset: 0.35 };

export const SHAPES: Record<string, Pick<Plan, 'shore' | 'hill' | 'bridges' | 'crag'>> = {
  meadow: { shore: meadow, hill: (x, z) => smoothstep(-11, -21, z + x * 0.12) * (1.6 + 2.6 * fbm(x * 0.11 + 5, z * 0.11 + 2, 3)) },
  seaside: { shore: wavy(cut(5, disc(0, -4, 36), disc(0, 20, 21)), 0.9, 1), hill: (x, z) => smoothstep(-22, -32, z) * (1.4 + 1.6 * fbm(x * 0.12, z * 0.12, 3)) },
  forest: {
    shore: join(2, (x, z) => Math.min(disc(0, 25, 46)(x, z), disc(0, -25, 46)(x, z)) - 1.1 + 1.1 * Math.abs(((((x + z * Math.sign(z) * 0.6) / 7) % 1) + 1) % 1 - 0.5) * 2, capsule(34, 0, 46, 5, 2.6, 2.2)),
    hill: rolling(0.09, 2.4, 3),
  },
  mountain: { shore: wavy(capsule(-29, 17, 27, -17, 14, 16), 1.6, 4), hill: (x, z) => 8.5 * smoothstep(-6, 34, x * 0.86 - z * 0.5) * smoothstep(17, 5, Math.abs(x * 0.5 + z * 0.86)) },
  space: {
    shore: wavy(cut(3, disc(0, 0, 38), disc(0, 0, 12.5)), 0.6, 2),
    hill: (x, z) => 1.7 * smoothstep(3.4, 0, Math.abs(Math.hypot(x, z) - 17.5)) + [[-26, 8], [24, -14], [8, 28], [-12, -25]].reduce((sum, [a, b]) => sum + 0.9 * smoothstep(1.6, 0, Math.abs(Math.hypot(x - a!, z - b!) - 4)), 0),
  },
  jungle: {
    shore: join(1.5, wavy(polygon(around((t) => 19 + 2 * Math.sin(t * 3 + 1), -23, 3)), 1, 5), wavy(polygon(around((t) => 19 + 2 * Math.sin(t * 4), 23, -5)), 1, 9)),
    hill: rolling(0.08, 2.8, 7),
    bridges: [{ x: 0.6, z: -1, turn: Math.PI / 2, w: 2.8, d: 17.4, ...ARCHED }],
  },
  desert: { shore: wavy(polygon(around((t) => 1 / Math.hypot(Math.cos(t) / 43, Math.sin(t) / 24))), 1.6, 3), hill: (x, z) => 2.4 * smoothstep(-0.2, 1, Math.sin(x * 0.17 + 2.2 * fbm(z * 0.05, x * 0.03, 2) + z * 0.08)) },
  candy: { shore: polygon(heart(37, 0, -3)), hill: (x, z) => mound(-17, -14, 13, 1.6)(x, z) + mound(17, -14, 13, 1.6)(x, z) },
  volcano: { shore: wavy(arc(26, 13, -0.35 * Math.PI, 1.02 * Math.PI, 0, 0), 1, 6), hill: rolling(0.1, 2.2, 5), crag: { x: 0, z: 0, r: 9.5, tall: 17 } },
  crystal: { shore: polygon(star(7, 42, 23, 0, 0, -1.2, 3.5)), hill: (x, z) => mound(0, 0, 20, 2.6)(x, z) },
  cloud: {
    shore: join(1, ...PUFFS.map(([x, z, r], i) => wavy(polygon(around((t) => r + 0.9 * Math.sin(t * 5 + i), x, z, 48)), 0.3, i))),
    hill: flat,
    bridges: ([[0, 1], [1, 2], [2, 4], [4, 3], [3, 1]] as const).map(([a, b]) => ({ ...between(PUFFS[a]!, PUFFS[b]!, 2.6), ...ARCHED })),
  },
  ocean: { shore: wavy(join(3, polygon(around((t) => 1 / Math.hypot(Math.cos(t) / 32, Math.sin(t) / 20), -10, 0)), polygon([[16, 0], [43, -21], [36, 0], [43, 21]]), polygon([[-14, -15], [4, -30], [10, -12]])), 0.4, 2), hill: rolling(0.09, 1.6, 9) },
  fairy: { shore: polygon(around((t) => 27 + 12.5 * Math.cos(t * 5 + Math.PI / 2), 0, 0, 90)), hill: (x, z) => 1.4 * smoothstep(12, 30, Math.hypot(x, z)) },
  dream: {
    shore: join(1, cut(4, disc(-6, 0, 37), disc(15, -3, 27)), polygon(star(5, 14.5, 8.6, 21, -3))),
    hill: (x, z) => mound(-32, 0, 12, 2.4)(x, z),
    bridges: [{ x: 0.2, z: -2.4, turn: Math.PI / 2, w: 2.6, d: 32, ...ARCHED }],
  },
  rainbow: { shore: arc(32, 14, -Math.PI * 0.97, -Math.PI * 0.03, 0, 23), hill: flat },
};

export const PLANS: readonly Plan[] = [
  {
    ...SHAPES.meadow!,
    level: false,
    start: { x: 0, z: 5.4, yaw: -0.35, facing: Math.PI * 0.12 },
    jetty: { ...pose(10, 11.4, 0), long: 12 },
    pond: pose(-22, 9.4, Math.PI / 2),
    lighthouse: pose(19.5, 5.5, -1.1),
    houses: { cottage: pose(-9.5, -1.5, 0.75), cathouse: pose(2.2, -12.6, -0.12), dressing: pose(14, -5.6, -0.75) },
    plots: { garden: pose(-21.8, -4.6, Math.PI / 2), market: pose(6.2, 1.2, -0.7) },
    folk: { jetty: pose(7.4, 9.6, -2.2), cottage: pose(-4.7, 3.9, 0.9), dressing: pose(5.2, -3.4, 0.2), pond: pose(-13.4, 6.2, 1.6) },
    paths: [
      [[0, 5], [4, 8.5], [9, 10.2], [10, 12.5]],
      [[0, 5], [-3, 3.2], [-6.6, 1.6]],
      [[0, 5], [1.5, 0], [2.6, -5], [2.4, -9]],
      [[2.6, -5], [8, -4.6], [11.1, -3.9]],
      [[9, 10.2], [13, 9], [17, 6.8]],
      [[-3, 3.2], [-6, 6.6], [-11, 9], [-16.4, 9.4]],
      [[-11, 9], [-15, 5.6], [-16.6, 1], [-17.4, -4]],
    ],
  },
  {
    ...SHAPES.seaside!,
    start: { x: 1.89, z: -12.58, yaw: 1.57, facing: 2.27 },
    jetty: { ...pose(5.25, -2.95, -0.31), long: 12 },
    pond: pose(21.87, -16.02, -1.9),
    lighthouse: pose(-17.91, -19.7, 1.27),
    houses: { cottage: pose(24.49, 6.67, -2.72), cathouse: pose(-26.41, -0.93, 1.45), dressing: pose(-1.41, -33.54, -0.58) },
    plots: {},
    ride: { x: -7.48, z: -0.46, swim: [-6.34, 3.79] },
  },
  {
    ...SHAPES.forest!,
    start: { x: -3.44, z: -0.5, yaw: 4.97, facing: 5.67 },
    jetty: { ...pose(-35.17, 1.76, -0.55), long: 12 },
    pond: pose(-5.25, -11.45, 0.32),
    lighthouse: pose(13.34, 3.27, -1.81),
    houses: { cottage: pose(10.6, -12.46, -0.3), cathouse: pose(-19.05, -7.89, 1.36), dressing: pose(1.41, 11.16, -3.08) },
    plots: { garden: pose(-12.68, 9.69, 2.24), post: pose(29.97, -0.62, -1.31) },
  },
  {
    ...SHAPES.mountain!,
    start: { x: -8.97, z: 5.94, yaw: 3.93, facing: 4.63 },
    jetty: { ...pose(-29.57, 30.5, -0.78), long: 12 },
    pond: pose(-16.38, 8.72, 1.86),
    lighthouse: pose(32.64, -18.64, -0.78),
    houses: { cottage: pose(20.02, -9.58, -1.11), cathouse: pose(-3.34, -7.88, -0.09), dressing: pose(0.15, 11.22, -2.55) },
    plots: { bridge: pose(-36.2, 14.74, 1.59) },
    ride: { x: 21.37, z: 2.29, swim: [22.68, 6.5] },
  },
  {
    ...SHAPES.space!,
    start: { x: 16.24, z: 12.04, yaw: 3.93, facing: 4.63 },
    jetty: { ...pose(14.52, 32.94, 0.32), long: 12 },
    pond: pose(1.55, -24.99, -0.1),
    lighthouse: pose(-21.48, 15.32, 2.29),
    houses: { cottage: pose(20.12, -20.02, -0.24), cathouse: pose(-18.71, -19.03, 1.09), dressing: pose(23.93, 18.12, -2.86) },
    plots: { rocket: pose(-29.68, -2.84, 1.38), post: pose(25.38, 0.43, -1.4), market: pose(-0.24, 24.01, -3.17) },
  },
  {
    ...SHAPES.jungle!,
    start: { x: -12.74, z: 4.11, yaw: 1.31, facing: 2.01 },
    jetty: { ...pose(-22.2, 19.69, 0.29), long: 12 },
    pond: pose(-19.35, -0.21, 2.68),
    lighthouse: pose(24.78, -9.98, -1.22),
    houses: { cottage: pose(21.02, 3.68, -2.12), cathouse: pose(-31.13, 8.04, 2.21), dressing: pose(-29.49, -7.83, 1.41) },
    plots: { bridge: pose(-11.81, 10.83, 2.15), balance: pose(34.25, -0.4, -1.7) },
  },
  {
    ...SHAPES.desert!,
    start: { x: -9.07, z: 6.36, yaw: 1.31, facing: 2.01 },
    jetty: { ...pose(-41.83, 3.6, -0.95), long: 12 },
    pond: pose(-10.07, 0.56, 1.54),
    lighthouse: pose(21.44, -2.6, -1.41),
    houses: { cottage: pose(-4.09, 16.16, 3.03), cathouse: pose(-24.2, 9.15, 1.92), dressing: pose(36.59, 1.01, -1.58) },
    plots: { pyramid: pose(-25.86, -10.14, 0.97), rocket: pose(13.07, 17.36, -2.85), market: pose(-4.37, -19.74, -0.75) },
  },
  {
    ...SHAPES.candy!,
    start: { x: -4.25, z: -3.36, yaw: 4.97, facing: 5.67 },
    jetty: { ...pose(-32.24, -21.51, -2.25), long: 12 },
    pond: pose(-7.63, 3.95, 1.8),
    lighthouse: pose(16.13, 0.42, -1.46),
    houses: { cottage: pose(-24.12, -0.24, 1.88), cathouse: pose(-13.28, -14.57, 0.78), dressing: pose(6.36, -13.42, -0.01) },
    plots: { factory: pose(23.86, -19.85, -0.76), balance: pose(0.02, 22.03, 2.66) },
  },
  {
    ...SHAPES.volcano!,
    start: { x: 8.46, z: 18.41, yaw: 3.93, facing: 4.63 },
    jetty: { ...pose(1.44, 37.82, -0.12), long: 12 },
    pond: pose(-17.32, 17.88, 1.38),
    lighthouse: pose(19.92, 21.66, -2.52),
    houses: { cottage: pose(10.1, -19.44, -0.39), cathouse: pose(29.95, 8.71, -2.4), dressing: pose(3.89, 20.98, 3.09) },
    plots: { pyramid: pose(25.86, -9.44, -1.89), bridge: pose(-32.87, 0.2, 1.9) },
    ride: { x: -16.53, z: -8.46, swim: [-13.62, -11.76] },
  },
  {
    ...SHAPES.crystal!,
    start: { x: 3.01, z: 4.74, yaw: 5.5, facing: 6.2 },
    jetty: { ...pose(27.5, 12.6, 2.13), long: 12 },
    pond: pose(1.73, -1.12, -1.13),
    lighthouse: pose(-20.24, 19.95, 2.39),
    houses: { cottage: pose(-22.81, -4.1, 1.74), cathouse: pose(-12.63, -21.79, 1.02), dressing: pose(8.98, -23.02, 0.12) },
    plots: { factory: pose(1.66, 22.62, 3.08), post: pose(22.98, -7.2, -1.69) },
  },
  {
    ...SHAPES.cloud!,
    start: { x: 6.29, z: 17.28, yaw: 3.4, facing: 4.1 },
    jetty: { ...pose(45.84, 13.67, 0.29), long: 12 },
    pond: pose(-15.15, -7.11, 0.56),
    lighthouse: pose(17.35, -31.41, -0.02),
    houses: { cottage: pose(-31.61, 20.93, 1.86), cathouse: pose(38.09, -0.59, -1.02), dressing: pose(10.22, 13.47, -0.23) },
    plots: { garden: pose(7.66, 24.35, 2.89), pyramid: pose(7.01, -32.29, 0.43), rocket: pose(-42, 19.44, 1.43) },
  },
  {
    ...SHAPES.ocean!,
    start: { x: 0.49, z: -2.84, yaw: 4.71, facing: 5.41 },
    jetty: { ...pose(7.66, -16.78, 2.19), long: 12 },
    pond: pose(2.24, 4.02, -1.75),
    lighthouse: pose(-28.79, -0.02, 1.58),
    houses: { cottage: pose(14.15, -1.37, -1.91), cathouse: pose(-10.29, -12.36, 0.71), dressing: pose(-14.29, 7.69, 2.16) },
    plots: { balance: pose(29.42, 0.57, -0.85) },
    ride: { x: -20.73, z: 17.87, swim: [-21.46, 22.21] },
  },
  {
    ...SHAPES.fairy!,
    start: { x: -2.68, z: 4.75, yaw: 2.62, facing: 3.32 },
    jetty: { ...pose(-15.55, 29.64, 0.51), long: 12 },
    pond: pose(3.94, 4.85, -2.13),
    lighthouse: pose(-0.46, -33.24, -0.07),
    houses: { cottage: pose(-0.58, -13.37, -0.35), cathouse: pose(-26.25, -8.93, 1.66), dressing: pose(-9.65, 13.31, 2.31) },
    plots: { factory: pose(14.62, 23.66, -2.54), post: pose(28.18, -10.15, -1.59) },
  },
  {
    ...SHAPES.dream!,
    start: { x: -20.22, z: -3.06, yaw: 3.14, facing: 3.84 },
    jetty: { ...pose(0.49, 34.7, 0.18), long: 12 },
    pond: pose(-19.69, -18.15, 0.78),
    lighthouse: pose(-23.38, 14.61, 2.55),
    houses: { cottage: pose(-30.07, -1.74, 1.23), cathouse: pose(-11.86, 25.34, 2.55), dressing: pose(-31.95, -14.03, 1.12) },
    plots: { bridge: pose(24.84, -3.59, -0.57), rocket: pose(-7.51, -29.76, -0.46) },
  },
  {
    ...SHAPES.rainbow!,
    start: { x: -0.22, z: -4.42, yaw: 4.45, facing: 5.15 },
    jetty: { ...pose(25.95, 30.77, -0.5), long: 12 },
    pond: pose(31.35, 6.15, -2.15),
    lighthouse: pose(-30.16, 10.13, 1.85),
    houses: { cottage: pose(17.11, 2.62, -1.2), cathouse: pose(-16.75, 5.49, 2.18), dressing: pose(-24.67, 19.62, 2.52) },
    plots: { garden: pose(-14.52, -8.73, 0.85), pyramid: pose(8.47, -4.59, -1.25), factory: pose(-34.97, 27.4, 2.42), bridge: pose(38.73, 18.47, -2.22), balance: pose(22.37, 16.37, -2.72), rocket: pose(20.63, -8.32, -1.04), post: pose(-28.3, -4.97, 1.53), market: pose(-4.02, -9.25, 0.11) },
    ride: { x: 2.11, z: -22.15, swim: [2.32, -26.55] },
  },
];
