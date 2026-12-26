import { detective, equations, expressions, graphs, inequalities, quadratics, sentences, sequences } from './topics/algebra';
import { bonds, count, groups, place, skip, sums, twoDigit } from './topics/counting';
import { equivalent, fractionOf, fractionSums, gst, halves, money, percent, ratio, swap } from './topics/fractions';
import { angles, shapes, similar, symmetry, turns } from './topics/geometry';
import { maori } from './topics/maori';
import { area, circles, clock, duration, pythagoras, speed, units, volume } from './topics/measurement';
import { addSub, big, decimals, divide, estimate, factors, negatives, operations, powers, tens, times } from './topics/number';
import { chance, charts, data, spread } from './topics/statistics';
import type { Level, Skill, SkillLevel, Strand } from './types';

export const STRANDS: readonly Strand[] = ['Number', 'Algebra', 'Measurement', 'Geometry', 'Statistics', 'Probability'];

export const SKILLS: readonly Skill[] = [
  count, maori, bonds, place, sums, skip, groups, money, halves, twoDigit,
  addSub, times, divide, big, estimate, decimals, equivalent, fractionOf, fractionSums, swap, percent, ratio,
  negatives, factors, tens, operations, powers, gst,
  sentences, sequences, detective, graphs, equations, expressions, inequalities, quadratics,
  units, clock, area, duration, volume, circles, speed, pythagoras,
  shapes, turns, symmetry, angles, similar,
  charts, data, spread,
  chance,
];

const BY_ID = new Map(SKILLS.map((skill) => [skill.id, skill]));

export function skillById(id: string): Skill {
  const skill = BY_ID.get(id);
  if (!skill) throw new Error(`No skill called ${id}`);
  return skill;
}

export function levelOf(id: string, level: Level): SkillLevel {
  const found = skillById(id).levels[level - 1];
  if (!found) throw new Error(`${id} has no level ${level}`);
  return found;
}

export const levelsOf = (skill: Skill): Level[] => skill.levels.map((_, i) => i + 1);
