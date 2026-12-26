import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { ISLANDS } from '../save/islands';
import { holdAt, isFocused, isLittle, isOn, newLearner, nextSkill, onlyTopic, pitch, placeAt, recordAnswer, recordFor, setTopics, startLevel, topicsOn, YEARS, yearOf, type Learner } from './learner';
import { levelOf, SKILLS, skillById } from './skills';

const NOW = 1_800_000_000_000;

describe('learner', () => {
  it('starts older children higher but never above what they have met', () => {
    expect(startLevel('add-sub', 3)).toBe(1);
    expect(startLevel('add-sub', 10)).toBe(4);
    expect(startLevel('equations', 8)).toBe(3);
    for (const { id, levels } of SKILLS) for (const year of YEARS) expect(levelOf(id, startLevel(id, year)).year).toBeLessThanOrEqual(Math.max(year, levels[0]!.year));
  });

  it('only offers a Year 5 child topics that have started by Year 5', () => {
    const rng = makeRng(3);
    const learner = newLearner(5);
    for (let i = 0; i < 500; i++) expect(skillById(nextSkill(learner, NOW, rng)).levels[0]!.year).toBeLessThanOrEqual(5);
  });

  it('moves up after three in a row and eases off after two slips', () => {
    let l = newLearner(6);
    const from = recordFor(l, 'percent').level;
    for (let i = 0; i < 3; i++) l = recordAnswer(l, 'percent', true, NOW + i);
    expect(recordFor(l, 'percent').level).toBe(from + 1);
    l = recordAnswer(l, 'percent', false, NOW + 4);
    expect(recordFor(l, 'percent').level).toBe(from + 1);
    l = recordAnswer(l, 'percent', false, NOW + 5);
    expect(recordFor(l, 'percent').level).toBe(from);
  });

  it('never moves a topic more than a year ahead of the child', () => {
    let l = newLearner(5);
    for (let i = 0; i < 9; i++) l = recordAnswer(l, 'tens', true, NOW + i);
    expect(l.stage).toBe(5);
    expect(yearOf(l, 'tens')).toBe(6);
  });

  it('does not count an answer given with help towards moving up', () => {
    let l = newLearner(5);
    for (let i = 0; i < 5; i++) l = recordAnswer(l, 'percent', true, NOW + i, true);
    expect(recordFor(l, 'percent').level).toBe(1);
  });

  it('brings a missed skill back sooner than a known one', () => {
    const allowed = ['times', 'divide'];
    let l = newLearner(8);
    const day = 86_400_000;
    for (let i = 0; i < 6; i++) l = recordAnswer(l, 'times', true, NOW + i * 30 * day);
    const later = NOW + 151 * day;
    l = recordAnswer(l, 'divide', false, later);
    expect(recordFor(l, 'divide').due).toBeLessThan(recordFor(l, 'times').due);
    const rng = makeRng(5);
    const soon = later + 5 * 60_000;
    const picks = Array.from({ length: 400 }, () => nextSkill(l, soon, rng, allowed));
    expect(picks.filter((p) => p === 'divide').length).toBeGreaterThan(300);
  });

  it('does not repeat the skill it was told to avoid', () => {
    const rng = makeRng(8);
    const ids = SKILLS.map((s) => s.id);
    for (let i = 0; i < 300; i++) expect(nextSkill(newLearner(10), NOW, rng, ids, 'ratio')).not.toBe('ratio');
  });

  it.each(YEARS)('gives an island its own topics about two times in three in Year %i, all at the right level', (year) => {
    const learner = newLearner(year);
    for (const { topics } of ISLANDS) {
      const rng = makeRng(year);
      const picks: string[] = [];
      for (let i = 0; i < 600; i++) picks.push(nextSkill(learner, NOW, rng, undefined, picks.at(-1), topics));
      const own = picks.filter((id) => topics.includes(id));
      expect(own.length / picks.length).toBeGreaterThan(0.55);
      const fits = picks.filter((id) => yearOf(learner, id) >= year - 2);
      expect(fits.length / picks.length).toBeGreaterThan(0.9);
    }
  });
});

