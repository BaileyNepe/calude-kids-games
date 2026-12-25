import type { Bloom, Look } from './looks';

export type Slot = 'top' | 'legs' | 'shoes' | 'head' | 'hair';
export const SLOTS: readonly Slot[] = ['top', 'legs', 'shoes', 'head', 'hair'];
export type PrintName = 'spots' | 'stripes' | 'check' | 'stars' | 'hearts' | 'rainbow' | 'glitter';

export interface Print {
  name: PrintName;
  color: number;
}

type Cloth = { cut: Look['outfit']; color: number; trim: number; print?: Print };

export type WearItem = { id: string; name: string; price: number; level: number } & (
  | ({ slot: 'top' } & Cloth)
  | ({ slot: 'legs' } & Omit<Cloth, 'trim'>)
  | ({ slot: 'shoes' } & Omit<Cloth, 'cut'>)
  | { slot: 'head'; crown: Bloom[] }
  | { slot: 'head'; hood: number; trim: number }
  | { slot: 'hair'; color: number; tips?: number }
);

export type Wear = Partial<Record<Slot, string>>;

const print = (name: PrintName, color = 0xffffff): Print => ({ name, color });

export const WEAR: readonly WearItem[] = [
  { id: 'top-sunny', slot: 'top', name: 'Sunny tunic', price: 100, level: 1, cut: 'Peasant', color: 0xffd23e, trim: 0xff7a59 },
  { id: 'top-forest', slot: 'top', name: 'Forest jacket', price: 120, level: 1, cut: 'Ranger', color: 0x35c48d, trim: 0xffe7b0 },
  { id: 'top-berry', slot: 'top', name: 'Berry jacket', price: 120, level: 2, cut: 'Ranger', color: 0xc35be8, trim: 0xffd1f0 },
  { id: 'top-ocean', slot: 'top', name: 'Ocean dots', price: 160, level: 2, cut: 'Peasant', color: 0x25b9dd, trim: 0xffe066, print: print('spots') },
  { id: 'top-hearts', slot: 'top', name: 'Heart tunic', price: 200, level: 3, cut: 'Peasant', color: 0xffc2dd, trim: 0xff5f9a, print: print('hearts', 0xff4f8f) },
  { id: 'top-snow', slot: 'top', name: 'Snowfall jacket', price: 220, level: 4, cut: 'Ranger', color: 0x7fc4ff, trim: 0xffffff, print: print('spots') },
  { id: 'top-stars', slot: 'top', name: 'Starry jacket', price: 240, level: 5, cut: 'Ranger', color: 0x4a55d9, trim: 0xffd23e, print: print('stars', 0xffe46b) },
  { id: 'top-parrot', slot: 'top', name: 'Parrot stripes', price: 240, level: 6, cut: 'Peasant', color: 0x3fcf6a, trim: 0xffa02e, print: print('stripes', 0xffe14a) },
  { id: 'top-picnic', slot: 'top', name: 'Picnic check', price: 240, level: 7, cut: 'Peasant', color: 0xff6a5e, trim: 0xffffff, print: print('check') },
  { id: 'top-candy', slot: 'top', name: 'Candy stripes', price: 260, level: 8, cut: 'Peasant', color: 0xff7fbd, trim: 0xffffff, print: print('stripes') },
  { id: 'top-ember', slot: 'top', name: 'Ember jacket', price: 320, level: 9, cut: 'Ranger', color: 0xff5a3c, trim: 0xffe066, print: print('stripes', 0xffb52e) },
  { id: 'top-crystal', slot: 'top', name: 'Crystal jacket', price: 360, level: 10, cut: 'Ranger', color: 0x6fd0ff, trim: 0xe8c8ff, print: print('glitter') },
  { id: 'top-cloud', slot: 'top', name: 'Cloud tunic', price: 360, level: 11, cut: 'Peasant', color: 0xffffff, trim: 0xffb8dc, print: print('spots', 0x9ad8ff) },
  { id: 'top-glitter', slot: 'top', name: 'Glitter tunic', price: 450, level: 13, cut: 'Peasant', color: 0x9b6bff, trim: 0xffd23e, print: print('glitter', 0xfff3b8) },
  { id: 'top-dream', slot: 'top', name: 'Dream jacket', price: 440, level: 14, cut: 'Ranger', color: 0xb79bff, trim: 0xffe9a0, print: print('stars', 0xfff0a8) },
  { id: 'top-rainbow', slot: 'top', name: 'Rainbow jacket', price: 500, level: 15, cut: 'Ranger', color: 0xffffff, trim: 0xffffff, print: print('rainbow') },

  { id: 'legs-sky', slot: 'legs', name: 'Sky trousers', price: 80, level: 1, cut: 'Peasant', color: 0x4aa8ff },
  { id: 'legs-pink', slot: 'legs', name: 'Pink trousers', price: 80, level: 1, cut: 'Peasant', color: 0xff8fc4 },
  { id: 'legs-mint', slot: 'legs', name: 'Mint leggings', price: 90, level: 3, cut: 'Ranger', color: 0x63e0bd },
  { id: 'legs-stars', slot: 'legs', name: 'Night sky leggings', price: 200, level: 5, cut: 'Ranger', color: 0x3f46b8, print: print('stars', 0xffe46b) },
  { id: 'legs-plum', slot: 'legs', name: 'Plum leggings', price: 170, level: 6, cut: 'Ranger', color: 0x7a55d6 },
  { id: 'legs-check', slot: 'legs', name: 'Lemon check', price: 190, level: 7, cut: 'Peasant', color: 0xf7ab00, print: print('check') },
  { id: 'legs-spots', slot: 'legs', name: 'Spotty leggings', price: 200, level: 8, cut: 'Ranger', color: 0xff6f8f, print: print('spots') },
  { id: 'legs-cloud', slot: 'legs', name: 'Cloud trousers', price: 280, level: 11, cut: 'Peasant', color: 0xffffff, print: print('spots', 0xffb8dc) },
  { id: 'legs-mermaid', slot: 'legs', name: 'Mermaid leggings', price: 320, level: 12, cut: 'Ranger', color: 0x1fb8b0, print: print('glitter', 0xc8fff0) },
  { id: 'legs-rainbow', slot: 'legs', name: 'Rainbow leggings', price: 420, level: 15, cut: 'Ranger', color: 0xffffff, print: print('rainbow') },

  { id: 'shoes-red', slot: 'shoes', name: 'Cherry boots', price: 60, level: 1, color: 0xf0435a, trim: 0xffffff },
  { id: 'shoes-white', slot: 'shoes', name: 'Snow boots', price: 60, level: 1, color: 0xffffff, trim: 0x9fd8ff },
  { id: 'shoes-mint', slot: 'shoes', name: 'Mint boots', price: 60, level: 2, color: 0x52dcb8, trim: 0xfff3cf },
  { id: 'shoes-lilac', slot: 'shoes', name: 'Lilac boots', price: 60, level: 4, color: 0xb48bf0, trim: 0xffe08a },
  { id: 'shoes-lava', slot: 'shoes', name: 'Lava boots', price: 240, level: 9, color: 0xff6a2e, trim: 0xffe066 },
  { id: 'shoes-crystal', slot: 'shoes', name: 'Crystal boots', price: 280, level: 10, color: 0xb48bff, trim: 0xffffff, print: print('glitter') },
  { id: 'shoes-gold', slot: 'shoes', name: 'Gold glitter boots', price: 360, level: 14, color: 0xffc62e, trim: 0xffffff, print: print('glitter', 0xfff7cf) },

  { id: 'head-daisy', slot: 'head', name: 'Daisy crown', price: 120, level: 1, crown: ['cream', 'cream', 'yellow'] },
  { id: 'head-rose', slot: 'head', name: 'Rose crown', price: 120, level: 3, crown: ['red', 'pink'] },
  { id: 'head-hood-pink', slot: 'head', name: 'Cosy pink hood', price: 180, level: 4, hood: 0xff8fc4, trim: 0xffffff },
  { id: 'head-hood-night', slot: 'head', name: 'Midnight hood', price: 210, level: 5, hood: 0x4a55d9, trim: 0xffd23e },
  { id: 'head-violet', slot: 'head', name: 'Violet crown', price: 190, level: 6, crown: ['violet', 'cream'] },
  { id: 'head-meadow', slot: 'head', name: 'Meadow crown', price: 340, level: 13, crown: ['pink', 'yellow', 'violet', 'cream', 'red'] },

  { id: 'hair-pink', slot: 'hair', name: 'Bubblegum', price: 100, level: 1, color: 0xff86c0 },
  { id: 'hair-blue', slot: 'hair', name: 'Blueberry', price: 100, level: 1, color: 0x4a7dff },
  { id: 'hair-mint', slot: 'hair', name: 'Mint', price: 100, level: 2, color: 0x4fd9b4 },
  { id: 'hair-sunset', slot: 'hair', name: 'Sunset', price: 220, level: 7, color: 0xff6f8f, tips: 0xffc83a },
  { id: 'hair-lilac', slot: 'hair', name: 'Lilac', price: 190, level: 8, color: 0xb28cf5 },
  { id: 'hair-mermaid', slot: 'hair', name: 'Mermaid', price: 320, level: 12, color: 0x25c2c9, tips: 0xb06bff },
];

