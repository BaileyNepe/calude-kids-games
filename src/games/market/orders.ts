import type { Rng } from '../../engine/math';
import type { Level } from '../../maths/types';
import type { GameLevels } from '../levels';
import { int, pick, shuffled, until } from '../pick';
import type { Puzzle, Verdict } from '../rounds';

export const MARKET_LEVELS = {
  count: [1, 1, 2],
  sums: [1, 2],
  money: [2, 4, 5],
  'add-sub': [3],
  times: [4, 5],
  decimals: [5, 6, 6],
  percent: [7, 7, 7, 9],
  ratio: [7, 7, 8],
  gst: [9, 9, 10],
} satisfies GameLevels;
export type MarketSkill = keyof typeof MARKET_LEVELS;

export const GOODS = ['apple', 'carrot', 'cupcake', 'pear'] as const;
export type Good = (typeof GOODS)[number];
export const MOST_ON_TRAY = 24;

export interface GoodsOrder extends Puzzle {
  kind: 'goods';
  skill: MarketSkill;
  wants: Partial<Record<Good, number>>;
  shelf: Good[];
}

export interface CoinsOrder extends Puzzle {
  kind: 'coins';
  skill: MarketSkill;
  cents: number;
  purse: number[];
}

export type Order = GoodsOrder | CoinsOrder;

const DOLLARS = [1000, 500, 200, 100];
const CHANGE = [200, 100, 50, 20, 10];
const TILL = [1000, 500, 200, 100, 50, 20, 10];

const goods = (n: number, good: Good): string => `${n} ${good}${n === 1 ? '' : 's'}`;
export const price = (cents: number): string => (cents < 100 && cents > 0 ? `${cents}c` : `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`);

export function fewest(cents: number, purse: readonly number[]): number[] {
  const picked: number[] = [];
  let left = cents;
  for (const coin of purse) for (; left >= coin; left -= coin) picked.push(coin);
  return picked;
}

const oneWay = (cents: number, purse: readonly number[]): string => `One way: ${fewest(cents, purse).map(price).join(' + ')}`;
const payable = (cents: number, purse: readonly number[]): boolean => cents > 0 && fewest(cents, purse).reduce((a, b) => a + b, 0) === cents && fewest(cents, purse).length >= 2 && fewest(cents, purse).length <= 7;

type Made = Omit<GoodsOrder, 'skill' | 'level'> | Omit<CoinsOrder, 'skill' | 'level'>;

function count(level: Level, rng: Rng): Made {
  const kinds = shuffled(rng, GOODS).slice(0, level);
  const most = level === 1 ? 6 : level === 2 ? 7 : 6;
  const wants = Object.fromEntries(kinds.map((good) => [good, int(rng, level === 1 ? 2 : 1, most)])) as Partial<Record<Good, number>>;
  const said = kinds.map((good) => goods(wants[good]!, good));
  return {
    kind: 'goods', wants, shelf: shuffled(rng, level === 1 ? [...kinds, pick(rng, GOODS.filter((g) => !kinds.includes(g)))] : kinds),
    order: `Could I have ${said.length > 1 ? `${said.slice(0, -1).join(', ')} and ${said.at(-1)}` : said[0]}, please?`,
    hint: 'Count out loud as you put each one down.',
    steps: kinds.map((good) => `Put down ${goods(wants[good]!, good)}.`),
  };
}

function sums(level: Level, rng: Rng): Made {
  const good = pick(rng, GOODS);
  const whole = level === 1 ? int(rng, 4, 10) : int(rng, 11, 18);
  return more(good, whole, level === 1 ? int(rng, 1, whole - 2) : int(rng, Math.max(3, whole - 9), 9));
}

function addSub(_: Level, rng: Rng): Made {
  const whole = int(rng, 31, 95);
  return more(pick(rng, GOODS), whole, until(() => int(rng, whole - 18, whole - 5), (n) => Math.floor(n / 10) !== Math.floor(whole / 10)));
}

