export type FindSlot = 'head' | 'face' | 'neck' | 'back';
export const FIND_SLOTS: readonly FindSlot[] = ['head', 'face', 'neck', 'back'];
export type Outfit = Partial<Record<FindSlot, string>>;

export type Charm = 'shell' | 'acorn' | 'gem' | 'moon' | 'spark';
export type Model =
  | { kind: 'flowers'; petals: number[]; leaf: number }
  | { kind: 'brim'; crown: number; band: number; wide: number; tall: number; curl?: number }
  | { kind: 'toadstool'; cap: number; dots: number }
  | { kind: 'bobble'; wool: number; stripe: number; bobble: number }
  | { kind: 'helmet'; ring: number }
  | { kind: 'cupcake'; icing: number; paper: number; cherry: number }
  | { kind: 'spikes'; band: number; tips: number[]; glow: number }
  | { kind: 'halo'; color: number }
  | { kind: 'pirate'; hat: number; trim: number }
  | { kind: 'nightcap'; cloth: number; trim: number }
  | { kind: 'horn'; colors: number[] }
  | { kind: 'glasses'; lens: 'round' | 'star' | 'heart' | 'sun'; frame: number; glass: number }
  | { kind: 'goggles'; strap: number; glass: number }
  | { kind: 'monocle'; rim: number; glass: number }
  | { kind: 'mask'; cloth: number; trim: number }
  | { kind: 'bow'; cloth: number; dots: number }
  | { kind: 'collar'; band: number; charm: Charm; color: number }
  | { kind: 'scarf'; colors: number[] }
  | { kind: 'beads'; colors: number[]; size: number }
  | { kind: 'garland'; petals: number[] }
  | { kind: 'bandana'; cloth: number; dots: number }
  | { kind: 'cape'; colors: number[] }
  | { kind: 'wings'; cut: 'butterfly' | 'feather' | 'dragon' | 'fairy'; inner: number; outer: number }
  | { kind: 'rocket'; tank: number; tip: number }
  | { kind: 'balloons'; colors: number[] }
  | { kind: 'fin'; color: number };

export interface Find {
  id: string;
  name: string;
  slot: FindSlot;
  place: number;
  model: Model;
}

