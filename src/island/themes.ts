import type { Shape } from '../engine/particles';

export type Extra = 'parasols' | 'mushrooms' | 'peaks' | 'planets' | 'plants' | 'cacti' | 'candy' | 'volcano' | 'crystals' | 'clouds' | 'fish' | 'moon' | 'rainbow';

export interface Drift {
  shape: Shape;
  colors: number[];
  size: number;
  fall: number;
  rate: number;
}

export interface Theme {
  sky: { top: number; low: number; glow: number; cloud: number; shade: number; stars: number };
  sun: { color: number; strength: number };
  land: { grass: number; bright: number; sand: number; wet: number; track: number; moss: number };
  sea: { shallow: number; middle: number; deep: number };
  tufts: number[];
  blossom: number[];
  leaves: number[];
  bushes: number[];
  pines: boolean;
  drift: Drift | null;
  extras: Extra[];
}

const WHITE_CLOUDS = { cloud: 0xffffff, shade: 0xe9ddfb, stars: 0 };
const NOON = { color: 0xfff0d6, strength: 2.9 };
const SEA = { shallow: 0xaaf7ee, middle: 0x4bdce8, deep: 0x4fbcef };

export const THEMES: readonly Theme[] = [
  {
    sky: { top: 0x70cbfd, low: 0xe7f9ff, glow: 0xfff3ee, ...WHITE_CLOUDS }, sun: NOON, sea: SEA,
    land: { grass: 0x86d64a, bright: 0xa6e45c, sand: 0xffe9ba, wet: 0xf2cf96, track: 0xffdfa8, moss: 0x68c65c },
    tufts: [0x86dc4a, 0x9be35a, 0x74d058, 0xb4e85f], blossom: [0xff8cc6, 0xd9b0ff, 0xff9ccb, 0xffb3da], leaves: [0x86dc4a, 0xa4e65c, 0x5fcf7a, 0xffb03a], bushes: [0xff86bd, 0xc58cff, 0xffa24d],
    pines: false, drift: null, extras: [],
  },
  {
    sky: { top: 0x46b8ff, low: 0xd6f8ff, glow: 0xfff4d4, ...WHITE_CLOUDS }, sun: { color: 0xfff4cf, strength: 3.1 }, sea: { shallow: 0xbafff0, middle: 0x3fe6dc, deep: 0x2fb4f0 },
    land: { grass: 0xa8e47c, bright: 0xd3f08e, sand: 0xfff2cc, wet: 0xf7dda6, track: 0xffeec6, moss: 0x7fd69a },
    tufts: [0xa8e47c, 0xc6ee84, 0x7fdc9a], blossom: [0xff9a76, 0xffc85e, 0xff8f9f, 0xffd98a], leaves: [0x5fd6a0, 0x8be09a, 0xffd24a], bushes: [0xff8f70, 0x6fd0ff, 0xffd24a],
    pines: false, drift: { shape: 'bubble', colors: [0xffffff, 0xc8f6ff], size: 0.2, fall: -0.35, rate: 3 }, extras: ['parasols'],
  },
  {
    sky: { top: 0x5fc6f2, low: 0xe2fbe6, glow: 0xfff6cf, ...WHITE_CLOUDS }, sun: { color: 0xffeec0, strength: 2.9 }, sea: { shallow: 0xb4f7d8, middle: 0x45d6c4, deep: 0x349fd2 },
    land: { grass: 0x5cc24e, bright: 0x86d655, sand: 0xffe6b0, wet: 0xe6c68c, track: 0xf0cf98, moss: 0x3fae5e },
    tufts: [0x5cc24e, 0x7bd04f, 0x4dbb6a], blossom: [0xffb03a, 0xff8a4a, 0xffd24a, 0xf56f6f], leaves: [0x4fc46a, 0x7bd04f, 0x36b07c], bushes: [0xff7f6a, 0xffc13a, 0x5fcf7a],
    pines: true, drift: { shape: 'paper', colors: [0xffb03a, 0xff8a4a, 0x9be35a], size: 0.12, fall: 0.6, rate: 5 }, extras: ['mushrooms'],
  },
  {
    sky: { top: 0x5fb2ff, low: 0xe6f4ff, glow: 0xffe9f3, ...WHITE_CLOUDS }, sun: { color: 0xfff3e6, strength: 2.5 }, sea: { shallow: 0xdafaff, middle: 0x7fd8f5, deep: 0x4a9fec },
    land: { grass: 0xf1f7ff, bright: 0xffffff, sand: 0xe4eefb, wet: 0xc6ddf2, track: 0xe6dcee, moss: 0xd9e8fa },
    tufts: [0xe6f3ff, 0xc9ecf5, 0xffffff], blossom: [0xbfe0ff, 0xe3d0ff, 0xffd3ea], leaves: [0x9fdcd2, 0xc9ecf5, 0x7fcfc8], bushes: [0xbfe0ff, 0xe3d0ff, 0xffc4de],
    pines: true, drift: { shape: 'dot', colors: [0xffffff], size: 0.1, fall: 0.8, rate: 26 }, extras: ['peaks'],
  },
  {
    sky: { top: 0x3a2fa8, low: 0x9a6cec, glow: 0xffb0e2, cloud: 0xd9b0ff, shade: 0x8f6ae0, stars: 1 }, sun: { color: 0xffe6ff, strength: 2.6 }, sea: { shallow: 0xb0f4ff, middle: 0x6f9cff, deep: 0x5b52dc },
    land: { grass: 0x9c88f7, bright: 0xbfa6ff, sand: 0xffd9f0, wet: 0xe6b4ea, track: 0xffcdec, moss: 0x7a6bea },
    tufts: [0x7fe8e0, 0xbfa6ff, 0xff9fdc], blossom: [0x6ff0e0, 0xff8fd6, 0xffe066], leaves: [0x6ff0e0, 0xff8fd6, 0x9fb0ff], bushes: [0xffe066, 0x6ff0e0, 0xff8fd6],
    pines: false, drift: { shape: 'star', colors: [0xffffff, 0xffe98a, 0x9ff6ff], size: 0.26, fall: 0.1, rate: 10 }, extras: ['planets'],
  },
  {
    sky: { top: 0x4cc4f5, low: 0xdcffee, glow: 0xfff6c0, ...WHITE_CLOUDS }, sun: { color: 0xfff2b8, strength: 3.1 }, sea: { shallow: 0xb8ffdc, middle: 0x35dcb8, deep: 0x1fa6cc },
    land: { grass: 0x5bd24a, bright: 0xa0ea4c, sand: 0xffeaae, wet: 0xeccb84, track: 0xffd98e, moss: 0x2fbe6c },
    tufts: [0x5bd24a, 0xa0ea4c, 0x2fbe6c], blossom: [0xff5f8f, 0xffa02e, 0xffd83a, 0xff7ad0], leaves: [0x2fc56e, 0x9be03a, 0x5bd24a], bushes: [0xff5f8f, 0xffa02e, 0xb25cf0],
    pines: false, drift: { shape: 'paper', colors: [0xff7ad0, 0xffd83a, 0xffffff], size: 0.11, fall: 0.5, rate: 5 }, extras: ['plants'],
  },
  {
    sky: { top: 0x5abcff, low: 0xfff0cd, glow: 0xffd9a6, cloud: 0xffffff, shade: 0xffdcbc, stars: 0 }, sun: { color: 0xffe2ae, strength: 3.1 }, sea: { shallow: 0xb2fbea, middle: 0x3fd9d4, deep: 0x2fa3d8 },
    land: { grass: 0xffd98a, bright: 0xffe9ac, sand: 0xfff3cd, wet: 0xf3cd92, track: 0xffcb94, moss: 0xffb970 },
    tufts: [0xd9dc74, 0xf2c65c, 0xaed66a], blossom: [0xff8a5c, 0xffd24a, 0xff7f8f], leaves: [0x9bd66a, 0xffc24a, 0x6fcf9a], bushes: [0xff7f5a, 0xff9fc0, 0xffc13a],
    pines: false, drift: { shape: 'dot', colors: [0xffe9b0, 0xffd98a], size: 0.06, fall: 0.05, rate: 8 }, extras: ['cacti'],
  },
  {
    sky: { top: 0x8fcdff, low: 0xffe9f7, glow: 0xffdcee, cloud: 0xfff2fb, shade: 0xffbfe2, stars: 0 }, sun: { color: 0xfff0f0, strength: 2.7 }, sea: { shallow: 0xffdcf4, middle: 0xff9fd8, deep: 0xcf82f2 },
    land: { grass: 0xffbce0, bright: 0xffd8ee, sand: 0xfff8e6, wet: 0xffdfc8, track: 0xffe6b4, moss: 0xd2b0ff },
    tufts: [0x9ff0dc, 0xff9fd2, 0xfff07a], blossom: [0xff7fc0, 0x7fe8e0, 0xfff07a], leaves: [0x9ff0dc, 0xffa8d8, 0xcdb0ff], bushes: [0x7fe8e0, 0xff7fc0, 0xffd24a],
    pines: false, drift: { shape: 'paper', colors: [0xff7fc0, 0x7fe8e0, 0xfff07a, 0xcdb0ff], size: 0.09, fall: 0.5, rate: 9 }, extras: ['candy'],
  },
  {
    sky: { top: 0x7a4fc8, low: 0xff9f86, glow: 0xffdc94, cloud: 0xffc09a, shade: 0xd070a0, stars: 0.2 }, sun: { color: 0xffd6a0, strength: 3 }, sea: { shallow: 0xffd9a0, middle: 0xff8f7a, deep: 0xb84f9f },
    land: { grass: 0xffa566, bright: 0xffca78, sand: 0xa07aa8, wet: 0x7c5a90, track: 0xffe296, moss: 0xec6f78 },
    tufts: [0xffd24a, 0xff8a4a, 0xff6f7a], blossom: [0xff5f5f, 0xffc83a, 0xff8a3a], leaves: [0xffc83a, 0xff7f5a, 0xe85f9f], bushes: [0xffd83a, 0xff5f5f, 0xb25cf0],
    pines: false, drift: { shape: 'star', colors: [0xffe066, 0xff9a3a, 0xff6f4a], size: 0.22, fall: -0.7, rate: 14 }, extras: ['volcano'],
  },
  {
    sky: { top: 0x5a5fd8, low: 0xa8d0ff, glow: 0xe8d4ff, cloud: 0xe6dcff, shade: 0x9f9cf0, stars: 0.5 }, sun: { color: 0xf3ecff, strength: 2.6 }, sea: { shallow: 0xd0fff8, middle: 0x7fd6ff, deep: 0x7a86f0 },
    land: { grass: 0x8fe0ea, bright: 0xb8f5f2, sand: 0xeee4ff, wet: 0xcabef5, track: 0xf5e0ff, moss: 0x9ea8f7 },
    tufts: [0xb8f5f2, 0xd0b8ff, 0x8fe0ea], blossom: [0xb0a8ff, 0xe8a8ff, 0x9ff0ff], leaves: [0x9ff0ff, 0xc8b0ff, 0xffb8f0], bushes: [0xe8a8ff, 0x7fe0ff, 0xb0a8ff],
    pines: false, drift: { shape: 'star', colors: [0xffffff, 0xe8c8ff, 0xa8f4ff], size: 0.28, fall: 0.05, rate: 12 }, extras: ['crystals'],
  },
  {
    sky: { top: 0x9ad2ff, low: 0xffeef8, glow: 0xfff4dc, cloud: 0xffffff, shade: 0xffd6ec, stars: 0 }, sun: { color: 0xfff6ea, strength: 2.4 }, sea: { shallow: 0xffffff, middle: 0xe6f2ff, deep: 0xbfdfff },
    land: { grass: 0xf3f0ff, bright: 0xffffff, sand: 0xfff4fb, wet: 0xe8eeff, track: 0xffe6f2, moss: 0xdfe6ff },
    tufts: [0xffd0e8, 0xd8ccff, 0xc4ecff], blossom: [0xffc6e0, 0xcdb8ff, 0xbfe8ff], leaves: [0xffc6e0, 0xbfe8ff, 0xfff0b0], bushes: [0xffb0d8, 0xb8a8ff, 0xa8e4ff],
    pines: false, drift: { shape: 'puff', colors: [0xffffff], size: 1.1, fall: 0.03, rate: 4 }, extras: ['clouds'],
  },
  {
    sky: { top: 0x2f86d8, low: 0x74dcea, glow: 0xc8fbf0, cloud: 0xaef4f0, shade: 0x5fc4e0, stars: 0 }, sun: { color: 0xe6fffa, strength: 2.7 }, sea: { shallow: 0xb8fff0, middle: 0x3cc8e0, deep: 0x2f78d0 },
    land: { grass: 0x4fd6bc, bright: 0x84f0cc, sand: 0xffe8cc, wet: 0xf0cbb0, track: 0xffdce0, moss: 0x3fb4d0 },
    tufts: [0x84f0cc, 0x3fd0b0, 0xff9fb0], blossom: [0xff6f8f, 0xff9f4a, 0xc86bff], leaves: [0xff8fa0, 0xffc24a, 0xb07bff], bushes: [0xff6f8f, 0xffd24a, 0xc86bff],
    pines: false, drift: { shape: 'bubble', colors: [0xffffff, 0xc8ffff], size: 0.26, fall: -0.7, rate: 12 }, extras: ['fish'],
  },
  {
    sky: { top: 0xa49aff, low: 0xffdcf5, glow: 0xfff0cc, cloud: 0xfff0fb, shade: 0xe0b4f5, stars: 0.15 }, sun: { color: 0xfff0dc, strength: 2.8 }, sea: { shallow: 0xd8fff0, middle: 0x7fe6e0, deep: 0x8fa8f5 },
    land: { grass: 0x8fe48a, bright: 0xbff29a, sand: 0xfff0d8, wet: 0xf0d8b8, track: 0xffe0ee, moss: 0x7fd6b0 },
    tufts: [0x8fe48a, 0xbff29a, 0x7fd6b0], blossom: [0xff9ce0, 0xb48bff, 0x9ff0c0], leaves: [0xff9ce0, 0xc8a8ff, 0x9ff0c0], bushes: [0xff7fc8, 0xa87bff, 0xffe066],
    pines: false, drift: { shape: 'star', colors: [0xfff6a8, 0xffc8f0, 0xffffff], size: 0.26, fall: -0.12, rate: 14 }, extras: ['mushrooms'],
  },
  {
    sky: { top: 0x6f64e6, low: 0xd0a8ff, glow: 0xffcfe4, cloud: 0xffdcf6, shade: 0xb898f0, stars: 0.8 }, sun: { color: 0xffe8f6, strength: 2.5 }, sea: { shallow: 0xffe0fa, middle: 0xb8b0ff, deep: 0x8a86f2 },
    land: { grass: 0xc2acff, bright: 0xe0ccff, sand: 0xffeefa, wet: 0xe8d0f8, track: 0xffdcf0, moss: 0x9fb4ff },
    tufts: [0xe0ccff, 0x9fe0ff, 0xffb8e4], blossom: [0x8fd8ff, 0xffb0e0, 0xffe9a0], leaves: [0x8fd8ff, 0xffb0e0, 0xd0b8ff], bushes: [0x8fd8ff, 0xff9fd8, 0xffe9a0],
    pines: false, drift: { shape: 'star', colors: [0xffffff, 0xffe9a0], size: 0.3, fall: 0.12, rate: 10 }, extras: ['moon', 'clouds'],
  },
  {
    sky: { top: 0x55baff, low: 0xf4f6ff, glow: 0xfff0da, ...WHITE_CLOUDS }, sun: NOON, sea: { shallow: 0xc4fff4, middle: 0x55e0f0, deep: 0x5fa8ff },
    land: { grass: 0x8ee06a, bright: 0xc4f07a, sand: 0xfff0d0, wet: 0xf6d8b0, track: 0xffe2c0, moss: 0x6fd6b8 },
    tufts: [0xff8fb8, 0xffd24a, 0x8ee06a, 0x6fc8ff, 0xb48bff], blossom: [0xff6f8f, 0xffa04a, 0xffe04a, 0x6fdc7a, 0x5fb8ff, 0xb07bff], leaves: [0xff6f8f, 0xffa04a, 0xffe04a, 0x6fdc7a, 0x5fb8ff, 0xb07bff], bushes: [0xff6f8f, 0xffe04a, 0x5fb8ff, 0xb07bff],
    pines: false, drift: { shape: 'star', colors: [0xff8fb8, 0xffe04a, 0x8ee06a, 0x6fc8ff, 0xb48bff], size: 0.28, fall: 0.15, rate: 14 }, extras: ['rainbow'],
  },
];

export const themeFor = (level: number): Theme => THEMES[Math.max(0, Math.min(THEMES.length - 1, level - 1))]!;
