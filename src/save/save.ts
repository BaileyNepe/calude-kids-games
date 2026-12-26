import { FIRST_YEAR, LAST_YEAR, newLearner, recordAnswer, startLevel, topicsOn, yearAt, type Learner } from '../maths/learner';
import { ISLANDERS, type Post } from '../island/islanders';
import type { Taught } from '../maths/lessons';
import { SKILLS } from '../maths/skills';
import { knownWear, wearItem, type Slot, type Wear } from '../art/wear';
import { getCat, levelProgress, MAX_LEVEL, rollReward, type RewardResult } from './cats';
import { findById, FIND_SLOTS, knownOutfit, type FindSlot, type Outfit } from './finds';
import { addXp, OLD_CATS_TO_OPEN, oldXpToOpen, worth, xpToOpen } from './xp';

export const GAMES = ['dive', 'potion', 'dash', 'stones', 'market', 'garden', 'post', 'bridge', 'rocket', 'balance', 'pyramid', 'factory'] as const;
export type GameName = (typeof GAMES)[number];

export interface Save {
  version: 3;
  coins: number;
  cats: string[];
  buddy: string | null;
  character: string | null;
  owned: string[];
  wear: Wear;
  found: string[];
  outfits: Record<string, Outfit>;
  luck: number;
  level: number;
  place: number;
  xp: number;
  resting: boolean;
  practise: string[];
  taught: Partial<Record<Post, Taught>>;
  learner: Learner;
  sound: boolean;
  music: boolean;
  readAloud: boolean;
  others: boolean;
  plays: boolean;
  finished: Record<GameName, number>;
  best: Record<GameName, number>;
}

export interface Shelf {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const KEY = 'math-world-v2-save';
export const OLD_KEY = 'math-world-save';
export const FIRST_CATS = ['tabby', 'daisy', 'grey', 'pumpkin'] as const;

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v);
const whole = (v: unknown, fallback: number, least = 0, most = Number.MAX_SAFE_INTEGER): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(least, Math.min(most, Math.floor(v))) : fallback;
const counts = (raw?: unknown): Record<GameName, number> => Object.fromEntries(GAMES.map((g) => [g, whole(isObject(raw) ? raw[g] : 0, 0)])) as Record<GameName, number>;

const START_YEAR = 4;
const ADDED_WITH_YEARS = ['maori', 'big', 'factors', 'tens', 'swap', 'gst', 'sentences', 'inequalities', 'quadratics', 'units', 'duration', 'volume', 'circles', 'speed', 'pythagoras', 'turns', 'symmetry', 'similar', 'charts', 'spread', 'chance'];

export const freshSave = (): Save => ({
  version: 3,
  coins: 0,
  cats: [],
  buddy: null,
  character: null,
  owned: [],
  wear: {},
  found: [],
  outfits: {},
  luck: 0,
  level: 1,
  place: 1,
  xp: 0,
  resting: false,
  practise: [],
  taught: {},
  learner: newLearner(START_YEAR),
  sound: true,
  music: true,
  readAloud: false,
  others: true,
  plays: true,
  finished: counts(),
  best: counts(),
});

const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const knownCats = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((id): id is string => typeof id === 'string' && getCat(id) !== undefined))] : []);

function tidyTaught(raw: unknown): Save['taught'] {
  if (!isObject(raw)) return {};
  return Object.fromEntries(ISLANDERS.flatMap(({ id, teaches }) => {
    const last = raw[id];
    return isObject(last) && typeof last.skill === 'string' && teaches.includes(last.skill) ? [[id, { skill: last.skill, right: last.right === true }]] : [];
  }));
}

function tidyOutfits(raw: unknown, cats: readonly string[], found: readonly string[]): Save['outfits'] {
  if (!isObject(raw)) return {};
  return Object.fromEntries(cats.flatMap((id) => {
    const outfit = Object.fromEntries(Object.entries(knownOutfit(raw[id])).filter(([, item]) => found.includes(item)));
    return Object.keys(outfit).length ? [[id, outfit]] : [];
  }));
}

function readXp(raw: Loose, level: number): number {
  if (raw.version === 2 || raw.version === 3) return whole(raw.xp, 0, 0, xpToOpen(level));
  const old = oldXpToOpen(level);
  return old ? Math.floor((whole(raw.xp, 0, 0, old) / old) * xpToOpen(level)) : 0;
}

