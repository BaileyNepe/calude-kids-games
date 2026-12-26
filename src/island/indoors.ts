import type { Dyes, Placement } from '../art/places';
import { insideBox, type Box, type Floor, type House } from './land';

export const WIDE = 10;
export const DEEP = 8;
export const DOOR_REACH = 0.95;
const WALL = DEEP / 2;

type Wall = 'plain' | 'window' | 'door';

export interface Bed {
  x: number;
  y: number;
  z: number;
  turn: number;
}

export interface Indoors {
  walls: Dyes;
  floor: number;
  door: number;
  back: Wall[];
  rug: { x: number; z: number; r: number };
  things: Placement[];
  solid: Box[];
  beds: Bed[];
  stands: { x: number; z: number; turn: number }[];
  main: { id: 'potion' | 'treasures' | 'album' | 'shop'; x: number; z: number; reach: number; sign: [number, number, number]; touch: [number, number, number, number] };
}

const block = (x: number, z: number, w: number, d: number, turn = 0): Box => ({ x, z, w, d, turn });
const RIGHT = -Math.PI / 2;
const LEFT = Math.PI / 2;

const BOOKS = ['BookGroup_Medium_1', 'BookGroup_Medium_2', 'BookGroup_Small_1'];
const books = (x: number, kinds: number[]): Placement[] => kinds.map((kind, i) => ({ name: BOOKS[kind]!, x, y: 0.84 + i * 0.41, z: -3.54, size: kind === 2 ? 1 : 1.02 }));