describe('choosing topics', () => {
  it('follows the school year until a topic is switched', () => {
    const learner = newLearner(5);
    expect(isOn(learner, 'times')).toBe(true);
    expect(isOn(learner, 'equations')).toBe(false);
    expect(isOn(newLearner(7), 'equations')).toBe(true);
    expect(isFocused(learner)).toBe(false);
  });

  it('only asks about the topics that are on', () => {
    const learner = onlyTopic(newLearner(5), 'equations');
    expect(topicsOn(learner)).toEqual(['equations']);
    for (let i = 0; i < 50; i++) expect(nextSkill(learner, 0)).toBe('equations');
    const two = setTopics(learner, ['angles'], true);
    for (let i = 0; i < 50; i++) expect(['equations', 'angles']).toContain(nextSkill(two, 0));
  });

  it('never lets the last topic go', () => {
    const learner = onlyTopic(newLearner(5), 'times');
    expect(topicsOn(setTopics(learner, ['times'], false))).toEqual(['times']);
  });
});

describe('questions that fit the child', () => {
  const answerMany = (start: Learner, correct: boolean, times: number): Learner => {
    const rng = makeRng(4);
    let learner = start;
    for (let i = 0; i < times; i++) learner = recordAnswer(learner, nextSkill(learner, NOW + i, rng), correct, NOW + i);
    return learner;
  };

  it.each(YEARS)('has at least eight topics ready in Year %i, none of them too hard', (stage) => {
    const learner = newLearner(stage);
    const on = topicsOn(learner);
    expect(on.length).toBeGreaterThanOrEqual(8);
    for (const id of on) expect(yearOf(learner, id)).toBeLessThanOrEqual(stage);
  });

  it('retires counting once a child has outgrown it', () => {
    expect(isOn(newLearner(1), 'count')).toBe(true);
    expect(isOn(newLearner(8), 'count')).toBe(false);
    expect(isLittle(newLearner(3))).toBe(true);
    expect(isLittle(newLearner(4))).toBe(false);
  });

  it('climbs with right answers and eases off with wrong ones', () => {
    expect(answerMany(newLearner(5), true, 40).stage).toBeGreaterThan(5);
    expect(answerMany(newLearner(5), false, 12).stage).toBeLessThan(5);
    expect(answerMany(newLearner(10), true, 200).stage).toBe(10);
    expect(answerMany(newLearner(1), false, 200).stage).toBe(1);
  });

  it('does not climb on questions that are far too easy', () => {
    let learner = newLearner(9);
    for (let i = 0; i < 60; i++) learner = recordAnswer(learner, 'add-sub', true, NOW + i);
    expect(learner.stage).toBe(9);
  });

  it('holds still when a grown-up picks the level', () => {
    const held = holdAt(newLearner(7), 3);
    const after = answerMany(held, true, 60);
    expect(after).toMatchObject({ stage: 7, fixed: 3, form: 0 });
    for (const id of topicsOn(after)) expect(yearOf(after, id)).toBeLessThanOrEqual(3);
    expect(holdAt(after, null).fixed).toBeNull();
  });

  it('takes turns with the levels of a held year', () => {
    let learner = holdAt(newLearner(5), 4);
    const seen = new Set<number>();
    for (let i = 0; i < 4; i++) {
      seen.add(pitch(learner, 'times'));
      learner = recordAnswer(learner, 'times', true, NOW + i);
    }
    expect([...seen].sort()).toEqual([1, 2]);
  });

  it('starts every topic again at the level that was found, and keeps the history', () => {
    const before = answerMany(newLearner(9), true, 60);
    const after = placeAt(before, 5);
    expect(after).toMatchObject({ stage: 5, form: 0, fixed: null });
    for (const [id, record] of Object.entries(after.skills)) {
      expect(record.level).toBe(startLevel(id, 5));
      expect(record.seen).toBe(before.skills[id]!.seen);
    }
  });

  it('never runs out of topics when the ones left on are outgrown', () => {
    const olds = topicsOn(newLearner(4)).filter((id) => id !== 'two-digit');
    const learner = setTopics(newLearner(4), olds, false);
    expect(topicsOn(learner)).toEqual(['two-digit']);
    expect(topicsOn(placeAt(learner, 9)).length).toBeGreaterThan(4);
  });
});