function parseObject(text: string | null): Loose | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

function oldProgress(cats: readonly string[], reached: number): { level: number; xp: number } {
  let level = reached;
  while (level < MAX_LEVEL && levelProgress(cats, level).have >= OLD_CATS_TO_OPEN) level++;
  const share = level < MAX_LEVEL ? levelProgress(cats, level).have / OLD_CATS_TO_OPEN : 0;
  return { level, xp: Math.floor(share * xpToOpen(level)) };
}

function tidyTopics(raw: Loose, byYear: boolean): Learner['topics'] {
  const known = SKILLS.filter(({ id }) => typeof raw[id] === 'boolean').map(({ id }) => [id, raw[id] as boolean] as const);
  const choseEveryOne = !byYear && SKILLS.every(({ id }) => ADDED_WITH_YEARS.includes(id) || typeof raw[id] === 'boolean');
  return Object.fromEntries([...known, ...(choseEveryOne ? ADDED_WITH_YEARS.map((id) => [id, false] as const) : [])]);
}

function tidyLearner(raw: unknown, byYear: boolean): Learner {
  if (!isObject(raw)) return newLearner(START_YEAR);
  const year = (v: unknown, fallback: number): number => (typeof v === 'number' ? whole(byYear ? v : yearAt(v), fallback, FIRST_YEAR, LAST_YEAR) : fallback);
  const learner = newLearner(year(raw.stage, year(raw.age, START_YEAR)));
  learner.form = whole(raw.form, 0, -20, 20);
  learner.fixed = typeof raw.fixed === 'number' ? year(raw.fixed, learner.stage) : null;
  if (isObject(raw.topics)) {
    learner.topics = tidyTopics(raw.topics, byYear);
    if (!topicsOn(learner).length) learner.topics = {};
  }
  if (!isObject(raw.skills)) return learner;
  for (const { id, levels } of SKILLS) {
    const r = raw.skills[id];
    if (!isObject(r)) continue;
    learner.skills[id] = {
      level: byYear ? whole(r.level, 1, 1, levels.length) : startLevel(id, learner.stage),
      run: byYear ? whole(r.run, 0) : 0,
      slips: byYear ? whole(r.slips, 0) : 0,
      seen: whole(r.seen, 0),
      correct: whole(r.correct, 0),
      strength: whole(r.strength, 0, 0, 5),
      due: whole(r.due, 0),
    };
  }
  return learner;
}

export function readSave(shelf: Shelf): Save {
  const fresh = freshSave();
  const raw = parseObject(shelf.getItem(KEY));
  if (raw) {
    const cats = knownCats(raw.cats);
    const owned = [...new Set(Array.isArray(raw.owned) ? raw.owned.filter((id): id is string => typeof id === 'string' && wearItem(id) !== undefined) : [])];
    const wear = knownWear(raw.wear);
    const reached = whole(raw.level, 1, 1, MAX_LEVEL);
    const { level, xp } = raw.xp === undefined ? oldProgress(cats, reached) : { level: reached, xp: readXp(raw, reached) };
    const found = [...new Set(Array.isArray(raw.found) ? raw.found.filter((id): id is string => typeof id === 'string' && findById(id) !== undefined) : [])];
    return {
      ...fresh,
      coins: whole(raw.coins, 0),
      cats,
      buddy: typeof raw.buddy === 'string' && cats.includes(raw.buddy) ? raw.buddy : (cats[0] ?? null),
      character: typeof raw.character === 'string' ? raw.character : null,
      owned,
      wear: Object.fromEntries(Object.entries(wear).filter(([, id]) => owned.includes(id))),
      found,
      outfits: tidyOutfits(raw.outfits, cats, found),
      luck: whole(raw.luck, 0),
      level,
      place: whole(raw.place, level, 1, level),
      xp,
      resting: flag(raw.resting, false),
      practise: Array.isArray(raw.practise) ? SKILLS.map((k) => k.id).filter((id) => (raw.practise as unknown[]).includes(id)) : [],
      taught: tidyTaught(raw.taught),
      learner: tidyLearner(raw.learner, raw.version === 3),
      sound: flag(raw.sound, true),
      music: flag(raw.music, true),
      readAloud: flag(raw.readAloud, false),
      others: flag(raw.others, true),
      plays: flag(raw.plays, true),
      finished: counts(raw.finished),
      best: counts(raw.best),
    };
  }
  const old = parseObject(shelf.getItem(OLD_KEY));
  if (!old) return fresh;
  const cats = knownCats(old.pets);
  const { level, xp } = oldProgress(cats, whole(old.level, 1, 1, MAX_LEVEL));
  return { ...fresh, coins: whole(old.coins, 0), cats, buddy: cats[cats.length - 1] ?? null, level, place: level, xp };
}

