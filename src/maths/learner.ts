import { levelOf, SKILLS, skillById } from './skills';
import type { Level, Year } from './types';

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

export const FIRST_YEAR = 1;
export const LAST_YEAR = 10;
export const YEARS = Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => (FIRST_YEAR + i) as Year);
export const keepInRange = (year: number): number => Math.max(FIRST_YEAR, Math.min(LAST_YEAR, Math.round(year)));
export const ageIn = (year: number): number => year + 4;
export const yearAt = (age: number): number => age - 4;

const CLIMB = 10;
const DROP = -8;
const FAVOURED = 0.6;

export const newLearner = (stage: number): Learner => ({ stage: keepInRange(stage), form: 0, fixed: null, skills: {}, topics: {} });

export const workingYear = ({ stage, fixed }: Learner): number => fixed ?? stage;

export const LITTLE = 3;
export const isLittle = (learner: Learner): boolean => workingYear(learner) <= LITTLE;

const GRACE = 1;

const levelsFor = (skill: string, year: number): Level[] => {
  const { levels } = skillById(skill);
  const best = Math.max(levels[0]!.year, ...levels.map((l) => l.year).filter((y) => y <= year));
  return levels.flatMap((l, i) => (l.year === best ? [i + 1] : []));
};

export const startLevel = (skill: string, year: number): Level => levelsFor(skill, year)[0]!;

export function recordFor(learner: Learner, skill: string): SkillRecord {
  return learner.skills[skill] ?? { level: startLevel(skill, learner.stage), run: 0, slips: 0, seen: 0, correct: 0, strength: 0, due: 0 };
}

export function pitch(learner: Learner, skill: string): Level {
  const { level, seen } = recordFor(learner, skill);
  if (learner.fixed === null) return level;
  const levels = levelsFor(skill, learner.fixed);
  return levels[seen % levels.length]!;
}

export const yearOf = (learner: Learner, skill: string): Year => levelOf(skill, pitch(learner, skill)).year;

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
  if (form >= CLIMB && stage < LAST_YEAR) return withTopics({ ...learner, stage: stage + 1, form: 0 });
  if (form <= DROP && stage > FIRST_YEAR) return withTopics({ ...learner, stage: stage - 1, form: 0 });
  return { ...learner, form: Math.max(DROP, Math.min(CLIMB, form)) };
}

export function recordAnswer(learner: Learner, skill: string, correct: boolean, now: number, helped = false): Learner {
  const old = recordFor(learner, skill);
  const { levels } = skillById(skill);
  const next: SkillRecord = { ...old, seen: old.seen + 1 };
  const held = learner.fixed !== null;
  if (correct) {
    next.correct++;
    if (!helped) next.strength = Math.min(5, old.strength + (now >= old.due ? 1 : 0));
  } else next.strength = Math.max(0, old.strength - 2);
  if (!held && correct) {
    next.slips = 0;
    if (!helped) next.run++;
    const above = levels[old.level];
    if (next.run >= 3 && above && above.year <= learner.stage + 1) {
      next.level = old.level + 1;
      next.run = 0;
      next.strength = Math.min(next.strength, 1);
    }
  }
  if (!held && !correct) {
    next.run = 0;
    next.slips++;
    if (next.slips >= 2 && old.level > 1) {
      next.level = old.level - 1;
      next.slips = 0;
    }
  }
  next.due = now + reviewDelay(next.strength);
  const after = { ...learner, skills: { ...learner.skills, [skill]: next } };
  return held ? after : moveStage(after, levels[old.level - 1]!.year, correct, helped);
}

export function isReady(learner: Learner, skill: string): boolean {
  const { levels } = skillById(skill);
  const year = workingYear(learner);
  return levels[0]!.year <= year && year <= levels.at(-1)!.year + GRACE;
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
  const near = (id: string): boolean => yearOf(learner, id) >= workingYear(learner) - 2;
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