function more(good: Good, whole: number, have: number): Made {
  return {
    kind: 'goods', wants: { [good]: whole - have }, shelf: [good],
    order: `My basket has ${goods(have, good)}. I want ${whole} altogether. How many more?`,
    hint: `Start at ${have} and count on to ${whole}.`,
    steps: [`${whole} - ${have} = ${whole - have}`, `Put down ${goods(whole - have, good)}.`],
  };
}

const THINGS = ['honey jar', 'cake', 'plant', 'hat', 'kite', 'book'] as const;

function money(level: Level, rng: Rng): Made {
  const thing = pick(rng, THINGS);
  if (level === 1) {
    const purse = [500, 200, 100];
    const cents = until(() => int(rng, 3, 12) * 100, (c) => payable(c, purse));
    return { kind: 'coins', cents, purse, order: `The ${thing} costs ${price(cents)}. Count out the money.`, hint: 'Start with the biggest one that fits.', steps: [oneWay(cents, purse)] };
  }
  if (level === 2) {
    const purse = [100, 50, 20, 10];
    const cents = until(() => int(rng, 6, 29) * 10, (c) => payable(c, purse) && c % 100 !== 0);
    return { kind: 'coins', cents, purse, order: `The ${thing} costs ${price(cents)}. Count out the money.`, hint: 'Start with the biggest coin that fits.', steps: [oneWay(cents, purse)] };
  }
  const paid = pick(rng, [500, 1000]);
  const cost = until(() => int(rng, 11, paid / 10 - 3) * 10, (c) => c % 100 !== 0 && payable(paid - c, CHANGE));
  const up = Math.ceil(cost / 100) * 100;
  return { kind: 'coins', cents: paid - cost, purse: CHANGE, order: `The ${thing} costs ${price(cost)}. I paid with ${price(paid)}. Count out my change.`, hint: `Count up from ${price(cost)} to ${price(paid)}.`, steps: [`${price(cost)} up to ${price(up)} is ${price(up - cost)}.`, ...(up < paid ? [`${price(up)} up to ${price(paid)} is ${price(paid - up)}.`] : []), `The change is ${price(paid - cost)}.`] };
}

function decimals(level: Level, rng: Rng): Made {
  if (level === 1) {
    const [a, b] = until(() => [int(rng, 6, 29) * 10, int(rng, 6, 29) * 10] as const, ([x, y]) => x % 100 !== 0 && y % 100 !== 0 && x !== y && payable(x + y, TILL));
    const [one, two] = shuffled(rng, THINGS);
    return { kind: 'coins', cents: a + b, purse: TILL.slice(2), order: `A ${one} costs ${price(a)} and a ${two} costs ${price(b)}. Count out the total.`, hint: 'Add the dollars, then add the cents.', steps: [`${price(a)} + ${price(b)} = ${price(a + b)}`, oneWay(a + b, TILL.slice(2))] };
  }
  const [n, each] = until(() => [int(rng, 3, level === 2 ? 5 : 6), int(rng, 11, level === 2 ? 25 : 29) * 10] as const, ([k, c]) => c % 100 !== 0 && (level === 2 ? payable(k * c, TILL) : k * c < 2000 && payable(2000 - k * c, TILL)));
  const good = pick(rng, GOODS);
  if (level === 2) return { kind: 'coins', cents: n * each, purse: TILL, order: `One ${good} costs ${price(each)}. Count out the price of ${goods(n, good)}.`, hint: `Work out ${n} × ${price(Math.floor(each / 100) * 100)} first. Then do the cents.`, steps: [`${n} × ${price(each)} = ${price(n * each)}`, oneWay(n * each, TILL)] };
  return { kind: 'coins', cents: 2000 - n * each, purse: TILL, order: `One ${good} costs ${price(each)}. I bought ${n} and paid with $20. Count out my change.`, hint: `Find the price of ${goods(n, good)} first.`, steps: [`${n} × ${price(each)} = ${price(n * each)}`, `$20 - ${price(n * each)} = ${price(2000 - n * each)}`] };
}