export class SaveBox {
  private data: Save;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly shelf: Shelf,
    private readonly clock: () => number = Date.now,
    rng: () => number = Math.random,
  ) {
    const data = readSave(shelf);
    this.data = data.luck ? data : { ...data, luck: 1 + Math.floor(rng() * 1e9) };
  }

  readonly get = (): Save => this.data;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  change(part: Partial<Save>): void {
    this.data = { ...this.data, ...part };
    try {
      this.shelf.setItem(KEY, JSON.stringify(this.data));
    } catch {
      console.warn('The game could not be saved on this device.');
    }
    for (const listener of this.listeners) listener();
  }

  answer(skill: string, correct: boolean, helped = false): void {
    const { learner, xp, level, place } = this.data;
    const { right, helped: less } = worth(place);
    this.change({ learner: recordAnswer(learner, skill, correct, this.clock(), helped), ...(correct && { xp: addXp(xp, helped ? less : right, level) }) });
  }

  mend(): void {
    const { xp, level, place } = this.data;
    this.change({ xp: addXp(xp, worth(place).mended, level) });
  }

  learned(from: Post, skill: string, right: boolean, clean: boolean): void {
    const { taught, practise } = this.data;
    this.change({ taught: { ...taught, [from]: { skill, right } }, practise: clean ? practise.filter((id) => id !== skill) : practise });
  }

  endChallenge(passed: boolean, practise: string[]): void {
    if (!passed) return this.change({ resting: true, practise });
    const level = Math.min(MAX_LEVEL, this.data.level + 1);
    this.change({ level, xp: 0, resting: false, practise: [] });
  }

  earn(coins: number): void {
    this.change({ coins: this.data.coins + coins });
  }

  buy(id: string): boolean {
    const item = wearItem(id);
    const { coins, owned, wear, level } = this.data;
    if (!item || owned.includes(id) || coins < item.price || level < item.level) return false;
    this.change({ coins: coins - item.price, owned: [...owned, id], wear: { ...wear, [item.slot]: id } });
    return true;
  }

  putOn(slot: Slot, id: string | null): void {
    const { [slot]: _, ...rest } = this.data.wear;
    if (id === null) this.change({ wear: rest });
    else if (this.data.owned.includes(id) && wearItem(id)?.slot === slot) this.change({ wear: { ...rest, [slot]: id } });
  }

  discover(id: string): boolean {
    const { found } = this.data;
    if (found.includes(id) || !findById(id)) return false;
    this.change({ found: [...found, id] });
    return true;
  }

  dressCat(cat: string, slot: FindSlot, id: string | null): void {
    const { cats, found, outfits } = this.data;
    if (!cats.includes(cat) || (id !== null && (!found.includes(id) || findById(id)?.slot !== slot))) return;
    const outfit = Object.fromEntries(FIND_SLOTS.flatMap((s) => {
      const item = s === slot ? id : outfits[cat]?.[s];
      return item ? [[s, item]] : [];
    }));
    const { [cat]: _, ...rest } = outfits;
    this.change({ outfits: Object.keys(outfit).length ? { ...rest, [cat]: outfit } : rest });
  }

  addCat(id: string): void {
    if (this.data.cats.includes(id)) return;
    this.change({ cats: [...this.data.cats, id], buddy: this.data.buddy ?? id });
  }

  visit(place: number): void {
    if (place >= 1 && place <= this.data.level) this.change({ place });
  }

  finish(game: GameName, coins: number, score: number, rng: () => number = Math.random): RewardResult {
    const { cats, level, place } = this.data;
    const here = levelProgress(cats, place);
    const reward = rollReward(cats, here.have < here.total ? place : level, rng);
    const { finished, best } = this.data;
    this.change({
      coins: this.data.coins + coins + reward.coins,
      resting: false,
      finished: { ...finished, [game]: finished[game] + 1 },
      best: { ...best, [game]: Math.max(best[game], score) },
    });
    if (reward.isNew) this.addCat(reward.cat.id);
    return reward;
  }
}
