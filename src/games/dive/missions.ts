import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import { int, pick, until } from '../pick';

export const DEPTH_SKILLS = ['count', 'sums', 'skip', 'two-digit', 'negatives', 'decimals', 'estimate', 'fraction-of', 'percent'] as const;
export type DepthSkill = (typeof DEPTH_SKILLS)[number];

export interface Mission {
  skill: DepthSkill;
  level: Level;
  order: string;
  floor: number;
  tick: number;
  labels: number[];
  start: number;
  target: number;
  tolerance: number;
  positive?: boolean;
  hint: string;
  steps: string[];
}

type Plan = Omit<Mission, 'skill' | 'level' | 'labels'> & { every: number };

const tidy = (v: number): number => Number(v.toFixed(3)) + 0;
export const metres = (v: number): string => `${tidy(v)} m`;
export const markFor = (mission: Pick<Mission, 'positive'>, v: number): string => `${tidy(mission.positive ? -v : v)}`;
const spot = (mission: Mission, v: number): string => (mission.positive ? markFor(mission, v) : metres(v));
const between = (v: number, floor: number): boolean => v < 0 && v > floor;

const whole = (deep: number, every: number, tick = 1) => ({ floor: -deep, tick, every, tolerance: tick / 2, positive: true });

function count(level: Level, rng: Rng): Plan {
  const deep = level === 1 ? 10 : level === 2 ? 20 : 50;
  const every = level === 1 ? 1 : level === 2 ? 5 : 10;
  const at = until(() => int(rng, 2, deep - 1), (n) => level === 1 || (n > every && n % every !== 0));
  const mark = Math.floor(at / every) * every;
  return {
    ...whole(deep, every),
    order: `The chest is at ${at}. Take the submarine there.`,
    start: 0,
    target: -at,
    hint: level === 1 ? `Look for the number ${at} on the rope.` : `Find ${mark} on the rope, then count on.`,
    steps: level === 1 ? [`Count down the rope: ${Array.from({ length: at }, (_, i) => i + 1).join(', ')}.`, `Stop at ${at}.`] : [`Start at ${mark}.`, `Count ${at - mark} more marks down.`, `Stop at ${at}.`],
  };
}

function hop(from: number, by: number, down: boolean, base: ReturnType<typeof whole>, hint: string): Plan {
  const to = down ? from + by : from - by;
  return {
    ...base,
    order: `You are at ${from}. The chest is ${by} ${down ? 'deeper' : 'higher'}.`,
    start: -from,
    target: -to,
    hint,
    steps: [down ? 'Deeper means count on.' : 'Higher means count back.', `${from} ${down ? '+' : '-'} ${by} = ${to}`, `Stop at ${to}.`],
  };
}

function sums(level: Level, rng: Rng): Plan {
  const deep = level === 1 ? 10 : level === 2 ? 20 : 40;
  const down = rng() < 0.6;
  const [from, by] = until(
    () => [int(rng, 1, deep - 1), int(rng, 2, level === 1 ? 5 : 9)] as const,
    ([f, b]) => {
      const to = down ? f + b : f - b;
      return to > 0 && to < deep && (level === 1 || Math.floor((f - 1) / 10) !== Math.floor((to - 1) / 10));
    },
  );
  return hop(from, by, down, whole(deep, level === 1 ? 1 : level === 2 ? 5 : 10), `Start at ${from} and count ${by} marks ${down ? 'down' : 'up'}.`);
}

function twoDigit(level: Level, rng: Rng): Plan {
  const down = rng() < 0.5;
  const deep = level === 1 ? 100 : 60;
  const [from, by] = until(
    () => (level === 1 ? ([int(rng, 1, 19) * 5, int(rng, 1, 6) * 10] as const) : ([int(rng, 11, 58), int(rng, 11, 38)] as const)),
    ([f, b]) => {
      const to = down ? f + b : f - b;
      const crosses = down ? (f % 10) + (b % 10) >= 10 : f % 10 < b % 10;
      return to > 0 && to < deep && (level === 1 ? f % 10 === 5 : b % 10 !== 0 && crosses === (level === 3));
    },
  );
  const tens = Math.floor(by / 10) * 10;
  const after = down ? from + tens : from - tens;
  const plan = hop(from, by, down, whole(deep, level === 1 ? 20 : 10, level === 1 ? 5 : 1), level === 1 ? 'Only the tens change.' : `Move ${tens} first, then ${by - tens}.`);
  const sign = down ? '+' : '-';
  return level === 1 ? plan : { ...plan, steps: [`Tens first: ${from} ${sign} ${tens} = ${after}`, `Then ones: ${after} ${sign} ${by - tens} = ${-plan.target}`, `Stop at ${-plan.target}.`] };
}

