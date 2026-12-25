import { newLearner, recordAnswer, topicsOn, type Learner } from '../maths/learner';
import { SKILLS } from '../maths/skills';
import { knownWear, wearItem, type Slot, type Wear } from '../art/wear';
import { catsToGo, getCat, levelProgress, MAX_LEVEL, rollReward, type RewardResult } from './cats';

export const GAMES = ['dive', 'potion', 'dash'] as const;
export type GameName = (typeof GAMES)[number];

export interface Save {
  version: 1;
  coins: number;
  cats: string[];
  buddy: string | null;
  character: string | null;
  owned: string[];
  wear: Wear;
  level: number;
  place: number;
  learner: Learner;
  sound: boolean;
  music: boolean;
  readAloud: boolean;
  others: boolean;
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

export const freshSave = (): Save => ({
  version: 1,
  coins: 0,
  cats: [],
  buddy: null,
  character: null,
  owned: [],
  wear: {},
  level: 1,
  place: 1,
  learner: newLearner(10),
  sound: true,
  music: true,
  readAloud: false,
  others: true,
  finished: counts(),
  best: counts(),
});

const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const knownCats = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((id): id is string => typeof id === 'string' && getCat(id) !== undefined))] : []);

function parseObject(text: string | null): Loose | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

function levelFor(cats: readonly string[], reached: number): number {
  let level = reached;
  while (level < MAX_LEVEL && catsToGo(cats, level) === 0) level++;
  return level;
}

function tidyLearner(raw: unknown): Learner {
  const learner = newLearner(10);
  if (!isObject(raw)) return learner;
  learner.age = whole(raw.age, 10, 9, 14);
  if (isObject(raw.topics)) {
    for (const { id } of SKILLS) if (typeof raw.topics[id] === 'boolean') learner.topics[id] = raw.topics[id];
    if (!topicsOn(learner).length) learner.topics = {};
  }
  if (!isObject(raw.skills)) return learner;
  for (const { id } of SKILLS) {
    const r = raw.skills[id];
    if (!isObject(r)) continue;
    learner.skills[id] = {
      level: whole(r.level, 1, 1, 3) as 1 | 2 | 3,
      run: whole(r.run, 0),
      slips: whole(r.slips, 0),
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
    const level = levelFor(cats, whole(raw.level, 1, 1, MAX_LEVEL));
    return {
      ...fresh,
      coins: whole(raw.coins, 0),
      cats,
      buddy: typeof raw.buddy === 'string' && cats.includes(raw.buddy) ? raw.buddy : (cats[0] ?? null),
      character: typeof raw.character === 'string' ? raw.character : null,
      owned,
      wear: Object.fromEntries(Object.entries(wear).filter(([, id]) => owned.includes(id))),
      level,
      place: whole(raw.place, level, 1, level),
      learner: { ...tidyLearner(raw.learner), rung: level },
      sound: flag(raw.sound, true),
      music: flag(raw.music, true),
      readAloud: flag(raw.readAloud, false),
      others: flag(raw.others, true),
      finished: counts(raw.finished),
      best: counts(raw.best),
    };
  }
  const old = parseObject(shelf.getItem(OLD_KEY));
  if (!old) return fresh;
  const cats = knownCats(old.pets);
  const level = levelFor(cats, whole(old.level, 1, 1, MAX_LEVEL));
  return { ...fresh, coins: whole(old.coins, 0), cats, buddy: cats[cats.length - 1] ?? null, level, place: level, learner: { ...fresh.learner, rung: level } };
}

export class SaveBox {
  private data: Save;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly shelf: Shelf,
    private readonly clock: () => number = Date.now,
  ) {
    this.data = readSave(shelf);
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
    this.change({ learner: recordAnswer(this.data.learner, skill, correct, this.clock(), helped) });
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

  addCat(id: string): void {
    if (this.data.cats.includes(id)) return;
    const cats = [...this.data.cats, id];
    const level = levelFor(cats, this.data.level);
    this.change({ cats, buddy: this.data.buddy ?? id, level, learner: { ...this.data.learner, rung: level } });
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
      finished: { ...finished, [game]: finished[game] + 1 },
      best: { ...best, [game]: Math.max(best[game], score) },
    });
    if (reward.isNew) this.addCat(reward.cat.id);
    return reward;
  }
}
