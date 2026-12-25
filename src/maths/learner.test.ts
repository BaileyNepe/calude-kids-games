import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { isFocused, isOn, newLearner, nextSkill, onlyTopic, pitch, recordAnswer, recordFor, setTopics, startLevel, topicsOn } from './learner';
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
});

describe('choosing topics', () => {
  it('follows age until a topic is switched', () => {
    const learner = newLearner(9);
    expect(isOn(learner, 'times')).toBe(true);
    expect(isOn(learner, 'equations')).toBe(false);
    expect(isOn({ ...learner, age: 12 }, 'equations')).toBe(true);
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

describe('playing at a higher level', () => {
  const at = (rung: number) => ({ ...newLearner(9), rung });

  it('asks harder questions more often, never easier ones', () => {
    const hard = (rung: number): number => {
      const rng = makeRng(5);
      const learner = at(rung);
      const { level } = recordFor(learner, 'times');
      const got = Array.from({ length: 400 }, () => pitch(learner, 'times', rng));
      expect(got.every((l) => l >= level && l <= 3)).toBe(true);
      return got.filter((l) => l > level).length;
    };
    expect(hard(1)).toBe(0);
    expect(hard(3)).toBeGreaterThan(20);
  });

  it('brings in older topics, but leaves switched off topics off', () => {
    expect(topicsOn(at(10)).length).toBeGreaterThan(topicsOn(at(1)).length);
    expect(isOn(setTopics(at(1), ['times'], false), 'times')).toBe(false);
    expect(isOn({ ...setTopics(at(1), ['times'], false), rung: 15 }, 'times')).toBe(false);
  });
});