export const wearFor = (level: number): WearItem[] => WEAR.filter((w) => w.level === level);

const byId = new Map(WEAR.map((w) => [w.id, w]));
export const wearItem = (id: string): WearItem | undefined => byId.get(id);

export function knownWear(raw: unknown): Wear {
  const wear: Wear = {};
  if (typeof raw !== 'object' || raw === null) return wear;
  for (const slot of SLOTS) {
    const id: unknown = (raw as Record<string, unknown>)[slot];
    if (typeof id === 'string' && wearItem(id)?.slot === slot) wear[slot] = id;
  }
  return wear;
}

export function dressed(look: Look, wear: Wear): Look {
  const out = { ...look };
  for (const slot of SLOTS) {
    const item = wear[slot] ? wearItem(wear[slot]) : undefined;
    if (!item) continue;
    if (item.slot === 'top') Object.assign(out, { outfit: item.cut, legsCut: out.legsCut ?? look.outfit, top: item.color, trim: item.trim, topPrint: item.print });
    else if (item.slot === 'legs') Object.assign(out, { legsCut: item.cut, legs: item.color, legsPrint: item.print });
    else if (item.slot === 'shoes') Object.assign(out, { boots: item.color, bootTrim: item.trim, bootsPrint: item.print });
    else if (item.slot === 'hair') Object.assign(out, { hairColor: item.color, hairTips: item.tips });
    else if ('crown' in item) Object.assign(out, { crown: item.crown });
    else Object.assign(out, { hood: { color: item.hood, trim: item.trim } });
  }
  return out;
}
