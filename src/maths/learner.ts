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
  stage: number;
  form: number;
  fixed: number | null;
  skills: Record<string, SkillRecord>;
  topics: Record<string, boolean>;
}

export const YOUNGEST = 5;
export const OLDEST = 14;
export const STAGES = Array.from({ length: OLDEST - YOUNGEST + 1 }, (_, i) => YOUNGEST + i);
export const keepInRange = (stage: number): number => Math.max(YOUNGEST, Math.min(OLDEST, Math.round(stage)));

const CLIMB = 10;
const DROP = -8;
const FAVOURED = 0.6;

export const newLearner = (stage: number): Learner => ({ stage: keepInRange(stage), form: 0, fixed: null, skills: {}, topics: {} });

export const workingAge = ({ stage, fixed }: Learner): number => fixed ?? stage;

export const LITTLE = 7;
export const isLittle = (learner: Learner): boolean => workingAge(learner) <= LITTLE;

export function startLevel(skill: string, age: number): Level {
  const reached = skillById(skill).ages.filter((a) => a <= age).length;
  return Math.max(1, reached) as Level;
}

export function recordFor(learner: Learner, skill: string): SkillRecord {
  return learner.skills[skill] ?? { level: startLevel(skill, learner.stage), run: 0, slips: 0, seen: 0, correct: 0, strength: 0, due: 0 };
}

export const pitch = (learner: Learner, skill: string): Level => (learner.fixed === null ? recordFor(learner, skill).level : startLevel(skill, learner.fixed));

export function reviewDelay(strength: number): number {
  const ladder = [2 * MINUTE, 10 * MINUTE, DAY, 3 * DAY, 7 * DAY, 21 * DAY];
  return ladder[Math.max(0, Math.min(ladder.length - 1, strength))]!;
}

const withTopics = (learner: Learner): Learner => (topicsOn(learner).length ? learner : { ...learner, topics: {} });

export function placeAt(learner: Learner, stage: number): Learner {
  const to = keepInRange(stage);
  const skills = Object.fromEntries(Object.entries(learner.skills).map(([id, r]) => [id, { ...r, level: startLevel(id, to), run: 0, slips: 0 }]));
  return withTopics({ ...learner, stage: to, form: 0, fixed: null, skills });
}

export const holdAt = (learner: Learner, stage: number | null): Learner => withTopics({ ...learner, fixed: stage === null ? null : keepInRange(stage) });

function moveStage(learner: Learner, difficulty: number, correct: boolean, helped: boolean): Learner {
  const { stage } = learner;
  if (correct ? helped || difficulty < stage - 1 : difficulty > stage) return learner;
  const form = learner.form + (correct ? 1 : -2);
  if (form >= CLIMB && stage < OLDEST) return withTopics({ ...learner, stage: stage + 1, form: 0 });
  if (form <= DROP && stage > YOUNGEST) return withTopics({ ...learner, stage: stage - 1, form: 0 });
  return { ...learner, form: Math.max(DROP, Math.min(CLIMB, form)) };
}

export function recordAnswer(learner: Learner, skill: string, correct: boolean, now: number, helped = false): Learner {
  const old = recordFor(learner, skill);
  const { ages } = skillById(skill);
  const next: SkillRecord = { ...old, seen: old.seen + 1 };
  const held = learner.fixed !== null;
  if (correct) {
    next.correct++;
    if (!helped) next.strength = Math.min(5, old.strength + (now >= old.due ? 1 : 0));
  } else next.strength = Math.max(0, old.strength - 2);
  if (!held && correct) {
    next.slips = 0;
    if (!helped) next.run++;
    const above = ages[old.level as number];
    if (next.run >= 3 && above !== undefined && above <= learner.stage + 1) {
      next.level = (old.level + 1) as Level;
      next.run = 0;
      next.strength = Math.min(next.strength, 1);
    }
  }
  if (!held && !correct) {
    next.run = 0;
    next.slips++;
    if (next.slips >= 2 && old.level > 1) {
      next.level = (old.level - 1) as Level;
      next.slips = 0;
    }
  }
  next.due = now + reviewDelay(next.strength);
  const after = { ...learner, skills: { ...learner.skills, [skill]: next } };
  return held ? after : moveStage(after, ages[old.level - 1]!, correct, helped);
}

export function isReady(learner: Learner, skill: string): boolean {
  const { ages, last } = skillById(skill);
  const age = workingAge(learner);
  return ages[0] <= age && age <= (last ?? OLDEST);
}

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
  favour: readonly string[] = [],
): string {
  const on = topicsOn(learner, allowed);
  const ready = allowed.filter((id) => isReady(learner, id));
  const pool = on.length ? on : ready.length ? ready : allowed;
  const all = pool.length > 1 ? pool.filter((id) => id !== avoid) : pool;
  const near = (id: string): boolean => skillById(id).ages[pitch(learner, id) - 1]! >= workingAge(learner) - 2;
  const own = all.filter((id) => favour.includes(id) && near(id));
  const fresh = own.length && rng() < FAVOURED ? own : all;
  const weighted = fresh.map((id) => {
    const r = learner.skills[id];
    const fit = near(id) ? 1 : 0.4;
    if (!r) return { id, weight: 2 * fit };
    if (r.due > now) return { id, weight: 0.25 * fit };
    return { id, weight: (2 + (5 - r.strength)) * fit };
  });
  let at = rng() * weighted.reduce((s, w) => s + w.weight, 0);
  for (const w of weighted) if ((at -= w.weight) <= 0) return w.id;
  return weighted[weighted.length - 1]!.id;
}
