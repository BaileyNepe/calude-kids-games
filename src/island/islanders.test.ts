import { describe, expect, it } from 'vitest';
import { LOOKS } from '../art/looks';
import { makeRng } from '../engine/math';
import { goBackTo, pickLesson } from '../maths/lessons';
import { newLearner, recordAnswer, setTopics, topicsOn, YEARS } from '../maths/learner';
import { answerText, makeQuestion } from '../maths/questions';
import { levelsOf, SKILLS } from '../maths/skills';
import { ISLANDS } from '../save/islands';
import { greeting, ISLANDERS, residents, spokenTopic, teachersOf, tipsFor } from './islanders';

const topics = SKILLS.map((s) => s.id);
const taught = ISLANDERS.flatMap((i) => i.teaches);

describe('the islanders', () => {
  it('teach every topic exactly once between them', () => {
    expect([...taught].sort()).toEqual([...topics].sort());
  });

  it.each(YEARS)('all have something to teach in Year %i', (year) => {
    for (const { teaches } of ISLANDERS) {
      const skill = pickLesson(newLearner(year), teaches, [], undefined, () => 0.5);
      expect(teaches).toContain(skill);
    }
  });

  it('have something to say on every island', () => {
    for (const { games } of ISLANDS) for (const { id } of ISLANDERS) expect(tipsFor(id, games).length, `${id} with ${games.join()}`).toBeGreaterThan(0);
  });

  it.each([null, ...LOOKS.map((l) => l.id)])('are four different people who are not you when you are %s', (you) => {
    const names = residents(you).map(({ look }) => look.name);
    expect(new Set(names).size).toBe(4);
    expect(names).not.toContain(LOOKS.find((l) => l.id === (you ?? LOOKS[0]!.id))!.name);
  });

  it('say who can help with the topics you missed', () => {
    expect(teachersOf(['times', 'negatives', 'area'], 'girl')).toEqual([
      { name: residents('girl')[0]!.look.name, where: 'by the jetty', skills: ['negatives'] },
      { name: residents('girl')[3]!.look.name, where: 'by the pond', skills: ['times', 'area'] },
    ]);
    expect(teachersOf([], 'girl')).toEqual([]);
  });

  it('introduce themselves, remember the last lesson, then say something new', () => {
    const [one] = ISLANDERS;
    expect(greeting(one!, 'Tui', undefined, 0)).toContain('I’m Tui');
    expect(greeting(one!, 'Tui', { skill: 'sums', right: true }, 0)).toContain(spokenTopic('sums'));
    expect(greeting(one!, 'Tui', { skill: 'sums', right: false }, 0)).toContain('another go');
    expect(new Set([1, 2, 3].map((n) => greeting(one!, 'Tui', undefined, n))).size).toBe(3);
  });
});

describe('choosing a lesson', () => {
  const pond = ISLANDERS.find((i) => i.id === 'pond')!.teaches;
  const rolls = [0, 0.2, 0.4, 0.6, 0.8, 0.99];
  const picks = (...given: [Parameters<typeof pickLesson>[0], readonly string[], Parameters<typeof pickLesson>[3]]): Set<string | null> => new Set(rolls.map((r) => pickLesson(given[0], pond, given[1], given[2], () => r)));

  it('starts with what the lighthouse showed you need', () => {
    expect(picks(newLearner(6), ['area'], undefined)).toEqual(new Set(['area']));
  });

  it('starts with what you have been getting wrong', () => {
    expect(picks(recordAnswer(newLearner(6), 'divide', false, 0), [], undefined)).toEqual(new Set(['divide']));
  });

  it('comes back to a lesson that went wrong, and moves on from one that went right', () => {
    expect(picks(newLearner(6), [], { skill: 'times', right: false })).toEqual(new Set(['times']));
    expect(picks(newLearner(6), [], { skill: 'times', right: true })).not.toContain('times');
  });

  it('only teaches topics that are switched on, and says when there are none', () => {
    const only = setTopics(setTopics(newLearner(6), topics, false), ['sums'], true);
    expect(pickLesson({ ...only, topics: { ...Object.fromEntries(topics.map((id) => [id, id === 'area'])) } }, pond, ['times'], undefined)).toBe('area');
    expect(pickLesson({ ...only, topics: Object.fromEntries(topics.map((id) => [id, id === 'sums'])) }, pond, [], undefined)).toBeNull();
  });

  it('keeps going when only one topic is left', () => {
    const learner = { ...newLearner(6), topics: Object.fromEntries(topics.map((id) => [id, id === 'area'])) };
    expect(topicsOn(learner, pond)).toEqual(['area']);
    expect(pickLesson(learner, pond, [], { skill: 'area', right: true })).toBe('area');
  });
});

describe('going back over a step', () => {
  it('never gives the answer away', () => {
    const rng = makeRng(17);
    for (const skill of SKILLS) for (const level of levelsOf(skill)) for (let i = 0; i < 40; i++) {
      const question = makeQuestion(skill.id, level, rng);
      const step = goBackTo(question);
      if (step === null || question.kind !== 'number') continue;
      const [value] = answerText(question).replace(/,(?=\d{3})/g, '').match(/-?\d[\d./]*/) ?? [];
      expect((step.replace(/,(?=\d{3})/g, '').match(/-?\d[\d./]*/g) ?? []).map((n) => n.replace(/\.$/, '')), `${question.prompt} | ${step}`).not.toContain(value);
    }
  });
});