export const FINDS: readonly Find[] = [
  { id: 'daisy-crown', name: 'Daisy crown', slot: 'head', place: 1, model: { kind: 'flowers', petals: [0xffffff, 0xfff3b8], leaf: 0x5fc24a } },
  { id: 'ladybird-bow', name: 'Ladybird bow', slot: 'neck', place: 1, model: { kind: 'bow', cloth: 0xff4b4b, dots: 0x2b2350 } },
  { id: 'butterfly-wings', name: 'Butterfly wings', slot: 'back', place: 1, model: { kind: 'wings', cut: 'butterfly', inner: 0xffc83a, outer: 0xff7fb8 } },

  { id: 'sun-hat', name: 'Straw sunhat', slot: 'head', place: 2, model: { kind: 'brim', crown: 0xffe09a, band: 0xff7f8f, wide: 0.17, tall: 0.07 } },
  { id: 'sunglasses', name: 'Beach sunglasses', slot: 'face', place: 2, model: { kind: 'glasses', lens: 'sun', frame: 0xff5f7f, glass: 0x2b2350 } },
  { id: 'shell-collar', name: 'Shell collar', slot: 'neck', place: 2, model: { kind: 'collar', band: 0x35c5e8, charm: 'shell', color: 0xffc9b0 } },

  { id: 'toadstool-hat', name: 'Toadstool hat', slot: 'head', place: 3, model: { kind: 'toadstool', cap: 0xff5247, dots: 0xffffff } },
  { id: 'acorn-collar', name: 'Acorn collar', slot: 'neck', place: 3, model: { kind: 'collar', band: 0x4f9a4a, charm: 'acorn', color: 0xd98a45 } },
  { id: 'leaf-cape', name: 'Leaf cape', slot: 'back', place: 3, model: { kind: 'cape', colors: [0x5cc24e, 0x9be35a] } },

  { id: 'bobble-hat', name: 'Bobble hat', slot: 'head', place: 4, model: { kind: 'bobble', wool: 0x4a8fe8, stripe: 0xffffff, bobble: 0xff6f8f } },
  { id: 'ski-goggles', name: 'Ski goggles', slot: 'face', place: 4, model: { kind: 'goggles', strap: 0xff8a3a, glass: 0x7fe0ff } },
  { id: 'stripy-scarf', name: 'Stripy scarf', slot: 'neck', place: 4, model: { kind: 'scarf', colors: [0xff5f6f, 0xffffff] } },

  { id: 'space-helmet', name: 'Space helmet', slot: 'head', place: 5, model: { kind: 'helmet', ring: 0xffffff } },
  { id: 'star-glasses', name: 'Star glasses', slot: 'face', place: 5, model: { kind: 'glasses', lens: 'star', frame: 0xffd23e, glass: 0x6f5fd8 } },
  { id: 'rocket-pack', name: 'Rocket pack', slot: 'back', place: 5, model: { kind: 'rocket', tank: 0xf4f2ff, tip: 0xff5f6f } },

  { id: 'explorer-hat', name: 'Explorer hat', slot: 'head', place: 6, model: { kind: 'brim', crown: 0xd9b87a, band: 0x8a5f3a, wide: 0.14, tall: 0.09 } },
  { id: 'flower-garland', name: 'Flower garland', slot: 'neck', place: 6, model: { kind: 'garland', petals: [0xff5f8f, 0xffa02e, 0xffd83a] } },
  { id: 'parrot-wings', name: 'Parrot wings', slot: 'back', place: 6, model: { kind: 'wings', cut: 'feather', inner: 0xff4f4f, outer: 0x2fc4e8 } },

  { id: 'cowboy-hat', name: 'Cowboy hat', slot: 'head', place: 7, model: { kind: 'brim', crown: 0xb8743f, band: 0x6a3f28, wide: 0.17, tall: 0.1, curl: 0.05 } },
  { id: 'round-glasses', name: 'Round glasses', slot: 'face', place: 7, model: { kind: 'glasses', lens: 'round', frame: 0xc98a2e, glass: 0xdff4ff } },
  { id: 'red-bandana', name: 'Red bandana', slot: 'neck', place: 7, model: { kind: 'bandana', cloth: 0xe8413f, dots: 0xffffff } },

  { id: 'cupcake-hat', name: 'Cupcake hat', slot: 'head', place: 8, model: { kind: 'cupcake', icing: 0xff9fd2, paper: 0x7fe8e0, cherry: 0xff3f5f } },
  { id: 'heart-glasses', name: 'Heart glasses', slot: 'face', place: 8, model: { kind: 'glasses', lens: 'heart', frame: 0xff5f9f, glass: 0xffc4de } },
  { id: 'sweetie-beads', name: 'Sweetie necklace', slot: 'neck', place: 8, model: { kind: 'beads', colors: [0xff7fc0, 0x7fe8e0, 0xfff07a, 0xcdb0ff], size: 0.024 } },

  { id: 'lava-crown', name: 'Lava crown', slot: 'head', place: 9, model: { kind: 'spikes', band: 0x7c4a5f, tips: [0xff6a2a, 0xffc83a], glow: 0xff5a1a } },
  { id: 'ember-collar', name: 'Ember collar', slot: 'neck', place: 9, model: { kind: 'collar', band: 0x5a3a55, charm: 'gem', color: 0xff7a2a } },
  { id: 'dragon-wings', name: 'Dragon wings', slot: 'back', place: 9, model: { kind: 'wings', cut: 'dragon', inner: 0xff8a4a, outer: 0xc83a4f } },

  { id: 'crystal-tiara', name: 'Crystal tiara', slot: 'head', place: 10, model: { kind: 'spikes', band: 0xe6ecff, tips: [0x8fe8ff, 0xd8a0ff], glow: 0x9fd8ff } },
  { id: 'monocle', name: 'Diamond monocle', slot: 'face', place: 10, model: { kind: 'monocle', rim: 0xffd23e, glass: 0xc8f4ff } },
  { id: 'gem-collar', name: 'Gem collar', slot: 'neck', place: 10, model: { kind: 'collar', band: 0x8a6fd8, charm: 'gem', color: 0xff7fe0 } },

  { id: 'halo', name: 'Golden halo', slot: 'head', place: 11, model: { kind: 'halo', color: 0xffe066 } },
  { id: 'cloud-ruff', name: 'Cloud scarf', slot: 'neck', place: 11, model: { kind: 'beads', colors: [0xffffff, 0xf2f6ff], size: 0.042 } },
  { id: 'balloon-bunch', name: 'Bunch of balloons', slot: 'back', place: 11, model: { kind: 'balloons', colors: [0xff7f9f, 0xffd23e, 0x6fc8ff] } },

  { id: 'pirate-hat', name: 'Pirate hat', slot: 'head', place: 12, model: { kind: 'pirate', hat: 0x352a52, trim: 0xffd23e } },
  { id: 'pearl-necklace', name: 'Pearl necklace', slot: 'neck', place: 12, model: { kind: 'beads', colors: [0xfff6f0, 0xffe4ee], size: 0.02 } },
  { id: 'shark-fin', name: 'Shark fin', slot: 'back', place: 12, model: { kind: 'fin', color: 0x6f9fc0 } },

  { id: 'rosebud-crown', name: 'Rosebud crown', slot: 'head', place: 13, model: { kind: 'flowers', petals: [0xff6fa0, 0xff9fc4], leaf: 0x4fae6a } },
  { id: 'firefly-collar', name: 'Firefly collar', slot: 'neck', place: 13, model: { kind: 'collar', band: 0x6f8f4f, charm: 'spark', color: 0xfff07a } },
  { id: 'fairy-wings', name: 'Fairy wings', slot: 'back', place: 13, model: { kind: 'wings', cut: 'fairy', inner: 0xe0fff4, outer: 0xc8a8ff } },

  { id: 'nightcap', name: 'Nightcap', slot: 'head', place: 14, model: { kind: 'nightcap', cloth: 0x8f7fe8, trim: 0xffffff } },
  { id: 'sleep-mask', name: 'Sleep mask', slot: 'face', place: 14, model: { kind: 'mask', cloth: 0x6f64e6, trim: 0xffe9a0 } },
  { id: 'moon-collar', name: 'Moon collar', slot: 'neck', place: 14, model: { kind: 'collar', band: 0x5a5fd8, charm: 'moon', color: 0xffe98a } },

  { id: 'unicorn-horn', name: 'Unicorn horn', slot: 'head', place: 15, model: { kind: 'horn', colors: [0xffffff, 0xffb8e4, 0xffe066] } },
  { id: 'rainbow-scarf', name: 'Rainbow scarf', slot: 'neck', place: 15, model: { kind: 'scarf', colors: [0xff5f6f, 0xffa04a, 0xffe04a, 0x6fdc7a, 0x5fb8ff, 0xb07bff] } },
  { id: 'rainbow-cape', name: 'Rainbow cape', slot: 'back', place: 15, model: { kind: 'cape', colors: [0xff5f6f, 0xffa04a, 0xffe04a, 0x6fdc7a, 0x5fb8ff, 0xb07bff] } },
];

const byId = new Map(FINDS.map((f) => [f.id, f]));
export const findById = (id: string): Find | undefined => byId.get(id);
export const findsFor = (place: number): Find[] => FINDS.filter((f) => f.place === place);

export function knownOutfit(raw: unknown): Outfit {
  if (typeof raw !== 'object' || raw === null) return {};
  return Object.fromEntries(FIND_SLOTS.flatMap((slot) => {
    const id: unknown = (raw as Record<string, unknown>)[slot];
    return typeof id === 'string' && findById(id)?.slot === slot ? [[slot, id]] : [];
  }));
}