const NOTES = [2000, ...DOLLARS];
const dollars = (n: number): string => price(Math.round(n * 100));

function times(level: Level, rng: Rng): Made {
  const thing = pick(rng, THINGS);
  const [n, each] = until(() => (level === 1 ? [int(rng, 3, 9), int(rng, 3, 9)] : [int(rng, 3, 7), int(rng, 12, 28)]) as [number, number], ([k, c]) => k !== c && c % 10 !== 0 && payable(k * c * 100, NOTES));
  const [tens, ones] = [each - (each % 10), each % 10];
  return {
    kind: 'coins', cents: n * each * 100, purse: NOTES, order: `One ${thing} costs $${each}. Count out the price of ${n} ${thing}s.`,
    hint: level === 1 ? `What is ${n} × ${each}?` : `Work out ${n} × ${tens} first.`,
    steps: level === 1 ? [`${n} × $${each} = $${n * each}`, oneWay(n * each * 100, NOTES)] : [`${n} × ${tens} = ${n * tens} and ${n} × ${ones} = ${n * ones}`, `${n * tens} + ${n * ones} = ${n * each}`, oneWay(n * each * 100, NOTES)],
  };
}

function priceRise(rng: Rng): Made {
  const thing = pick(rng, THINGS);
  const [full, up] = until(() => [int(rng, 5, 40) * 2, pick(rng, [5, 10, 15, 20, 25, 30, 40])] as const, ([f, u]) => payable(f * (100 + u), [2000, ...TILL]) && (f * u) % 10 === 0);
  const extra = (full * up) / 100;
  return { kind: 'coins', cents: Math.round((full + extra) * 100), purse: [2000, ...TILL], order: `The ${thing} was $${full}. The price has gone up by ${up}%. Count out the new price.`, hint: `10% of $${full} is ${dollars(full / 10)}.`, steps: [`${up}% of $${full} = ${dollars(extra)}`, `$${full} + ${dollars(extra)} = ${dollars(full + extra)}`] };
}

function gst(level: Level, rng: Rng): Made {
  const purse = [2000, ...TILL];
  if (level === 1) {
    const thing = pick(rng, THINGS);
    const full = until(() => int(rng, 3, 50) * 2, (f) => payable(f * 115, purse));
    const [ten, five] = [full / 10, full / 20];
    return { kind: 'coins', cents: full * 115, purse, order: `The ${thing} is $${full} before GST. GST is 15%. Count out the price with GST.`, hint: `10% of $${full} is ${dollars(ten)}. 5% is half of that.`, steps: [`15% of $${full} = ${dollars(ten)} + ${dollars(five)} = ${dollars(ten + five)}`, `$${full} + ${dollars(ten + five)} = ${dollars(full * 1.15)}`] };
  }
  const [saved, rate, years] = until(
    () => [int(rng, 2, level === 2 ? 20 : 8) * 50, pick(rng, level === 2 ? [2, 3, 4, 5, 10] : [10, 20]), level === 2 ? int(rng, 2, 5) : 2] as const,
    ([s, r, y]) => payable(interest(s, r, y, level === 3), purse),
  );
  const cents = interest(saved, rate, years, level === 3);
  const first = (saved * rate) / 100;
  if (level === 2) return { kind: 'coins', cents, purse, order: `You save $${saved}. The bank pays ${rate}% simple interest each year. Count out the interest for ${years} years.`, hint: `Find ${rate}% of $${saved} for 1 year first.`, steps: [`${rate}% of $${saved} = ${dollars(first)} each year`, `${years} × ${dollars(first)} = ${price(cents)}`] };
  const then = saved + first;
  return { kind: 'coins', cents, purse, order: `You save $${saved}. Each year the bank adds ${rate}% of what is there. Count out the interest for 2 years.`, hint: 'In the second year, the first interest earns interest too.', steps: [`Year 1: ${rate}% of $${saved} = ${dollars(first)}`, `Year 2: ${rate}% of ${dollars(then)} = ${dollars((then * rate) / 100)}`, `${dollars(first)} + ${dollars((then * rate) / 100)} = ${price(cents)}`] };
}