function skip(level: Level, rng: Rng): Plan {
  const by = level === 1 ? pick(rng, [2, 5, 10]) : level === 2 ? pick(rng, [2, 3, 5]) : pick(rng, [3, 4]);
  const deep = by === 10 ? 100 : by * 10;
  const back = level > 1 && rng() < 0.5;
  const first = (level === 1 ? 1 : back ? int(rng, 5, 9) : int(rng, 1, 5)) * by;
  const seen = Array.from({ length: 4 }, (_, i) => first + (back ? -i : i) * by);
  const target = first + (back ? -4 : 4) * by;
  return {
    ...whole(deep, deep / (deep === 100 ? 5 : deep === 20 ? 4 : by), by === 10 ? 5 : 1),
    order: `Fish swim at ${seen.slice(0, 3).join(', ')} and ${seen[3]}. The chest is at the next number.`,
    start: 0,
    target: -target,
    hint: `The numbers go ${back ? 'down' : 'up'} by ${by} each time.`,
    steps: [`Each jump is ${by}.`, `${seen[3]} ${back ? '-' : '+'} ${by} = ${target}`, `Stop at ${target}.`],
  };
}

function negatives(level: Level, rng: Rng): Plan {
  const [floor, tick, every] = level === 1 ? [-20, 1, 5] : level === 2 ? [-50, 1, 10] : [-200, 5, 50];
  const some = (): number => tidy(int(rng, floor / tick + 1, -1) * tick);
  const step = (lo: number, hi: number): number => int(rng, lo, hi) * tick;
  const base = { floor, tick, every, tolerance: tick / 2 };
  const kind = level === 1 ? pick(rng, ['go', 'down', 'up'] as const) : level === 2 ? pick(rng, ['halfway', 'both', 'up'] as const) : pick(rng, ['halfway', 'story', 'times'] as const);
  switch (kind) {
    case 'go': {
      const target = until(some, (v) => v % every !== 0);
      const mark = Math.ceil(target / every) * every;
      return { ...base, order: `The chest is at ${metres(target)}. Take the submarine there.`, start: 0, target, hint: 'Find the nearest labelled mark, then count the small ones.', steps: [`Start at the ${metres(mark)} mark.`, `Count ${mark - target} more down.`, `That is ${metres(target)}.`] };
    }
    case 'down': {
      const [start, by] = until(() => [some(), step(3, 9)] as const, ([s, b]) => between(s - b, floor));
      return { ...base, order: `You are at ${metres(start)}. The chest is ${by} m deeper.`, start, target: start - by, hint: 'Deeper means the number under zero gets bigger.', steps: [`Deeper means take away: ${start} - ${by}`, `${start} - ${by} = ${start - by}`, `Stop at ${metres(start - by)}.`] };
    }
    case 'up': {
      const [start, by] = until(() => [some(), step(3, level === 1 ? 9 : 24)] as const, ([s, b]) => between(s + b, floor));
      return { ...base, order: `You are at ${metres(start)}. Rise ${by} m to the chest.`, start, target: start + by, hint: 'Rising brings you closer to zero.', steps: [`Rising means add: ${start} + ${by}`, `${start} + ${by} = ${start + by}`, `Stop at ${metres(start + by)}.`] };
    }
    case 'both': {
      const [start, down, up] = until(() => [some(), step(8, 26), step(5, 20)] as const, ([s, d, u]) => d !== u && between(s - d, floor) && between(s - d + u, floor));
      return { ...base, order: `From ${metres(start)}, the current pulled the chest ${down} m down and then ${up} m up. Go to it.`, start, target: start - down + up, hint: 'Do one move at a time.', steps: [`Down first: ${start} - ${down} = ${start - down}`, `Then up: ${start - down} + ${up} = ${start - down + up}`, `Stop at ${metres(start - down + up)}.`] };
    }
    case 'halfway': {
      const [a, b] = until(() => [some(), some()] as const, ([x, y]) => x > y && x - y >= tick * 6 && Number.isInteger(tidy((x + y) / 2 / tick)));
      const target = tidy((a + b) / 2);
      return { ...base, order: `The chest is exactly halfway between ${metres(a)} and ${metres(b)}.`, start: 0, target, hint: 'How far apart are they? Go half of that from one of them.', steps: [`They are ${a - b} m apart.`, `Half of ${a - b} is ${(a - b) / 2}.`, `${a} - ${(a - b) / 2} = ${target}`] };
    }
    case 'story': {
      const [diver, below, above] = until(() => [some(), step(8, 20), step(3, 12)] as const, ([d, l, h]) => l !== h && between(d - l, floor) && between(d - l + h, floor));
      return { ...base, order: `A diver is at ${metres(diver)}. A wreck is ${below} m below them. The chest is in a cave ${above} m above the wreck.`, start: 0, target: diver - below + above, hint: 'Find the wreck first.', steps: [`The wreck: ${diver} - ${below} = ${diver - below}`, `The cave: ${diver - below} + ${above} = ${diver - below + above}`, `Stop at ${metres(diver - below + above)}.`] };
    }
    case 'times': {
      const [n, depth] = until(() => [int(rng, 2, 4), some()] as const, ([k, d]) => d <= -20 && between(d * k, floor));
      return { ...base, order: `A turtle is at ${metres(depth)}. The chest is ${n} times as deep.`, start: 0, target: depth * n, hint: `Multiply the turtle's depth by ${n}.`, steps: [`${n} × ${-depth} = ${n * -depth}`, 'It is still below the surface, so it stays negative.', `Stop at ${metres(depth * n)}.`] };
    }
  }
}