export const INDOORS: Record<House, Indoors> = {
  cottage: {
    walls: { wall: 0xf3e2ff, wood: 0xffe9da },
    floor: 0xffe2cf,
    door: 2,
    back: ['plain', 'plain', 'window', 'door', 'plain'],
    rug: { x: -0.6, z: 0.9, r: 2.1 },
    things: [
      { name: 'Cauldron', x: -0.6, z: 0.9, size: 1.55, dye: { metal: 0x9a86d0 } },
      { name: 'Bookcase_2', x: -4.05, z: -3.6, size: 1.08 },
      { name: 'Bookcase_2', x: -2.4, z: -3.6, size: 1.08 },
      ...books(-4.05, [1, 2, 0, 1]),
      ...books(-2.4, [0, 1, 2, 0]),
      { name: 'Shelf_Arch', x: 4, y: 1.75, z: -3.86, size: 1.2 },
      { name: 'Potion_1', x: 3.6, y: 1.92, z: -3.62, size: 2.2 },
      { name: 'Potion_2', x: 4, y: 1.92, z: -3.62, size: 1.9 },
      { name: 'Potion_4', x: 4.4, y: 1.92, z: -3.62, size: 2.1 },
      { name: 'SmallBottles_1', x: 4, y: 1.27, z: -3.62, size: 1.7 },
      { name: 'Cabinet', x: 4, z: -3.6 },
      { name: 'Vase_4', x: 3.6, y: 1, z: -3.6, dye: { paint: 0xffb7d6 } },
      { name: 'Book_Stack_2', x: 4.25, y: 1, z: -3.6, size: 1.6 },
      { name: 'Table_Large', x: -4.2, z: -0.3, turn: LEFT },
      { name: 'SmallBottles_1', x: -4.2, y: 0.81, z: 0.6, size: 1.9, turn: LEFT },
      { name: 'Potion_2', x: -4.15, y: 0.81, z: 0.05, size: 2.4 },
      { name: 'Book_Stack_1', x: -4.25, y: 0.81, z: -0.6, size: 1.8, turn: 0.5 },
      { name: 'Candle_1', x: -4.1, y: 0.81, z: -1.2, size: 2 },
      { name: 'Stool', x: -3.2, z: -0.3 },
      { name: 'Workbench', x: 4.2, z: 0.2, turn: RIGHT, size: [1, 0.92, 0.9] },
      { name: 'Potion_4', x: 4.2, y: 0.82, z: -0.4, size: 2.5 },
      { name: 'Potion_1', x: 4.25, y: 0.82, z: 0.1, size: 2.6 },
      { name: 'Shelf_Small_Bottles', x: 4.62, y: 0.82, z: 0.7, size: 1, turn: RIGHT },
      { name: 'BookStand', x: 1.7, z: 1.5, turn: -0.9 },
      { name: 'CandleStick_Stand', x: 0, z: -3.3, size: 1.15, dye: { metal: 0xffd98a } },
      { name: 'Barrel', x: 4.4, z: 2.3 },
      { name: 'Crate_Wooden', x: -4.35, z: 2.5, size: 0.85, turn: 0.15 },
      { name: 'Vase_2', x: -4.35, y: 0.75, z: 2.5, size: 0.8, dye: { paint: 0xc6b2ff } },
    ],
    solid: [block(-0.6, 0.9, 1.35, 1.35), block(-3.2, -3.6, 3.3, 0.5), block(4, -3.6, 1.4, 0.45), block(-4.2, -0.3, 1.1, 2.9), block(-3.2, -0.3, 0.4, 0.4), block(4.2, 0.2, 1, 2.1), block(1.7, 1.5, 0.45, 0.45), block(0, -3.3, 0.5, 0.5), block(4.4, 2.3, 0.7, 0.7), block(-4.35, 2.5, 0.8, 0.8)],
    beds: [],
    stands: [],
    main: { id: 'potion', x: -0.6, z: 0.9, reach: 1.75, sign: [-0.6, 1.9, 0.9], touch: [-0.6, 0.75, 0.9, 0.95] },
  },
  cathouse: {
    walls: { wall: 0xffe8ec, wood: 0xffeedd },
    floor: 0xffe6cf,
    door: 0,
    back: ['window', 'plain', 'door', 'plain', 'window'],
    rug: { x: 0, z: 0.9, r: 2.4 },
    things: [
      { name: 'Bed_Twin1', x: -3.85, z: -2.55, dye: { cloth: 0xff9ccb } },
      { name: 'Bed_Twin2', x: 3.85, z: -2.55, dye: { cloth: 0x8fdcf0 } },
      { name: 'Nightstand_Shelf', x: -2.4, z: -3.6 },
      { name: 'Candle_1', x: -2.4, y: 1.2, z: -3.6, size: 1.8 },
      { name: 'Cabinet', x: 2.15, z: -3.6 },
      { name: 'Vase_4', x: 1.75, y: 1, z: -3.6, dye: { paint: 0xffd36e } },
      { name: 'BookGroup_Small_1', x: 2.35, y: 1, z: -3.6 },
      { name: 'FarmCrate_Empty', x: -4.3, z: 0.7, size: 1.7, turn: LEFT },
      { name: 'FarmCrate_Empty', x: 4.3, z: 0.7, size: 1.7, turn: RIGHT },
      { name: 'FarmCrate_Empty', x: -4.2, z: 2.7, size: 1.7, turn: LEFT + 0.2 },
      { name: 'BookStand', x: 2.6, z: -1.2, turn: -0.5 },
      { name: 'Bench', x: 4.35, z: 2.75, turn: RIGHT, size: 0.75 },
      { name: 'Pot_1', x: 1.7, z: 3.2, size: 0.8, dye: { metal: 0xffd0e4 } },
      { name: 'Pot_1', x: 0.9, z: 3.35, size: 0.8, dye: { metal: 0xc7ecff } },
    ],
    solid: [block(-3.85, -2.55, 1.9, 2.4), block(3.85, -2.55, 1.9, 2.4), block(-2.4, -3.6, 0.7, 0.4), block(2.15, -3.6, 1.4, 0.4), block(-4.3, 0.7, 0.75, 1.25), block(4.3, 0.7, 0.75, 1.25), block(-4.2, 2.7, 0.75, 1.25), block(2.6, -1.2, 0.45, 0.45), block(4.35, 2.75, 0.45, 2.1), block(1.3, 3.3, 1.3, 0.3)],
    beds: [{ x: -3.85, y: 0.52, z: -2.2, turn: 0.5 }, { x: 3.85, y: 0.52, z: -2.2, turn: -0.6 }, { x: -4.3, y: 0.08, z: 0.7, turn: LEFT }, { x: 4.3, y: 0.08, z: 0.7, turn: RIGHT }, { x: -4.2, y: 0.08, z: 2.7, turn: LEFT }],
    stands: [],
    main: { id: 'album', x: 2.15, z: -0.4, reach: 0.95, sign: [2.6, 1.95, -1.2], touch: [2.6, 1, -1.2, 0.7] },
  },
  dressing: {
    walls: { wall: 0xe0f8f3, wood: 0xffeedd },
    floor: 0xffe9d6,
    door: -4,
    back: ['door', 'plain', 'plain', 'plain', 'window'],
    rug: { x: 0, z: -0.4, r: 1.9 },
    things: [
      { name: 'Banner_1_Cloth', x: -1.75, y: 2.75, z: -3.85, dye: { cloth: 0xff9ccb } },
      { name: 'Banner_1_Cloth', x: 1.75, y: 2.75, z: -3.85, dye: { cloth: 0xffcf55 } },
      { name: 'Cabinet', x: 3.9, z: -3.55 },
      { name: 'Vase_2', x: 3.6, y: 1, z: -3.55, size: 0.7, dye: { paint: 0xffb7d6 } },
      { name: 'Vase_4', x: 4.3, y: 1, z: -3.55, dye: { paint: 0xb9a4ff } },
      { name: 'Bench', x: -4.4, z: 0.6, turn: LEFT, size: 0.9 },
      { name: 'Chest_Wood', x: -4.25, z: 2.75, size: 0.8, turn: LEFT },
      { name: 'CandleStick_Stand', x: 2.2, z: -3.3, size: 1.15, dye: { metal: 0xffd98a } },
    ],
    solid: [block(0, -3.6, 1.9, 0.4), block(3.9, -3.55, 1.4, 0.45), block(-4.4, 0.6, 0.55, 2.5), block(-4.25, 2.75, 1, 1.4), block(2.2, -3.3, 0.5, 0.5), block(3.7, -2, 1.1, 1.1), block(3.55, -0.35, 1.1, 1.1), block(3.4, 1.3, 1.1, 1.1)],
    beds: [],
    stands: [{ x: 3.7, z: -2, turn: -0.5 }, { x: 3.55, z: -0.35, turn: -0.5 }, { x: 3.4, z: 1.3, turn: -0.5 }],
    main: { id: 'shop', x: 0, z: -2.1, reach: 1.25, sign: [0, 2.9, -3.6], touch: [0, 1.4, -3.6, 1.15] },
  },
};

export const TREASURE_ROOM: Indoors = {
  ...INDOORS.cottage,
  things: [
    ...INDOORS.cottage.things.filter(({ name }) => name !== 'Cauldron'),
    { name: 'Chest_Wood', x: -0.6, z: 0.9, size: 1.35 },
    { name: 'Coin_Pile', x: 0.5, z: 1.15, size: 1.1 },
  ],
  main: { id: 'treasures', x: -0.6, z: 0.9, reach: 1.75, sign: [-0.6, 1.6, 0.9], touch: [-0.6, 0.6, 0.9, 0.95] },
};

export const doorstep = ({ door }: Indoors): { x: number; z: number } => ({ x: door, z: -WALL + 0.75 });

export function floorOf({ solid }: Indoors): Floor {
  const stand = (x: number, z: number): boolean => Math.abs(x) < WIDE / 2 - 0.4 && z > -WALL + 0.45 && z < WALL - 0.3 && !solid.some((s) => insideBox(s, x, z, 0.25));
  return { stand, height: () => 0, follow: stand, roam: stand };
}
