import type { Print } from './wear';

export interface Look {
  id: string;
  name: string;
  body: 'girl' | 'boy';
  skin: number;
  hair: 'Hair_Long' | 'Hair_Flowing' | 'Hair_Buns' | 'Hair_SimpleParted' | 'Hair_Buzzed';
  hairColor: number;
  hairTips?: number;
  bloom?: Bloom;
  eyes: 'brown' | 'green' | 'blue' | 'violet';
  outfit: 'Peasant' | 'Ranger';
  top: number;
  trim: number;
  legs: number;
  boots: number;
  legsCut?: Look['outfit'];
  bootTrim?: number;
  topPrint?: Print;
  legsPrint?: Print;
  bootsPrint?: Print;
  crown?: Bloom[];
  hood?: { color: number; trim: number };
}

export type Bloom = 'cream' | 'violet' | 'pink' | 'red' | 'yellow';

export const LOOKS: Look[] = [
  { id: 'girl', name: 'Mira', body: 'girl', skin: 0xf7c4a0, hair: 'Hair_Flowing', hairColor: 0x9a5a34, bloom: 'cream', eyes: 'blue', outfit: 'Peasant', top: 0xb48bf0, trim: 0xffe08a, legs: 0xfff4ee, boots: 0xff8fb8 },
  { id: 'green', name: 'Tui', body: 'girl', skin: 0xc98d66, hair: 'Hair_Flowing', hairColor: 0x3d2a35, bloom: 'red', eyes: 'brown', outfit: 'Ranger', top: 0x24c9bd, trim: 0xffb648, legs: 0xff7f6a, boots: 0xffe3b8 },
  { id: 'pink', name: 'Wren', body: 'girl', skin: 0xffcdae, hair: 'Hair_Buns', hairColor: 0xf0713a, bloom: 'yellow', eyes: 'green', outfit: 'Ranger', top: 0xff6fa8, trim: 0xfff0d8, legs: 0x8f7bea, boots: 0xffd25e },
  { id: 'blue', name: 'Zola', body: 'girl', skin: 0x94603f, hair: 'Hair_Buns', hairColor: 0x33232b, bloom: 'pink', eyes: 'brown', outfit: 'Peasant', top: 0xffc93c, trim: 0xff6f61, legs: 0x35c5d6, boots: 0xfff1dc },
  { id: 'lily', name: 'Lily', body: 'girl', skin: 0xfdcba9, hair: 'Hair_Long', hairColor: 0xffd070, hairTips: 0xff8fc4, bloom: 'violet', eyes: 'violet', outfit: 'Peasant', top: 0x5cc4ff, trim: 0xffffff, legs: 0xffb3d1, boots: 0xffffff },
  { id: 'boy', name: 'Kai', body: 'boy', skin: 0xf0c3a2, hair: 'Hair_SimpleParted', hairColor: 0x7a4a2c, eyes: 'green', outfit: 'Peasant', top: 0xff7a59, trim: 0xffe7b0, legs: 0x3d8fd9, boots: 0xc98a52 },
  { id: 'sam', name: 'Sam', body: 'boy', skin: 0x9c6645, hair: 'Hair_Buzzed', hairColor: 0x33232b, eyes: 'brown', outfit: 'Ranger', top: 0x3b8cff, trim: 0xffd257, legs: 0x35508f, boots: 0xf3e2c2 },
  { id: 'leo', name: 'Leo', body: 'boy', skin: 0xfccba8, hair: 'Hair_SimpleParted', hairColor: 0xf0c36a, eyes: 'blue', outfit: 'Peasant', top: 0x35c48d, trim: 0xfff3cf, legs: 0xf2e0c0, boots: 0xe08a4a },
];
