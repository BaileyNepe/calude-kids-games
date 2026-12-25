import { LOOKS, type Look } from '../art/looks';
import type { Taught } from '../maths/lessons';
import { skillById } from '../maths/skills';

export type Post = 'jetty' | 'cottage' | 'dressing' | 'pond';

export interface Islander {
  id: Post;
  where: string;
  at: readonly [x: number, z: number];
  turn: number;
  teaches: readonly string[];
  intro: string;
  hellos: readonly string[];
  tips: readonly string[];
}

export const ISLANDERS: readonly Islander[] = [
  {
    id: 'jetty', where: 'by the jetty', at: [7.4, 9.6], turn: -2.2,
    teaches: ['sums', 'two-digit', 'add-sub', 'negatives', 'operations', 'estimate', 'detective'],
    intro: 'I love the sea, and I love a good sum. Want to learn one of my tricks?',
    hellos: ['The sea is lovely today. Shall we do some maths?', 'I was just counting the waves. It’s good to see you!', 'You’re back! I’ve got a trick to show you.'],
    tips: ['Take the submarine from the end of the jetty. The chests are never where you expect!', 'There’s a dolphin by the beach. Ride it through the gate with the right answer.', 'Right answers give you XP. Fill the bar and you can try the lighthouse challenge.'],
  },
  {
    id: 'cottage', where: 'by the potion cottage', at: [-4.7, 3.9], turn: 0.9,
    teaches: ['bonds', 'place', 'halves', 'clock', 'equivalent', 'fraction-of', 'fraction-sums', 'decimals', 'percent', 'ratio'],
    intro: 'I brew potions, so I know all about parts and measuring. Shall I teach you something?',
    hellos: ['Careful, the cauldron is hot! Have you come to learn something?', 'I spilled a potion once. My cat was purple for a week!', 'I’ve been measuring all morning. Come and help me think.'],
    tips: ['Brew a potion at the cauldron. Measure carefully!', 'You can go inside the houses. The cat house has a book of every cat you’ve found.', 'Finish a game and a new cat might come home with you.'],
  },
  {
    id: 'dressing', where: 'near the dressing room', at: [5.2, -3.4], turn: 0.2,
    teaches: ['shapes', 'money', 'angles', 'graphs', 'data', 'expressions', 'equations'],
    intro: 'I make clothes, so I’m always thinking about shapes and money. Want to learn something?',
    hellos: ['I love your outfit! Have you got time for some maths?', 'I’m cutting out a new pattern. Come and see how it works.', 'It’s you! I was hoping you’d stop by.'],
    tips: ['You can change your clothes in the dressing room, up the path.', 'The market stall needs someone to serve the customers. Could you help?', 'Save your coins for new clothes. Every new island opens some more.'],
  },
  {
    id: 'pond', where: 'by the pond', at: [-13.4, 6.2], turn: 1.6,
    teaches: ['count', 'skip', 'groups', 'times', 'divide', 'area', 'powers', 'sequences'],
    intro: 'I look after the garden, and I count everything in it. Shall I teach you something?',
    hellos: ['The flowers are doing well. Shall we count something?', 'I’m planting in rows today. Rows make counting easy!', 'Hello, you! I was just thinking about patterns.'],
    tips: ['Hop over the pond on the stones. Each stone is the next number in a pattern.', 'Help me plant the garden. It needs neat rows.', 'Walk up to a cat and you can pet it. They like that.'],
  },
];

export interface Resident {
  islander: Islander;
  look: Look;
}

export function residents(character: string | null): Resident[] {
  const you = character ?? LOOKS[0]!.id;
  const looks = LOOKS.filter((l) => l.id !== you);
  return ISLANDERS.map((islander, i) => ({ islander, look: looks[i]! }));
}

export interface Helper {
  name: string;
  where: string;
  skills: string[];
}

export const teachersOf = (skills: readonly string[], character: string | null): Helper[] =>
  residents(character).flatMap(({ islander, look }) => {
    const help = skills.filter((id) => islander.teaches.includes(id));
    return help.length ? [{ name: look.name, where: islander.where, skills: help }] : [];
  });

const SPOKEN: Record<string, string> = { times: 'times tables', detective: 'spotting mistakes', money: 'counting money' };
export const spokenTopic = (skill: string): string => SPOKEN[skill] ?? skillById(skill).name.toLowerCase();

export function greeting({ intro, hellos }: Islander, name: string, last: Taught | undefined, visits: number): string {
  if (visits > 0) return hellos[(visits - 1) % hellos.length]!;
  if (!last) return `Hi, I’m ${name}! ${intro}`;
  return last.right ? `Hello again! Last time you learned about ${spokenTopic(last.skill)}. What shall we do today?` : `Hello again! Shall we have another go at ${spokenTopic(last.skill)}?`;
}