function decimals(level: Level, rng: Rng): Plan {
  const [floor, tick, every] = level === 1 ? [-2, 0.1, 0.5] : level === 2 ? [-5, 0.1, 1] : [-1, 0.05, 0.25];
  const some = (): number => tidy(int(rng, Math.round(floor / tick) + 1, -1) * tick);
  const base = { floor, tick, every, tolerance: tick / 2 };
  const kind = pick(rng, level === 1 ? (['go', 'down'] as const) : (['halfway', 'down', 'up'] as const));
  if (kind === 'go') {
    const target = until(some, (v) => Math.abs(v % every) > 0.01 && Math.abs(v % every) < every - 0.01);
    return { ...base, order: `A pearl is at ${metres(target)}. Take the submarine there.`, start: 0, target, hint: `Each small mark is ${tick} m.`, steps: [`Each small mark is ${tick} m.`, `${metres(target)} is ${Math.round(-target / tick)} small marks down.`] };
  }
  if (kind === 'halfway') {
    const [a, b] = until(() => [some(), some()] as const, ([x, y]) => x - y >= tick * 4 - 0.001 && Math.abs(((x + y) / 2 / tick) % 1) < 0.001);
    const target = tidy((a + b) / 2);
    return { ...base, order: `The chest is exactly halfway between ${metres(a)} and ${metres(b)}.`, start: 0, target, hint: 'How far apart are they? Go half of that.', steps: [`They are ${tidy(a - b)} m apart.`, `Half of ${tidy(a - b)} is ${tidy((a - b) / 2)}.`, `${a} - ${tidy((a - b) / 2)} = ${target}`] };
  }
  const way = kind === 'down' ? -1 : 1;
  const [start, by] = until(() => [some(), tidy(int(rng, 3, level === 2 ? 19 : 9) * tick)] as const, ([s, d]) => between(tidy(s + way * d), floor));
  const target = tidy(start + way * by);
  return {
    ...base,
    order: way < 0 ? `You are at ${metres(start)}. The chest is ${by} m deeper.` : `You are at ${metres(start)}. Rise ${by} m to the chest.`,
    start,
    target,
    hint: 'Line up the decimal points in your head.',
    steps: [way < 0 ? 'Deeper means take away.' : 'Rising means add.', `${start} ${way < 0 ? '-' : '+'} ${by} = ${target}`],
  };
}

function estimate(level: Level, rng: Rng): Plan {
  const floor = level === 1 ? -100 : level === 2 ? pick(rng, [-200, -500, -1000]) : pick(rng, [-600, -750, -1200, -2400]);
  const every = level === 1 ? 50 : -floor;
  const grain = -floor / (level === 1 ? 20 : 40);
  const target = until(() => int(rng, 2, -floor / grain - 2) * -grain, (v) => Math.abs(v % every) > grain / 2 && v !== floor / 2);
  const share = target / floor;
  const near = share < 0.5 ? 'less' : 'more';
  return {
    floor,
    tick: 0,
    every,
    order: `No small marks this time. Stop as close as you can to ${metres(target)}.`,
    start: 0,
    target,
    tolerance: -floor * 0.045,
    hint: 'Picture halfway first. Is it above or below that?',
    steps: [`Halfway down is ${metres(floor / 2)}.`, `${metres(target)} is ${near} than halfway.`, `It is about ${Math.round(share * 100)}% of the way down.`],
  };
}

