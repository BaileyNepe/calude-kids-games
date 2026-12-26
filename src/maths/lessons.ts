import { ideaFor } from './ideas';
import { topicsOn, yearOf, type Learner } from './learner';
import { answerText, makeQuestion } from './questions';
import { PLAIN_STORY, type Story } from './story';
import { pick, type Rng } from './tools';
import type { Level, Question } from './types';

export interface Taught {
  skill: string;
  right: boolean;
}

export interface Lesson {
  skill: string;
  level: Level;
  idea: string;
  example: Question;
  turn: Question;
}

const TRIES = 400;
const outline = (text: string): string => text.replace(/\d[\d.,]*/g, '#');
const method = (q: Question): string => outline([q.kind, q.hint, ...q.steps].join('|'));
const family = (q: Question): string => `${q.kind}|${outline(q.hint)}|${ideaFor(q)}`;
const face = (q: Question): string => JSON.stringify([q.prompt, q.picture, q.kind === 'mistake' && q.lines, (q.kind === 'order' || q.kind === 'text') && answerText(q)]);
export const sameQuestion = (a: Question, b: Question): boolean => face(a) === face(b);

export function makeLesson(skill: string, level: Level, rng: Rng = Math.random, story: Story = PLAIN_STORY): Lesson {
  const example = makeQuestion(skill, level, rng, story);
  const others = Array.from({ length: TRIES }, () => makeQuestion(skill, level, rng, story)).filter((q) => !sameQuestion(q, example));
  const fresh = others.filter((q) => q.kind === 'mistake' || answerText(q) !== answerText(example));
  const alike = fresh.filter((q) => family(q) === family(example));
  const sameIdea = (q: Question): boolean => q.kind === example.kind && ideaFor(q) === ideaFor(example);
  const turn = alike.find((q) => method(q) === method(example)) ?? alike[0] ?? fresh.find(sameIdea) ?? others.find(sameIdea);
  if (!turn) throw new Error(`Only one question for ${skill} ${level}`);
  return { skill, level, idea: ideaFor(example), example, turn };
}

export function pickLesson(learner: Learner, teaches: readonly string[], practise: readonly string[], last: Taught | undefined, rng: Rng = Math.random): string | null {
  const on = topicsOn(learner, teaches);
  const next = last?.right && on.length > 1 ? on.filter((id) => id !== last.skill) : on;
  if (last && !last.right && next.includes(last.skill)) return last.skill;
  const stuck = next.filter((id) => {
    const record = learner.skills[id];
    return practise.includes(id) || (record !== undefined && (record.slips > 0 || (record.strength === 0 && record.correct < record.seen)));
  });
  if (stuck.length) return pick(rng, stuck);
  const fresh = next.filter((id) => !learner.skills[id]);
  if (fresh.length) {
    const top = Math.max(...fresh.map((id) => yearOf(learner, id)));
    return pick(rng, fresh.filter((id) => yearOf(learner, id) >= top - 1));
  }
  const strength = (id: string): number => learner.skills[id]!.strength;
  const least = Math.min(...next.map(strength));
  return next.length ? pick(rng, next.filter((id) => strength(id) === least)) : null;
}

const numbersIn = (text: string): string[] => (text.replace(/,(?=\d{3})/g, '').match(/-?\d[\d./]*/g) ?? []).map((n) => n.replace(/[./]$/, ''));

export function goBackTo(question: Question): string | null {
  const answer = answerText(question);
  const first = question.steps[0]!;
  const oneNumber = question.kind === 'number' || question.kind === 'line';
  const told = question.kind === 'mistake' || question.kind === 'order' || first.includes(answer) || (oneNumber && numbersIn(first).includes(numbersIn(answer)[0]!));
  return told || first === question.hint ? null : first;
}
