import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { ISLANDS } from '../save/islands';
import { holdAt, isFocused, isLittle, isOn, newLearner, nextSkill, onlyTopic, pitch, placeAt, recordAnswer, recordFor, setTopics, STAGES, startLevel, topicsOn, type Learner } from './learner';
import { SKILLS, skillById } from './skills';

const NOW = 1_800_000_000_000;

describe('learner', () => {
  it('starts older children higher but never above what they have met', () => {
    expect(startLevel('add-sub', 9)).toBe(1);
    expect(startLevel('add-sub', 14)).toBe(3);
    expect(startLevel('equations', 13)).toBe(2);
  });

  it('only offers a 9 year old skills for their age', () => {
    const rng = makeRng(3);
    const learner = newLearner(9);
    for (let i = 0; i < 500; i++) expect(skillById(nextSkill(learner, NOW, rng)).ages[0]).toBeLessThanOrEqual(9);
  });

  it('moves up after three in a row and eases off after two slips', () => {
    let l = newLearner(10);
    for (let i = 0; i < 3; i++) l = recordAnswer(l, 'percent', true, NOW + i);
    expect(recordFor(l, 'percent').level).toBe(2);
    l = recordAnswer(l, 'percent', false, NOW + 4);
    expect(recordFor(l, 'percent').level).toBe(2);
    l = recordAnswer(l, 'percent', false, NOW + 5);
    expect(recordFor(l, 'percent').level).toBe(1);
  });

  it('does not count an answer given with help towards moving up', () => {
    let l = newLearner(10);
    for (let i = 0; i < 5; i++) l = recordAnswer(l, 'percent', true, NOW + i, true);
    expect(recordFor(l, 'percent').level).toBe(1);
  });

  it('brings a missed skill back sooner than a known one', () => {
    const allowed = ['times', 'divide'];
    let l = newLearner(12);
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
    for (let i = 0; i < 300; i++) expect(nextSkill(newLearner(14), NOW, rng, ids, 'ratio')).not.toBe('ratio');
  });

  it.each(STAGES)('gives an island its own topics about two times in three at age %i, all at the right level', (age) => {
    const learner = newLearner(age);
    for (const { topics } of ISLANDS) {
      const rng = makeRng(age);
      const picks: string[] = [];
      for (let i = 0; i < 600; i++) picks.push(nextSkill(learner, NOW, rng, undefined, picks.at(-1), topics));
      const own = picks.filter((id) => topics.includes(id));
      expect(own.length / picks.length).toBeGreaterThan(0.55);
      const fits = picks.filter((id) => skillById(id).ages[startLevel(id, age) - 1]! >= age - 2);
      expect(fits.length / picks.length).toBeGreaterThan(0.9);
    }
  });
});

describe('choosing topics', () => {
  it('follows age until a topic is switched', () => {
    const learner = newLearner(9);
    expect(isOn(learner, 'times')).toBe(true);
    expect(isOn(learner, 'equations')).toBe(false);
    expect(isOn(newLearner(12), 'equations')).toBe(true);
    expect(isFocused(learner)).toBe(false);
  });

  it('only asks about the topics that are on', () => {
    const learner = onlyTopic(newLearner(9), 'equations');
    expect(topicsOn(learner)).toEqual(['equations']);
    for (let i = 0; i < 50; i++) expect(nextSkill(learner, 0)).toBe('equations');
    const two = setTopics(learner, ['angles'], true);
    for (let i = 0; i < 50; i++) expect(['equations', 'angles']).toContain(nextSkill(two, 0));
  });

  it('never lets the last topic go', () => {
    const learner = onlyTopic(newLearner(9), 'times');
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

  it.each(STAGES)('has at least four topics ready at age %i, none of them too old', (stage) => {
    const learner = newLearner(stage);
    const on = topicsOn(learner);
    expect(on.length).toBeGreaterThanOrEqual(4);
    for (const id of on) expect(skillById(id).ages[pitch(learner, id) - 1]).toBeLessThanOrEqual(stage);
  });

  it('retires counting once a child has outgrown it', () => {
    expect(isOn(newLearner(5), 'count')).toBe(true);
    expect(isOn(newLearner(12), 'count')).toBe(false);
    expect(isLittle(newLearner(7))).toBe(true);
    expect(isLittle(newLearner(8))).toBe(false);
  });

  it('climbs with right answers and eases off with wrong ones', () => {
    expect(answerMany(newLearner(9), true, 40).stage).toBeGreaterThan(9);
    expect(answerMany(newLearner(9), false, 12).stage).toBeLessThan(9);
    expect(answerMany(newLearner(14), true, 200).stage).toBe(14);
    expect(answerMany(newLearner(5), false, 200).stage).toBe(5);
  });

  it('does not climb on questions that are far too easy', () => {
    let learner = newLearner(13);
    for (let i = 0; i < 60; i++) learner = recordAnswer(learner, 'add-sub', true, NOW + i);
    expect(learner.stage).toBe(13);
  });

  it('holds still when a grown-up picks the level', () => {
    const held = holdAt(newLearner(11), 7);
    const after = answerMany(held, true, 60);
    expect(after).toMatchObject({ stage: 11, fixed: 7, form: 0 });
    for (const id of topicsOn(after)) expect(skillById(id).ages[pitch(after, id) - 1]).toBeLessThanOrEqual(7);
    expect(holdAt(after, null).fixed).toBeNull();
  });

  it('starts every topic again at the level that was found, and keeps the history', () => {
    const before = answerMany(newLearner(13), true, 60);
    const after = placeAt(before, 9);
    expect(after).toMatchObject({ stage: 9, form: 0, fixed: null });
    for (const [id, record] of Object.entries(after.skills)) {
      expect(record.level).toBe(startLevel(id, 9));
      expect(record.seen).toBe(before.skills[id]!.seen);
    }
  });

  it('never runs out of topics when the ones left on are outgrown', () => {
    const olds = topicsOn(newLearner(9)).filter((id) => id !== 'two-digit');
    const learner = setTopics(newLearner(9), olds, false);
    expect(topicsOn(learner)).toEqual(['two-digit']);
    expect(topicsOn(placeAt(learner, 13)).length).toBeGreaterThan(4);
  });
});