const interest = (saved: number, rate: number, years: number, compound: boolean): number => (compound ? Math.round(saved * ((100 + rate) ** 2 / 100 - 100)) : saved * rate * years);

function percent(level: Level, rng: Rng): Made {
  if (level === 4) return priceRise(rng);
  const thing = pick(rng, THINGS);
  const [full, off] = until(
    () => [int(rng, 2, 16) * (level === 1 ? 10 : 4), level === 1 ? pick(rng, [10, 50]) : level === 2 ? pick(rng, [20, 25, 75]) : pick(rng, [5, 15, 30, 35])] as const,
    ([f, o]) => Number.isInteger((f * o) / 100) && f <= 80 && f >= 12 && payable((f - (f * o) / 100) * 100, NOTES),
  );
  const saved = (full * off) / 100;
  const cost = full - saved;
  const how = off === 50 ? 'Half' : off === 25 ? 'A quarter' : `${off}%`;
  return { kind: 'coins', cents: cost * 100, purse: NOTES, order: `The ${thing} was $${full}. Today it is ${off}% off. Count out the new price.`, hint: off === 75 ? `Find a quarter of ${full}. That is the new price.` : off % 10 === 0 && off !== 50 ? `Find 10% of ${full} first.` : off === 5 || off === 15 || off === 35 ? `10% of ${full} is ${full / 10}. 5% is half of that.` : `${how} of ${full} comes off.`, steps: [`${off}% of $${full} = $${saved}`, `$${full} - $${saved} = $${cost}`] };
}

function ratio(level: Level, rng: Rng): Made {
  const good = pick(rng, GOODS);
  const purse = level === 1 ? NOTES : TILL;
  const [some, each, want] = until(
    () => [int(rng, 2, level === 1 ? 5 : 8), level === 1 ? int(rng, 1, 4) * 100 : level === 2 ? int(rng, 3, 9) * 10 : int(rng, 11, 19) * 10, int(rng, 3, level === 1 ? 9 : 11)] as const,
    ([s, e, w]) => s !== w && w % s !== 0 && payable(w * e, purse) && (level === 1 || e % 100 !== 0),
  );
  return { kind: 'coins', cents: want * each, purse, order: `${goods(some, good)} cost ${price(some * each)}. Count out the price of ${goods(want, good)}.`, hint: `Find the price of one ${good} first.`, steps: [`One ${good}: ${price(some * each)} ÷ ${some} = ${price(each)}`, `${want} × ${price(each)} = ${price(want * each)}`] };
}

const MAKERS: Record<MarketSkill, (level: Level, rng: Rng) => Made> = { count, sums, money, 'add-sub': addSub, times, decimals, percent, ratio, gst };

export const makeOrder = (skill: MarketSkill, level: Level, rng: Rng): Order => ({ skill, level, ...MAKERS[skill](level, rng) }) as Order;

export type Tray = (Good | number)[];

export function judgeOrder(order: Order, tray: Tray): Verdict {
  const yes = { correct: true, message: 'Perfect, thank you!' };
  if (order.kind === 'coins') {
    const has = tray.reduce<number>((sum, coin) => sum + (coin as number), 0);
    if (has === order.cents) return yes;
    return { correct: false, message: `The tray has ${price(has)}. That is too ${has > order.cents ? 'much' : 'little'}.` };
  }
  for (const good of GOODS) {
    const [has, want] = [tray.filter((t) => t === good).length, order.wants[good] ?? 0];
    if (has !== want) return { correct: false, message: want === 0 ? `They did not ask for ${good}s.` : `There ${has === 1 ? 'is' : 'are'} ${has === 0 ? `no ${good}s` : goods(has, good)}. They need ${has < want ? 'more' : 'fewer'}.` };
  }
  return yes;
}
