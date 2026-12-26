import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { START } from './match';
import { ASK_LASTS, COOL_OFF } from './pairs';
import { MAX_MESSAGE, readMessage, type FromPlayer, type FromServer, type Mark } from './protocol';
import { Rooms } from './rooms';

const card = { t: 'hi' as const, who: 'lily', wear: {}, cat: 'tabby', place: 1, x: 1, z: 2, turn: 0, plays: true as const };

interface Kid {
  id: number;
  say(message: FromPlayer): void;
  heard(): FromServer[];
  leave(): void;
}

function island(): { come: (hello?: FromPlayer) => Kid; pass: (ms: number) => void } {
  let now = 0;
  const rooms = new Rooms(() => now, makeRng(3));
  return {
    pass: (ms) => {
      now += ms;
      rooms.tick();
    },
    come: (hello = card) => {
      let heard: FromServer[] = [];
      const guest = rooms.join({ send: (text) => void heard.push(JSON.parse(text) as FromServer), close: () => {} });
      const say = (message: FromPlayer): void => guest.hear(JSON.stringify(message));
      say(hello);
      const room = heard[0]!;
      return {
        id: room.t === 'room' ? room.me.id : 0,
        say,
        leave: () => guest.leave(),
        heard: () => {
          const all = heard;
          heard = [];
          return all;
        },
      };
    },
  };
}

function pair(): { a: Kid; b: Kid; pass: (ms: number) => void; come: () => Kid } {
  const { come, pass } = island();
  const [a, b] = [come(), come()];
  a.heard();
  b.heard();
  return { a, b, pass, come };
}

function playing(): ReturnType<typeof pair> {
  const all = pair();
  all.a.say({ t: 'ask', id: all.b.id, game: 'dash' });
  all.b.say({ t: 'reply', yes: true });
  all.a.heard();
  all.b.heard();
  return all;
}

const mark = (part: Partial<Mark> = {}): Mark => ({ ...START, ...part });

describe('match messages', () => {
  it('reads what the game sends and nothing else', () => {
    expect(readMessage(JSON.stringify({ t: 'ask', id: 2, game: 'dash', note: 'hello' }))).toEqual({ t: 'ask', id: 2, game: 'dash' });
    expect(readMessage(JSON.stringify({ t: 'mark', mark: { ...mark({ at: 1.23456, n: 2 }), note: 'hello' } }))).toEqual({ t: 'mark', mark: mark({ at: 1.23, n: 2 }) });
    const longest = JSON.stringify({ t: 'mark', mark: { at: -999.999999999999, x: -99.99999999999999, y: -99.99999999999999, n: 20, clean: 20, mended: 20, stars: 200, over: false } });
    expect(longest.length).toBeLessThan(MAX_MESSAGE);
  });

  it.each([
    [{ t: 'ask', id: 2, game: 'potion' }], [{ t: 'ask', id: '2', game: 'dash' }], [{ t: 'reply', yes: 'my name is' }], [{ t: 'mark' }],
    [{ t: 'mark', mark: mark({ at: 1e9 }) }], [{ t: 'mark', mark: mark({ n: 1.5 }) }], [{ t: 'mark', mark: mark({ stars: -1 }) }], [{ t: 'mark', mark: { ...mark(), over: 'yes' } }],
  ])('ignores %j', (message) => expect(readMessage(JSON.stringify(message))).toBeNull());
});

