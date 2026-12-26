import { LOOKS, type Look } from '../art/looks';
import type { Taught } from '../maths/lessons';
import { skillById } from '../maths/skills';
import type { GameName } from '../save/save';

export type Post = 'jetty' | 'cottage' | 'dressing' | 'pond';

export interface Islander {
  id: Post;
  where: string;
  teaches: readonly string[];
  intro: string;
  hellos: readonly string[];
  knows: readonly GameName[];
  tips: readonly string[];
}

export const ISLANDERS: readonly Islander[] = [
  {
    id: 'jetty', where: 'by the jetty',
    teaches: ['sums', 'two-digit', 'add-sub', 'negatives', 'operations', 'estimate', 'detective', 'turns', 'duration', 'big', 'tens', 'inequalities', 'speed'],
    intro: 'I love the sea, and I love a good sum. Want to learn one of my tricks?',
    hellos: ['The sea is lovely today. Shall we do some maths?', 'I was just counting the waves. It’s good to see you!', 'You’re back! I’ve got a trick to show you.'],
    knows: ['dive', 'dash', 'bridge', 'rocket'],
    tips: ['Right answers give you XP. Fill the bar and you can try the lighthouse challenge.', 'Every new island gives you more XP for a right answer.'],
  },
  {
    id: 'cottage', where: 'by the cottage',
    teaches: ['bonds', 'place', 'halves', 'clock', 'equivalent', 'fraction-of', 'fraction-sums', 'decimals', 'percent', 'ratio', 'units', 'swap', 'volume'],
    intro: 'I brew potions, so I know all about parts and measuring. Shall I teach you something?',
    hellos: ['Careful, the cauldron is hot! Have you come to learn something?', 'I spilled a potion once. My cat was purple for a week!', 'I’ve been measuring all morning. Come and help me think.'],
    knows: ['potion', 'factory', 'balance'],
    tips: ['You can go inside the houses. The cat house has a book of every cat you’ve found.', 'Finish a game and a new cat might come home with you.'],
  },
  {
    id: 'dressing', where: 'near the dressing room',
    teaches: ['shapes', 'money', 'angles', 'graphs', 'data', 'expressions', 'equations', 'sentences', 'symmetry', 'charts', 'spread', 'similar', 'gst', 'quadratics'],
    intro: 'I make clothes, so I’m always thinking about shapes and money. Want to learn something?',
    hellos: ['I love your outfit! Have you got time for some maths?', 'I’m cutting out a new pattern. Come and see how it works.', 'It’s you! I was hoping you’d stop by.'],
    knows: ['market', 'post', 'pyramid'],
    tips: ['You can change your clothes in the dressing room.', 'Save your coins for new clothes. Every new island opens some more.'],
  },
  {
    id: 'pond', where: 'by the pond',
    teaches: ['count', 'skip', 'groups', 'times', 'divide', 'area', 'powers', 'sequences', 'maori', 'factors', 'chance', 'circles', 'pythagoras'],
    intro: 'I look after the garden, and I count everything in it. Shall I teach you something?',
    hellos: ['The flowers are doing well. Shall we count something?', 'I’m planting in rows today. Rows make counting easy!', 'Hello, you! I was just thinking about patterns.'],
    knows: ['stones', 'garden'],
    tips: ['Walk up to a cat and you can pet it. They like that.', 'Three things are hidden on every island. Your cats can wear what you find!'],
  },
];

const GAME_TIPS: Record<GameName, string> = {
  dive: 'Take the submarine from the end of the jetty. The chests are never where you expect!',
  dash: 'There’s a dolphin by the beach. Ride it through the gate with the right answer.',
  potion: 'Brew a potion at the cauldron. Measure carefully!',
  stones: 'Hop over the pond on the stones. Each stone is the next number in a pattern.',
  market: 'The market stall needs someone to serve the customers. Could you help?',
  garden: 'The garden needs planting. It likes neat rows.',
  post: 'The owl has letters to deliver. Help it find the right tree house!',
  bridge: 'The snow bridge has a gap. Pick planks that fit it exactly.',
  rocket: 'The rocket is ready to go. Set the dials to launch it!',
  balance: 'The scales in the temple won’t balance. Can you make both sides the same?',
  pyramid: 'The pyramid isn’t finished. The builders need the right blocks.',
  factory: 'The sweet factory needs help sharing out the sweets.',
};

export function tipsFor(post: Post, games: readonly GameName[]): string[] {
  const { knows, tips } = ISLANDERS.find((i) => i.id === post)!;
  return [...games.filter((g) => knows.includes(g)).map((g) => GAME_TIPS[g]), ...tips];
}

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

const SPOKEN: Record<string, string> = { times: 'times tables', detective: 'spotting mistakes', money: 'counting money', maori: 'numbers in te reo Māori', gst: 'GST and interest', pythagoras: 'Pythagoras' };
export const spokenTopic = (skill: string): string => SPOKEN[skill] ?? skillById(skill).name.toLowerCase();

export function greeting({ intro, hellos }: Islander, name: string, last: Taught | undefined, visits: number): string {
  if (visits > 0) return hellos[(visits - 1) % hellos.length]!;
  if (!last) return `Hi, I’m ${name}! ${intro}`;
  return last.right ? `Hello again! Last time you learned about ${spokenTopic(last.skill)}. What shall we do today?` : `Hello again! Shall we have another go at ${spokenTopic(last.skill)}?`;
}
