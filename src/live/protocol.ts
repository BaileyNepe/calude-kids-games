import type { Move } from '../art/people';
import { LOOKS } from '../art/looks';
import { knownWear, type Wear } from '../art/wear';
import { isHouse, type House } from '../island/land';
import { getCat, MAX_LEVEL } from '../save/cats';
import { knownOutfit, type Outfit } from '../save/finds';

export const LIVE_PATH = '/live';
export const ROOM_SIZE = 8;
export const MAX_MESSAGE = 512;
export const EDGE = 55;

export interface Act {
  id: string;
  name: string;
  kind: 'emote' | 'dance';
  face?: string;
  move?: Move;
}

export const ACTS: readonly Act[] = [
  { id: 'wave', name: 'Wave', kind: 'emote', face: '👋', move: 'wave' },
  { id: 'cheer', name: 'Cheer', kind: 'emote', face: '🎉', move: 'cheer' },
  { id: 'love', name: 'Love it', kind: 'emote', face: '💖' },
  { id: 'laugh', name: 'Laugh', kind: 'emote', face: '😂' },
  { id: 'wow', name: 'Wow', kind: 'emote', face: '😮' },
  { id: 'think', name: 'Think', kind: 'emote', face: '🤔', move: 'think' },
  { id: 'groove', name: 'Groove', kind: 'dance', move: 'dance' },
  { id: 'disco', name: 'Disco', kind: 'dance', move: 'disco' },
  { id: 'robot', name: 'Robot', kind: 'dance', move: 'robot' },
  { id: 'hop', name: 'Bunny hop', kind: 'dance', move: 'hop' },
  { id: 'sit', name: 'Sit down', kind: 'dance', move: 'sit' },
];
export const actById = (id: string): Act | undefined => ACTS.find((a) => a.id === id);

export const DUOS = ['bridge', 'dash'] as const;
export type Duo = (typeof DUOS)[number];

export interface Mark {
  at: number;
  x: number;
  y: number;
  n: number;
  clean: number;
  mended: number;
  stars: number;
  over: boolean;
}

export interface Spot {
  x: number;
  z: number;
  turn: number;
}

export interface Card extends Spot {
  who: string;
  wear: Wear;
  cat: string;
  place: number;
  outfit?: Outfit;
  house?: House;
  plays?: true;
}

export interface Player extends Card {
  id: number;
  name: string;
}

export type FromPlayer =
  | ({ t: 'hi' } & Card)
  | ({ t: 'at' } & Spot)
  | { t: 'do'; act: string }
  | { t: 'pet'; id: number }
  | { t: 'away' }
  | { t: 'ask'; id: number; game: Duo }
  | { t: 'reply'; yes: boolean }
  | { t: 'mark'; mark: Mark }
  | { t: 'quit' };

export type FromServer =
  | { t: 'room'; me: { id: number; name: string }; all: Player[] }
  | { t: 'in'; player: Player }
  | { t: 'out'; id: number }
  | { t: 'at'; list: [id: number, x: number, z: number, turn: number][] }
  | { t: 'do'; id: number; act: string }
  | { t: 'pet'; id: number; by: number }
  | { t: 'asked'; id: number; game: Duo }
  | { t: 'unasked' }
  | { t: 'begin'; game: Duo; seed: number; friend: Player }
  | { t: 'mark'; mark: Mark }
  | { t: 'first'; id: number }
  | { t: 'gone' };

const tidy = (n: number): number => Math.round(n * 100) / 100;

function readSpot(raw: Record<string, unknown>): Spot | null {
  const { x, z, turn } = raw;
  if (typeof x !== 'number' || typeof z !== 'number' || typeof turn !== 'number') return null;
  if (!(Math.abs(x) <= EDGE && Math.abs(z) <= EDGE && Math.abs(turn) < 1e4)) return null;
  return { x: tidy(x), z: tidy(z), turn: tidy(Math.atan2(Math.sin(turn), Math.cos(turn))) };
}

const within = (v: unknown, most: number): v is number => typeof v === 'number' && Math.abs(v) <= most;
const upTo = (v: unknown, most: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most;

function readMark(raw: unknown): Mark | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { at, x, y, n, clean, mended, stars, over } = raw as Record<string, unknown>;
  if (!within(at, 1000) || !within(x, 100) || !within(y, 100)) return null;
  if (!upTo(n, 20) || !upTo(clean, 20) || !upTo(mended, 20) || !upTo(stars, 200) || typeof over !== 'boolean') return null;
  return { at: tidy(at), x: tidy(x), y: tidy(y), n, clean, mended, stars, over };
}

export function readMessage(text: string): FromPlayer | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const said = raw as Record<string, unknown>;
  if (said.t === 'away') return { t: 'away' };
  if (said.t === 'quit') return { t: 'quit' };
  if (said.t === 'reply') return typeof said.yes === 'boolean' ? { t: 'reply', yes: said.yes } : null;
  if (said.t === 'ask') {
    const game = DUOS.find((d) => d === said.game);
    return game && Number.isSafeInteger(said.id) ? { t: 'ask', id: said.id as number, game } : null;
  }
  if (said.t === 'mark') {
    const mark = readMark(said.mark);
    return mark && { t: 'mark', mark };
  }
  if (said.t === 'do') return typeof said.act === 'string' && actById(said.act) ? { t: 'do', act: said.act } : null;
  if (said.t === 'pet') return Number.isSafeInteger(said.id) ? { t: 'pet', id: said.id as number } : null;
  const spot = readSpot(said);
  if (!spot) return null;
  if (said.t === 'at') return { t: 'at', ...spot };
  if (said.t !== 'hi') return null;
  const { who, cat, house, place = 1 } = said;
  if (house !== undefined && !isHouse(house)) return null;
  if (typeof place !== 'number' || !Number.isInteger(place) || place < 1 || place > MAX_LEVEL) return null;
  if (typeof who !== 'string' || !LOOKS.some((l) => l.id === who) || typeof cat !== 'string' || !getCat(cat)) return null;
  const outfit = knownOutfit(said.outfit);
  return { t: 'hi', ...spot, who, cat, place, wear: knownWear(said.wear), ...(Object.keys(outfit).length > 0 && { outfit }), ...(house && { house }), ...(said.plays === true && { plays: true as const }) };
}
