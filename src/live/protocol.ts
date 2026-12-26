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
}

export interface Player extends Card {
  id: number;
  name: string;
}

export type FromPlayer = ({ t: 'hi' } & Card) | ({ t: 'at' } & Spot) | { t: 'do'; act: string } | { t: 'pet'; id: number } | { t: 'away' };

export type FromServer =
  | { t: 'room'; me: { id: number; name: string }; all: Player[] }
  | { t: 'in'; player: Player }
  | { t: 'out'; id: number }
  | { t: 'at'; list: [id: number, x: number, z: number, turn: number][] }
  | { t: 'do'; id: number; act: string }
  | { t: 'pet'; id: number; by: number };

const tidy = (n: number): number => Math.round(n * 100) / 100;

function readSpot(raw: Record<string, unknown>): Spot | null {
  const { x, z, turn } = raw;
  if (typeof x !== 'number' || typeof z !== 'number' || typeof turn !== 'number') return null;
  if (!(Math.abs(x) <= EDGE && Math.abs(z) <= EDGE && Math.abs(turn) < 1e4)) return null;
  return { x: tidy(x), z: tidy(z), turn: tidy(Math.atan2(Math.sin(turn), Math.cos(turn))) };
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
  return { t: 'hi', ...spot, who, cat, place, wear: knownWear(said.wear), ...(Object.keys(outfit).length > 0 && { outfit }), ...(house && { house }) };
}