function fractionOf(level: Level, rng: Rng): Plan {
  const parts = level === 1 ? pick(rng, [2, 4, 5]) : level === 2 ? pick(rng, [5, 8, 10]) : pick(rng, [6, 8, 12]);
  const top = until(() => int(rng, 1, parts - 1), (n) => gcd(n, parts) === 1);
  const each = level === 1 ? pick(rng, [2, 4, 5]) : level === 2 ? pick(rng, [3, 5, 6]) : pick(rng, [15, 20, 25]);
  const floor = -parts * each;
  const tick = level === 3 ? 5 : 1;
  const target = -top * each;
  return {
    floor,
    tick,
    every: parts * each,
    order: `The sea floor is at ${metres(floor)}. The chest is ${top}/${parts} of the way down.`,
    start: 0,
    target,
    tolerance: tick / 2,
    hint: `Split the whole depth into ${parts} equal parts.`,
    steps: [`${-floor} ÷ ${parts} = ${each}, so each part is ${each} m.`, ...(top > 1 ? [`${top} parts: ${top} × ${each} = ${top * each}`] : []), `Stop at ${metres(target)}.`],
  };
}

function percent(level: Level, rng: Rng): Plan {
  if (level === 3) {
    const [from, share] = until(() => [int(rng, 2, 9) * 20, pick(rng, [5, 10, 15, 20, 25, 30, 35])] as const, ([f, s]) => f * (1 + s / 100) < 200 && Number.isInteger((f * s) / 500));
    const deeper = rng() < 0.5;
    const change = (from * share) / 100;
    const target = -(deeper ? from + change : from - change);
    return {
      floor: -200, tick: 5, every: 50,
      order: `Last year this chest was at ${metres(-from)}. Now it is ${share}% ${deeper ? 'deeper' : 'less deep'}.`,
      start: 0, target, tolerance: 2.5,
      hint: `Work out ${share}% of ${from} first.`,
      steps: [`${share}% of ${from} = ${change}`, `${from} ${deeper ? '+' : '-'} ${change} = ${-target}`, `Stop at ${metres(target)}.`],
    };
  }
  const deep = level === 1 ? pick(rng, [20, 40, 60]) : pick(rng, [40, 60, 80, 120]);
  const share = until(() => (level === 1 ? pick(rng, [10, 25, 50, 75]) : int(rng, 1, 19) * 5), (s) => Number.isInteger((deep * s) / 100) && (level === 1 || ![50, 25, 75].includes(s)));
  const target = -(deep * share) / 100;
  return {
    floor: -deep, tick: deep >= 80 ? 2 : 1, every: deep,
    order: `The sea floor is at ${metres(-deep)}. The chest is ${share}% of the way down.`,
    start: 0, target, tolerance: deep >= 80 ? 1 : 0.5,
    hint: `10% of ${deep} is ${deep / 10}.`,
    steps: [`10% of ${deep} = ${deep / 10}`, `${share}% of ${deep} = ${-target}`, `Stop at ${metres(target)}.`],
  };
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

const MAKERS: Record<DepthSkill, (level: Level, rng: Rng) => Plan> = { count, sums, skip, 'two-digit': twoDigit, negatives, decimals, estimate, 'fraction-of': fractionOf, percent };

export function makeMission(skill: DepthSkill, level: Level, rng: Rng): Mission {
  const { every, ...plan } = MAKERS[skill](level, rng);
  const labels: number[] = [];
  for (let i = 0; i * every <= -plan.floor + 1e-9; i++) labels.push(tidy(-i * every));
  if (!labels.includes(plan.floor)) labels.push(plan.floor);
  return { ...plan, skill, level, labels, start: tidy(plan.start), target: tidy(plan.target) };
}

export function glowMission(rng: Rng): Mission {
  const target = -int(rng, 4, 17);
  return {
    skill: 'count', level: 1, positive: true, floor: -20, tick: 1, labels: [0, -5, -10, -15, -20], start: 0, target, tolerance: 0.5,
    order: 'A green ring is glowing on the rope. Line up with it to find a locked chest.',
    hint: 'Look for the green ring on the rope.',
    steps: ['Find the green ring.', 'Line up the yellow pointer with it.', 'Press Search here.'],
  };
}

export interface Landing {
  correct: boolean;
  message: string;
}

export function judge(mission: Mission, depth: number): Landing {
  const off = depth - mission.target;
  if (Math.abs(off) <= mission.tolerance + 1e-9) {
    const exact = mission.tick === 0 && Math.abs(off) < mission.tolerance / 3;
    return { correct: true, message: mission.tick === 0 ? (exact ? 'Wow, spot on!' : `Good eye. It was at ${metres(mission.target)}.`) : 'You found it!' };
  }
  const here = mission.tick ? tidy(Math.round(depth / mission.tick) * mission.tick) : Math.round(depth);
  const mirrored = mission.start !== 0 && Math.abs(depth - (2 * mission.start - mission.target)) <= mission.tolerance;
  if (mirrored) return { correct: false, message: `This is ${spot(mission, here)}. You went the ${mission.target < mission.start ? 'shallower' : 'deeper'} way.` };
  return { correct: false, message: `This is ${mission.tick ? '' : 'about '}${spot(mission, here)}. ${off > 0 ? 'The chest is deeper.' : 'The chest is higher up.'}` };
}
