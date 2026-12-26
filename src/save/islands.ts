import type { GameName } from './save';

export interface IslandDef {
  games: readonly GameName[];
  topics: readonly string[];
}

export const ISLANDS: readonly IslandDef[] = [
  { games: ['garden', 'stones', 'market'], topics: ['count', 'bonds', 'groups', 'money', 'times', 'area', 'sequences', 'add-sub', 'maori', 'factors', 'gst', 'quadratics'] },
  { games: ['dive', 'dash', 'potion'], topics: ['sums', 'count', 'halves', 'two-digit', 'decimals', 'fraction-of', 'negatives', 'estimate', 'duration', 'swap', 'charts', 'speed'] },
  { games: ['post', 'garden', 'stones'], topics: ['shapes', 'count', 'place', 'skip', 'times', 'divide', 'sequences', 'graphs', 'area', 'maori', 'big', 'symmetry', 'similar', 'inequalities'] },
  { games: ['bridge', 'potion', 'dash'], topics: ['bonds', 'sums', 'two-digit', 'add-sub', 'decimals', 'fraction-sums', 'estimate', 'percent', 'units', 'swap', 'volume', 'pythagoras'] },
  { games: ['rocket', 'post', 'market'], topics: ['count', 'shapes', 'clock', 'place', 'money', 'times', 'angles', 'operations', 'powers', 'graphs', 'turns', 'duration', 'big', 'speed', 'gst'] },
  { games: ['balance', 'stones', 'bridge'], topics: ['bonds', 'sums', 'skip', 'groups', 'add-sub', 'equivalent', 'equations', 'expressions', 'sequences', 'detective', 'sentences', 'units', 'powers', 'inequalities', 'quadratics'] },
  { games: ['pyramid', 'market', 'rocket'], topics: ['shapes', 'count', 'money', 'clock', 'area', 'divide', 'angles', 'percent', 'estimate', 'data', 'symmetry', 'charts', 'factors', 'spread', 'volume', 'similar', 'gst'] },
  { games: ['factory', 'balance', 'potion'], topics: ['bonds', 'shapes', 'groups', 'halves', 'equivalent', 'fraction-of', 'times', 'ratio', 'percent', 'equations', 'units', 'swap', 'chance', 'circles'] },
  { games: ['bridge', 'dash', 'pyramid'], topics: ['sums', 'count', 'two-digit', 'place', 'fraction-sums', 'decimals', 'add-sub', 'negatives', 'powers', 'operations', 'angles', 'turns', 'factors', 'tens', 'pythagoras'] },
  { games: ['dive', 'factory', 'post'], topics: ['shapes', 'bonds', 'skip', 'halves', 'equivalent', 'fraction-of', 'divide', 'percent', 'graphs', 'data', 'ratio', 'maori', 'charts', 'chance', 'spread', 'speed'] },
  { games: ['rocket', 'pyramid', 'garden'], topics: ['count', 'sums', 'clock', 'groups', 'times', 'estimate', 'area', 'powers', 'operations', 'expressions', 'duration', 'tens', 'circles', 'similar', 'quadratics'] },
  { games: ['dive', 'dash', 'balance'], topics: ['bonds', 'shapes', 'two-digit', 'money', 'decimals', 'sequences', 'negatives', 'equations', 'data', 'detective', 'sentences', 'charts', 'spread', 'inequalities', 'speed'] },
  { games: ['potion', 'post', 'factory'], topics: ['count', 'sums', 'halves', 'place', 'fraction-sums', 'fraction-of', 'area', 'ratio', 'graphs', 'angles', 'turns', 'symmetry', 'big', 'volume', 'chance'] },
  { games: ['stones', 'bridge', 'rocket'], topics: ['bonds', 'shapes', 'skip', 'clock', 'add-sub', 'equivalent', 'sequences', 'operations', 'expressions', 'detective', 'powers', 'units', 'duration', 'tens', 'circles', 'pythagoras'] },
  {
    games: ['dive', 'potion', 'dash', 'stones', 'market', 'garden', 'post', 'bridge', 'rocket', 'balance', 'pyramid', 'factory'],
    topics: [
      'count', 'bonds', 'sums', 'shapes', 'place', 'groups', 'halves', 'clock', 'times', 'divide', 'money', 'fraction-of', 'percent', 'ratio', 'equations', 'graphs', 'area', 'data',
      'maori', 'sentences', 'turns', 'charts', 'units', 'big', 'factors', 'swap', 'chance', 'powers', 'spread', 'volume', 'speed', 'pythagoras', 'gst', 'quadratics',
    ],
  },
];

export const islandFor = (place: number): IslandDef => ISLANDS[Math.max(0, Math.min(ISLANDS.length - 1, place - 1))]!;
