import { describe, expect, it } from 'vitest';
import { WEAR } from '../art/wear';
import { CAT_CATALOG, CATS_TO_OPEN, catsForLevel } from './cats';
import { FIRST_CATS, KEY, OLD_KEY, readSave, SaveBox, type Shelf } from './save';

function shelfWith(start: Record<string, string> = {}): Shelf & { items: Map<string, string> } {
  const items = new Map(Object.entries(start));
  return { items, getItem: (k) => items.get(k) ?? null, setItem: (k, v) => void items.set(k, v) };
}
const oldSave = JSON.stringify({ version: 3, coins: 420, pets: ['ginger', 'pickle?', 'grey', 'black', 'grey'], level: 2, character: 'girl' });

describe('the save', () => {
  it('starts fresh with nothing stored', () => {
    const save = readSave(shelfWith());
    expect(save.coins).toBe(0);
    expect(save.cats).toEqual([]);
    expect(save.character).toBeNull();
  });

  it('brings cats and coins across from the old game', () => {
    const save = readSave(shelfWith({ [OLD_KEY]: oldSave }));
    expect(save.coins).toBe(420);
    expect(save.cats).toEqual(['grey', 'black'].concat(CAT_CATALOG.some((c) => c.id === 'ginger') ? ['ginger'] : []).sort((a, b) => ['ginger', 'grey', 'black'].indexOf(a) - ['ginger', 'grey', 'black'].indexOf(b)));
    expect(save.level).toBe(2);
  });

  it('never writes to the old save', () => {
    const shelf = shelfWith({ [OLD_KEY]: oldSave });
    const box = new SaveBox(shelf);
    box.earn(50);
    box.finish('dive', 10, 5);
    expect(shelf.items.get(OLD_KEY)).toBe(oldSave);
    expect(readSave(shelf).coins).toBeGreaterThanOrEqual(480);
  });

  it('uses the new save once there is one', () => {
    const shelf = shelfWith({ [OLD_KEY]: oldSave });
    new SaveBox(shelf).change({ coins: 7 });
    expect(new SaveBox(shelf).get().coins).toBe(7);
  });

  it.each(['not json', '[]', '{"coins":"lots","cats":7,"learner":{"age":900,"skills":{"times":{"level":9}}}}'])('copes with a damaged save: %s', (text) => {
    const save = readSave(shelfWith({ [KEY]: text }));
    expect(save.coins).toBe(0);
    expect(save.cats).toEqual([]);
    expect(save.learner.age).toBeLessThanOrEqual(14);
    expect(save.learner.skills.times?.level ?? 1).toBeLessThanOrEqual(3);
  });

  it('opens the next level after enough cats, and makes the questions harder', () => {
    const box = new SaveBox(shelfWith());
    const cats = catsForLevel(1);
    for (const { id } of cats.slice(0, CATS_TO_OPEN - 1)) box.addCat(id);
    expect(box.get()).toMatchObject({ level: 1, learner: { rung: 1 } });
    box.addCat(cats[CATS_TO_OPEN - 1]!.id);
    expect(box.get()).toMatchObject({ level: 2, learner: { rung: 2 } });
  });

  it('only travels to places that are open, and finds cats there', () => {
    const box = new SaveBox(shelfWith());
    box.visit(2);
    expect(box.get().place).toBe(1);
    for (const { id } of catsForLevel(1).slice(0, CATS_TO_OPEN)) box.addCat(id);
    box.visit(2);
    expect(box.get().place).toBe(2);
    expect(box.finish('dash', 0, 1).cat.level).toBe(2);
    box.visit(1);
    expect(box.finish('dash', 0, 1).cat.level).toBe(1);
  });

  it('keeps clothes from later levels locked, however many coins there are', () => {
    const box = new SaveBox(shelfWith());
    box.earn(5000);
    const late = WEAR.find((w) => w.level === 2)!;
    expect(box.buy(late.id)).toBe(false);
    for (const { id } of catsForLevel(1).slice(0, CATS_TO_OPEN)) box.addCat(id);
    expect(box.buy(late.id)).toBe(true);
  });

  it('gives a new cat for finishing a game', () => {
    const box = new SaveBox(shelfWith());
    const reward = box.finish('potion', 30, 4);
    expect(reward.isNew).toBe(true);
    expect(box.get().cats).toEqual([reward.cat.id]);
    expect(box.get().coins).toBe(30);
    expect(box.get().finished.potion).toBe(1);
  });

  it('offers first cats that exist', () => {
    for (const id of FIRST_CATS) expect(CAT_CATALOG.some((c) => c.id === id)).toBe(true);
  });

  it('records answers against the clock', () => {
    const box = new SaveBox(shelfWith(), () => 1000);
    box.answer('times', true);
    expect(box.get().learner.skills.times).toMatchObject({ seen: 1, correct: 1 });
    expect(box.get().learner.skills.times!.due).toBeGreaterThan(1000);
  });
});

describe('buying clothes', () => {
  const rich = (coins: number): SaveBox => {
    const box = new SaveBox(shelfWith());
    box.change({ coins });
    return box;
  };

  it('takes the coins once and puts the clothes on', () => {
    const box = rich(250);
    expect(box.buy('top-sunny')).toBe(true);
    expect(box.buy('top-sunny')).toBe(false);
    expect(box.get()).toMatchObject({ coins: 150, owned: ['top-sunny'], wear: { top: 'top-sunny' } });
  });

  it('never spends coins that are not there', () => {
    const box = rich(99);
    expect(box.buy('top-sunny')).toBe(false);
    expect(box.buy('no-such-hat')).toBe(false);
    expect(box.get()).toMatchObject({ coins: 99, owned: [], wear: {} });
  });

  it('only wears what is owned', () => {
    const box = rich(500);
    box.putOn('top', 'top-sunny');
    expect(box.get().wear).toEqual({});
    box.buy('top-sunny');
    box.putOn('top', null);
    expect(box.get().wear).toEqual({});
    box.putOn('legs', 'top-sunny');
    expect(box.get().wear).toEqual({});
  });

  it('comes back after closing the game, without clothes that were never bought', () => {
    const text = JSON.stringify({ coins: 5, owned: ['shoes-red', 'shoes-red', 'junk'], wear: { shoes: 'shoes-red', top: 'top-rainbow' }, finished: { dive: 2 } });
    const save = readSave(shelfWith({ [KEY]: text }));
    expect(save.owned).toEqual(['shoes-red']);
    expect(save.wear).toEqual({ shoes: 'shoes-red' });
    expect(save.finished).toEqual({ dive: 2, potion: 0, dash: 0 });
  });
});