describe('asking someone to play', () => {
  it('starts the same match for both when they say yes', () => {
    const { a, b } = pair();
    a.say({ t: 'ask', id: b.id, game: 'bridge' });
    expect(b.heard()).toEqual([{ t: 'asked', id: a.id, game: 'bridge' }]);
    b.say({ t: 'reply', yes: true });
    const [mine, theirs] = [a.heard()[0]!, b.heard()[0]!];
    expect(mine).toMatchObject({ t: 'begin', game: 'bridge', friend: { id: b.id } });
    expect(theirs).toMatchObject({ t: 'begin', game: 'bridge', friend: { id: a.id } });
    expect(mine.t === 'begin' && theirs.t === 'begin' && mine.seed === theirs.seed).toBe(true);
  });

  it('starts when both ask each other for the same game at once', () => {
    const { a, b } = pair();
    a.say({ t: 'ask', id: b.id, game: 'dash' });
    b.say({ t: 'ask', id: a.id, game: 'dash' });
    expect(a.heard()).toMatchObject([{ t: 'begin' }]);
    expect(b.heard()).toMatchObject([{ t: 'asked' }, { t: 'begin' }]);
  });

  it('cannot be answered by the one who asked', () => {
    const { a, b } = pair();
    a.say({ t: 'ask', id: b.id, game: 'dash' });
    a.say({ t: 'reply', yes: true });
    expect(a.heard()).toEqual([]);
    b.say({ t: 'reply', yes: true });
    expect(a.heard()).toMatchObject([{ t: 'begin' }]);
  });

  it('gives a no some peace before the same player can ask again', () => {
    const { a, b, pass, come } = pair();
    const c = come();
    b.heard();
    a.heard();
    a.say({ t: 'ask', id: b.id, game: 'dash' });
    b.say({ t: 'reply', yes: false });
    expect(a.heard()).toEqual([{ t: 'unasked' }]);
    b.heard();
    a.say({ t: 'ask', id: b.id, game: 'bridge' });
    expect(a.heard()).toEqual([{ t: 'unasked' }]);
    expect(b.heard()).toEqual([]);
    c.say({ t: 'ask', id: b.id, game: 'dash' });
    expect(b.heard()).toMatchObject([{ t: 'asked', id: c.id }]);
    c.say({ t: 'reply', yes: false });
    expect(b.heard()).toEqual([{ t: 'unasked' }]);
    pass(COOL_OFF);
    a.say({ t: 'ask', id: b.id, game: 'bridge' });
    expect(b.heard()).toMatchObject([{ t: 'asked', id: a.id }]);
  });

  it('gives up when nobody answers, and lets them ask again', () => {
    const { a, b, pass } = pair();
    a.say({ t: 'ask', id: b.id, game: 'dash' });
    pass(ASK_LASTS - 1);
    expect(a.heard()).toEqual([]);
    pass(1);
    expect(a.heard()).toEqual([{ t: 'unasked' }]);
    expect(b.heard()).toEqual([{ t: 'asked', id: a.id, game: 'dash' }, { t: 'unasked' }]);
    a.say({ t: 'ask', id: b.id, game: 'dash' });
    expect(b.heard()).toMatchObject([{ t: 'asked' }]);
  });

  it('only reaches players who are here, free and happy to be asked', () => {
    const { come } = island();
    const a = come();
    const shy = come({ ...card, plays: undefined } as unknown as FromPlayer);
    const [b, c, away] = [come(), come(), come({ ...card, place: 2 })];
    b.say({ t: 'ask', id: c.id, game: 'dash' });
    for (const kid of [a, b, c, shy, away]) kid.heard();
    for (const id of [shy.id, b.id, c.id, away.id, a.id, 999]) a.say({ t: 'ask', id, game: 'dash' });
    expect(a.heard()).toEqual(Array(6).fill({ t: 'unasked' }));
    for (const kid of [b, c, shy, away]) expect(kid.heard()).toEqual([]);
  });

  it('takes back the invite when either of them walks off', () => {
    const { a, b } = pair();
    a.say({ t: 'ask', id: b.id, game: 'dash' });
    a.say({ t: 'away' });
    expect(b.heard()).toMatchObject([{ t: 'asked' }, { t: 'unasked' }, { t: 'out' }]);
    b.say({ t: 'reply', yes: true });
    expect(b.heard()).toEqual([]);
  });
});

describe('playing together', () => {
  it('keeps going after both leave the island, and passes on progress to the friend only', () => {
    const { a, b, come } = playing();
    const c = come();
    a.say({ t: 'away' });
    b.say({ t: 'away' });
    for (const kid of [a, b, c]) kid.heard();
    a.say({ t: 'mark', mark: mark({ at: 3, n: 1 }) });
    expect(b.heard()).toEqual([{ t: 'mark', mark: mark({ at: 3, n: 1 }) }]);
    expect(a.heard()).toEqual([]);
    expect(c.heard()).toEqual([]);
  });

  it('tells both the same winner of the line, whoever says it first', () => {
    const { a, b } = playing();
    b.say({ t: 'mark', mark: mark({ over: true }) });
    a.say({ t: 'mark', mark: mark({ over: true }) });
    const firsts = (kid: Kid): FromServer[] => kid.heard().filter((m) => m.t === 'first');
    expect(firsts(a)).toEqual([{ t: 'first', id: b.id }]);
    expect(firsts(b)).toEqual([{ t: 'first', id: b.id }]);
  });

  it.each([['quits', (k: Kid) => k.say({ t: 'quit' })], ['loses the connection', (k: Kid) => k.leave()], ['is back on the island', (k: Kid) => k.say(card)]])('lets the friend know once when a player %s', (_, go) => {
    const { a, b } = playing();
    a.say({ t: 'away' });
    b.say({ t: 'away' });
    a.heard();
    b.heard();
    go(a);
    a.say({ t: 'mark', mark: mark() });
    a.say({ t: 'quit' });
    expect(b.heard()).toEqual([{ t: 'gone' }]);
  });

  it('cannot be interrupted by another invite, and frees both after', () => {
    const { a, b, come } = playing();
    const c = come();
    for (const kid of [a, b, c]) kid.heard();
    c.say({ t: 'ask', id: a.id, game: 'dash' });
    expect(c.heard()).toEqual([{ t: 'unasked' }]);
    expect(a.heard()).toEqual([]);
    b.say({ t: 'quit' });
    c.say({ t: 'ask', id: a.id, game: 'dash' });
    expect(a.heard()).toMatchObject([{ t: 'gone' }, { t: 'asked', id: c.id }]);
  });
});
