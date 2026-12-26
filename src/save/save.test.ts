import { describe, expect, it } from 'vitest';
import { WEAR } from '../art/wear';
import { isOn, startLevel, topicsOn } from '../maths/learner';
import { SKILLS } from '../maths/skills';
import { CAT_CATALOG, catsForLevel, MAX_LEVEL } from './cats';
import { FIRST_CATS, KEY, OLD_KEY, readSave, SaveBox, type Shelf } from './save';
import { findById, FINDS } from './finds';
import { lighthouseState, OLD_CATS_TO_OPEN, oldXpToOpen, worth, xpToOpen } from './xp';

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
    expect(save.learner.stage).toBeLessThanOrEqual(10);
    expect(save.learner.skills.times?.level ?? 1).toBeLessThanOrEqual(6);
  });

  it('earns XP for right answers, less with help, and none for wrong ones', () => {
    const box = new SaveBox(shelfWith());
    box.answer('times', true);
    box.answer('times', true, true);
    box.answer('times', false);
    box.mend();
    expect(box.get().xp).toBe(worth(1).right + worth(1).helped + worth(1).mended);
  });

  it('opens the next island by passing the challenge, not by finding cats', () => {
    const box = new SaveBox(shelfWith());
    for (const { id } of catsForLevel(1)) box.addCat(id);
    expect(box.get().level).toBe(1);
    expect(lighthouseState(box.get())).toBe('collect');
    for (let i = 0; i < xpToOpen(1) / worth(1).right; i++) box.answer('times', true);
    expect(box.get().xp).toBe(xpToOpen(1));
    expect(lighthouseState(box.get())).toBe('ready');
    const { stage } = box.get().learner;
    box.endChallenge(true, []);
    expect(box.get()).toMatchObject({ level: 2, xp: 0, resting: false });
    expect(box.get().learner.stage).toBe(stage);
  });

  it('asks for one more game before another try at the challenge', () => {
    const box = new SaveBox(shelfWith());
    box.change({ xp: xpToOpen(1) });
    box.endChallenge(false, ['times']);
    expect(lighthouseState(box.get())).toBe('resting');
    expect(box.get()).toMatchObject({ level: 1, practise: ['times'] });
    box.finish('dash', 10, 3);
    expect(lighthouseState(box.get())).toBe('ready');
  });

  it('only travels to places that are open, and finds cats there', () => {
    const box = new SaveBox(shelfWith());
    box.visit(2);
    expect(box.get().place).toBe(1);
    box.endChallenge(true, []);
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
    box.endChallenge(true, []);
    expect(box.buy(late.id)).toBe(true);
  });

  it('keeps the island, cats and school year of a save from before XP, and turns cats into a head start', () => {
    const cats = [...catsForLevel(1).slice(0, OLD_CATS_TO_OPEN), ...catsForLevel(2).slice(0, OLD_CATS_TO_OPEN - 1)].map((c) => c.id);
    const save = readSave(shelfWith({ [KEY]: JSON.stringify({ coins: 9, cats, level: 2, place: 1, learner: { age: 11, skills: { times: { level: 2, seen: 4 } }, topics: { ratio: false }, rung: 2 } }) }));
    expect(save).toMatchObject({ level: 2, place: 1, coins: 9, learner: { stage: 7, fixed: null, topics: { ratio: false } } });
    expect(save.learner.skills.times).toMatchObject({ level: startLevel('times', 7), seen: 4 });
    expect(save.cats).toEqual(cats);
    expect(save.xp).toBe(Math.floor((xpToOpen(2) * 4) / 5));
  });

  it('comes back with the same XP, level hold and challenge state', () => {
    const shelf = shelfWith();
    const box = new SaveBox(shelf);
    box.change({ xp: 60, resting: true, practise: ['times', 'junk'], learner: { ...box.get().learner, stage: 6, form: -3, fixed: 8 } });
    expect(readSave(shelf)).toMatchObject({ xp: 60, resting: true, practise: ['times'], learner: { stage: 6, form: -3, fixed: 8 } });
  });

  it('has nothing left to open on the last island', () => {
    expect(xpToOpen(MAX_LEVEL)).toBe(0);
    expect(lighthouseState({ level: MAX_LEVEL, xp: 0, resting: false })).toBe('finished');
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

describe('a save from when the game went by age', () => {
  const byAge = (learner: object, version = 2): ReturnType<typeof readSave> => readSave(shelfWith({ [KEY]: JSON.stringify({ version, coins: 77, cats: ['tabby'], level: 3, place: 2, xp: 40, learner }) }));
  const olds = ['times', 'area', 'ratio'];

  it('keeps the island, coins, cats and XP', () => {
    expect(byAge({ stage: 9 })).toMatchObject({ version: 3, coins: 77, cats: ['tabby'], level: 3, place: 2, xp: 40 });
  });

  it.each([[5, 1], [9, 5], [14, 10], [900, 10], [0, 1]])('puts age %i in Year %i', (age, year) => {
    expect(byAge({ stage: age }).learner.stage).toBe(year);
    expect(byAge({ stage: 9, fixed: age }).learner.fixed).toBe(year);
  });

  it('keeps what a child has done, and starts each topic at the level for their year', () => {
    const { skills } = byAge({ stage: 12, skills: { times: { level: 3, run: 2, slips: 1, seen: 30, correct: 25, strength: 4, due: 99 } } }).learner;
    expect(skills.times).toEqual({ level: startLevel('times', 8), run: 0, slips: 0, seen: 30, correct: 25, strength: 4, due: 99 });
  });

  it('keeps topics that were switched off, and lets the new topics in', () => {
    const { learner } = byAge({ stage: 11, topics: Object.fromEntries(olds.map((id) => [id, false])) });
    for (const id of olds) expect(isOn(learner, id)).toBe(false);
    expect(isOn(learner, 'factors')).toBe(true);
  });

  it('keeps a child on the one topic a grown-up chose', () => {
    const before = SKILLS.map((s) => s.id).filter((id) => !['maori', 'big', 'factors', 'tens', 'swap', 'gst', 'sentences', 'inequalities', 'quadratics', 'units', 'duration', 'volume', 'circles', 'speed', 'pythagoras', 'turns', 'symmetry', 'similar', 'charts', 'spread', 'chance'].includes(id));
    expect(before).toHaveLength(32);
    expect(topicsOn(byAge({ stage: 11, topics: Object.fromEntries(before.map((id) => [id, id === 'times'])) }).learner)).toEqual(['times']);
  });

  it('is only changed over once', () => {
    const shelf = shelfWith({ [KEY]: JSON.stringify({ version: 2, learner: { stage: 11 } }) });
    new SaveBox(shelf).earn(1);
    expect(readSave(shelf).learner.stage).toBe(7);
    new SaveBox(shelf).earn(1);
    expect(readSave(shelf).learner.stage).toBe(7);
  });
});

describe('XP on each island', () => {
  const places = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => i + 1);

  it('grows with every island', () => {
    for (const place of places) {
      expect(worth(place + 1).right).toBeGreaterThan(worth(place).right);
      if (place + 1 < MAX_LEVEL) expect(xpToOpen(place + 1)).toBeGreaterThan(xpToOpen(place));
    }
  });

  it('takes 12 to 25 right answers on the newest island', () => {
    for (const place of places) {
      const answers = xpToOpen(place) / worth(place).right;
      expect(answers).toBeGreaterThanOrEqual(12);
      expect(answers).toBeLessThanOrEqual(25);
    }
  });

  it('makes playing the first island a slow way to open a late one', () => {
    expect(xpToOpen(5) / worth(1).right).toBeGreaterThan(70);
    expect(xpToOpen(10) / worth(1).right).toBeGreaterThan(400);
  });

  it('pays for the island you are on, not the newest one', () => {
    const box = new SaveBox(shelfWith());
    box.change({ level: 6, place: 1 });
    box.answer('times', true);
    expect(box.get().xp).toBe(worth(1).right);
    box.change({ place: 6, xp: 0 });
    box.answer('times', true);
    expect(box.get().xp).toBe(worth(6).right);
  });

  it('keeps the same share of the bar from a save made before the change', () => {
    const half = JSON.stringify({ version: 1, cats: [], level: 4, xp: oldXpToOpen(4) / 2 });
    const shelf = shelfWith({ [KEY]: half });
    expect(readSave(shelf).xp).toBe(xpToOpen(4) / 2);
    new SaveBox(shelf).earn(1);
    expect(readSave(shelf).xp).toBe(xpToOpen(4) / 2);
  });
});

describe('hidden decorations', () => {
  const collar = FINDS.find((f) => f.slot === 'neck')!;
  const hat = FINDS.find((f) => f.slot === 'head')!;
  const owner = (): SaveBox => {
    const box = new SaveBox(shelfWith());
    box.addCat('tabby');
    return box;
  };

  it('are kept once each', () => {
    const box = owner();
    expect(box.discover(hat.id)).toBe(true);
    expect(box.discover(hat.id)).toBe(false);
    expect(box.discover('nonsense')).toBe(false);
    expect(box.get().found).toEqual([hat.id]);
  });

  it('go on a cat you have, in the right place, once you have found them', () => {
    const box = owner();
    box.dressCat('tabby', 'head', hat.id);
    expect(box.get().outfits).toEqual({});
    box.discover(hat.id);
    box.discover(collar.id);
    box.dressCat('tabby', 'neck', hat.id);
    box.dressCat('grey', 'head', hat.id);
    expect(box.get().outfits).toEqual({});
    box.dressCat('tabby', 'head', hat.id);
    box.dressCat('tabby', 'neck', collar.id);
    expect(box.get().outfits).toEqual({ tabby: { head: hat.id, neck: collar.id } });
    box.dressCat('tabby', 'head', null);
    box.dressCat('tabby', 'neck', null);
    expect(box.get().outfits).toEqual({});
  });

  it('come back after a reload, without anything that was never found', () => {
    const shelf = shelfWith({ [KEY]: JSON.stringify({ version: 2, cats: ['tabby'], found: [hat.id, 'junk', hat.id], outfits: { tabby: { head: hat.id, neck: collar.id }, grey: { head: hat.id } }, luck: 5 }) });
    expect(readSave(shelf)).toMatchObject({ found: [hat.id], outfits: { tabby: { head: hat.id } }, luck: 5 });
    expect(readSave(shelf).outfits.grey).toBeUndefined();
  });

  it('hide in the same place each time for one player, and somewhere else for another', () => {
    const shelf = shelfWith();
    const box = new SaveBox(shelf, Date.now, () => 0.3);
    box.earn(1);
    expect(new SaveBox(shelf).get().luck).toBe(box.get().luck);
    expect(new SaveBox(shelfWith(), Date.now, () => 0.7).get().luck).not.toBe(box.get().luck);
  });

  it('have three on every island, each with its own name', () => {
    for (let place = 1; place <= MAX_LEVEL; place++) expect(FINDS.filter((f) => f.place === place), `island ${place}`).toHaveLength(3);
    expect(new Set(FINDS.map((f) => f.name)).size).toBe(FINDS.length);
    for (const { id } of FINDS) expect(findById(id)?.id).toBe(id);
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
    expect(save.finished).toMatchObject({ dive: 2, potion: 0, dash: 0, market: 0 });
  });
});

describe('lessons from islanders', () => {
  const kept = (save: object): ReturnType<typeof shelfWith> => shelfWith({ [KEY]: JSON.stringify(save) });

  it('are remembered after a reload', () => {
    const place = shelfWith();
    new SaveBox(place).learned('pond', 'times', true, true);
    expect(readSave(place).taught).toEqual({ pond: { skill: 'times', right: true } });
  });

  it('clear a topic from the practice list only when you get it first time', () => {
    const box = new SaveBox(kept({ practise: ['times', 'area'] }));
    box.learned('pond', 'times', true, false);
    expect(box.get().practise).toEqual(['times', 'area']);
    box.learned('pond', 'times', true, true);
    expect(box.get().practise).toEqual(['area']);
  });

  it('drop anything that does not belong', () => {
    const taught = { pond: { skill: 'percent', right: true }, jetty: { skill: 'sums', right: 'yes' }, moon: { skill: 'sums', right: true }, cottage: 4 };
    expect(readSave(kept({ taught })).taught).toEqual({ jetty: { skill: 'sums', right: false } });
    expect(readSave(kept({})).taught).toEqual({});
  });
});
