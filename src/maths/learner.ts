import { SKILLS, skillById } from './skills';
import type { Level } from './types';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

export interface SkillRecord {
  level: Level;
  run: number;
  slips: number;
  seen: number;
  correct: number;
  strength: number;
  due: number;
}

export interface Learner {
  age: number;
  skills: Record<string, SkillRecord>;
  topics: Record<string, boolean>;
  rung: number;
}

export const newLearner = (age: number): Learner => ({ age, skills: {}, topics: {}, rung: 1 });

export const mathsAge = ({ age, rung }: Learner): number => Math.min(14, age + Math.floor((rung - 1) / 3));

export function startLevel(skill: string, age: number): Level {
  const { ages } = skillById(skill);
  const top = ages.filter((a) => a < age).length;
  return Math.max(1, Math.min(3, top)) as Level;
}

export function recordFor(learner: Learner, skill: string): SkillRecord {
  return learner.skills[skill] ?? { level: startLevel(skill, mathsAge(learner)), run: 0, slips: 0, seen: 0, correct: 0, strength: 0, due: 0 };
}

export const stretch = (rung: number): number => Math.min(0.6, (rung - 1) * 0.06);

export function pitch(learner: Learner, skill: string, rng: () => number = Math.random): Level {
  const { level } = recordFor(learner, skill);
  return Math.min(3, level + (rng() < stretch(learner.rung) ? 1 : 0)) as Level;
}

export function reviewDelay(strength: number): number {
  const ladder = [2 * MINUTE, 10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 21 * DAY];
  return ladder[Math.max(0, Math.min(ladder.length - 1, strength))]!;
}

export function recordAnswer(learner: Learner, skill: string, correct: boolean, now: number, helped = false): Learner {
  const old = recordFor(learner, skill);
  const next: SkillRecord = { ...old, seen: old.seen + 1 };
  if (correct) {
    next.correct++;
    next.slips = 0;
    if (!helped) {
      next.run++;
      next.strength = Math.min(5, old.strength + (now >= old.due ? 1 : 0));
    }
    if (next.run >= 3 && old.level < 3) {
      next.level = (old.level + 1) as Level;
      next.run = 0;
      next.strength = Math.min(next.strength, 1);
    }
  } else {
    next.run = 0;
    next.slips++;
    next.strength = Math.max(0, old.strength - 2);
    if (next.slips >= 2 && old.level > 1) {
      next.level = (old.level - 1) as Level;
      next.slips = 0;
    }
  }
  next.due = now + reviewDelay(next.strength);
  return { ...learner, skills: { ...learner.skills, [skill]: next } };
}

export const isReady = (learner: Learner, skill: string): boolean =>
  skillById(skill).ages[0] <= mathsAge(learner) || learner.skills[skill] !== undefined;

export const isOn = (learner: Learner, skill: string): boolean => learner.topics[skill] ?? isReady(learner, skill);

export const topicsOn = (learner: Learner, among: readonly string[] = SKILLS.map((s) => s.id)): string[] => among.filter((id) => isOn(learner, id));

export const isFocused = (learner: Learner): boolean => SKILLS.some((s) => isOn(learner, s.id) !== isReady(learner, s.id));

export function setTopics(learner: Learner, ids: readonly string[], on: boolean): Learner {
  const topics = { ...learner.topics, ...Object.fromEntries(ids.map((id) => [id, on])) };
  const next = { ...learner, topics };
  return topicsOn(next).length ? next : learner;
}

export const onlyTopic = (learner: Learner, id: string): Learner => ({ ...learner, topics: Object.fromEntries(SKILLS.map((s) => [s.id, s.id === id])) });

export function nextSkill(
  learner: Learner,
  now: number,
  rng: () => number = Math.random,
  allowed: readonly string[] = SKILLS.map((s) => s.id),
  avoid?: string,
): string {
  const ready = topicsOn(learner, allowed);
  const pool = ready.length ? ready : allowed;
  const fresh = pool.length > 1 ? pool.filter((id) => id !== avoid) : pool;
  const weighted = fresh.map((id) => {
    const r = learner.skills[id];
    if (!r) return { id, weight: 2 };
    if (r.due > now) return { id, weight: 0.25 };
    return { id, weight: 2 + (5 - r.strength) };
  });
  let at = rng() * weighted.reduce((s, w) => s + w.weight, 0);
  for (const w of weighted) if ((at -= w.weight) <= 0) return w.id;
  return weighted[weighted.length - 1]!.id;
}
