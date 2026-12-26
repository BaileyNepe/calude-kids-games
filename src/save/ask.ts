import { nextSkill, pitch } from '../maths/learner';
import { makeQuestion } from '../maths/questions';
import { storyFor } from '../maths/story';
import type { Question } from '../maths/types';
import { islandFor } from './islands';
import type { Save } from './save';

export const nextTopic = ({ learner, place }: Save, allowed: readonly string[], avoid?: string): string => nextSkill(learner, Date.now(), Math.random, allowed, avoid, islandFor(place).topics);

export const askAbout = ({ learner, place }: Save, skill: string): Question => makeQuestion(skill, pitch(learner, skill), Math.random, storyFor(place));
