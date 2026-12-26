import { levelOf } from './skills';
import type { Level, Question } from './types';

export function ideaFor({ skill, level, prompt }: { skill: string; level: Level; prompt: Question['prompt'] }): string {
  const { idea } = levelOf(skill, level);
  const say = typeof idea === 'string' ? idea : idea.find(([when]) => when.test(prompt))?.[1];
  if (!say) throw new Error(`No idea for ${skill} ${level}: ${prompt}`);
  return say;
}
