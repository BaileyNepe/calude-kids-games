import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { ACTS, readMessage, ROOM_SIZE, type FromServer } from './protocol';
import { Rooms, type Guest } from './rooms';

const card = { t: 'hi', who: 'lily', wear: { top: 'top-hearts' }, cat: 'tabby', place: 1, x: 1, z: 2, turn: 0 };

function house(): { rooms: Rooms; come: (hello?: object) => { guest: Guest; heard: FromServer[]; closed: () => boolean }; wait: (ms: number) => void } {
  let now = 0;
  const rooms = new Rooms(() => now, makeRng(3));
  return {
    rooms,
    wait: (ms) => void (now += ms),
    come: (hello = card) => {
      const heard: FromServer[] = [];
      let shut = false;
      const guest = rooms.join({ send: (text) => void heard.push(JSON.parse(text) as FromServer), close: () => (shut = true) });
      guest.hear(JSON.stringify(hello));
      return { guest, heard, closed: () => shut };
    },
  };
}

describe('messages from players', () => {
  it('keeps only what is on the lists', () => {
    expect(readMessage(JSON.stringify({ ...card, name: 'Real Name', note: 'call me', wear: { top: 'top-hearts', head: 'rude words' } }))).toEqual({ ...card, wear: { top: 'top-hearts' } });
  });

  it('passes on what a cat has found and drops anything made up', () => {
    const outfit = { head: 'daisy-crown', neck: 'sun-hat', back: 'rude words', hat: 'daisy-crown' };
    expect(readMessage(JSON.stringify({ ...card, outfit }))).toEqual({ ...card, outfit: { head: 'daisy-crown' } });
    expect(readMessage(JSON.stringify({ ...card, outfit: 'daisy-crown' }))).toEqual(card);
  });

  it('only knows the islands in the game', () => {
    for (const place of [0, 16, 1.5, '2']) expect(readMessage(JSON.stringify({ ...card, place }))).toBeNull();
    expect(readMessage(JSON.stringify({ ...card, place: 15 }))).toMatchObject({ place: 15 });
  });

  it.each([
    ['not json'], ['null'], ['[]'], ['{"t":"say","text":"hello"}'], ['{"t":"do","act":"hello there"}'], ['{"t":"pet","id":"1"}'],
    [JSON.stringify({ ...card, who: 'nobody' })], [JSON.stringify({ ...card, cat: 'my phone number' })], [JSON.stringify({ ...card, x: 1e9 })], [JSON.stringify({ ...card, house: 'my address' })], ['{"t":"at","x":null,"z":0,"turn":0}'],
  ])('ignores %s', (text) => expect(readMessage(text)).toBeNull());

  it('accepts every emote and dance', () => {
    for (const { id } of ACTS) expect(readMessage(JSON.stringify({ t: 'do', act: id }))).toEqual({ t: 'do', act: id });
  });
});

describe('rooms', () => {
  it('introduces players to each other with names the game picked', () => {
    const { come } = house();
    const a = come();
    const b = come();
    expect(a.heard[0]).toMatchObject({ t: 'room', all: [] });
    expect(b.heard[0]).toMatchObject({ t: 'room', all: [{ who: 'lily', x: 1, z: 2 }] });
    expect(a.heard[1]).toMatchObject({ t: 'in', player: { cat: 'tabby', wear: { top: 'top-hearts' } } });
    const hello = b.heard[0]!;
    const names = hello.t === 'room' ? [hello.me.name, hello.all[0]!.name] : [];
    expect(new Set(names).size).toBe(2);
    for (const name of names) expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
  });

  it('passes on moves in one batch, dances at once, and never echoes them', () => {
    const { rooms, come } = house();
    const [a, b] = [come(), come()];
    a.heard.length = b.heard.length = 0;
    a.guest.hear('{"t":"at","x":3,"z":4,"turn":1}');
    a.guest.hear('{"t":"at","x":5,"z":4,"turn":1}');
    rooms.tick();
    rooms.tick();
    a.guest.hear('{"t":"do","act":"robot"}');
    expect(b.heard).toEqual([{ t: 'at', list: [[1, 5, 4, 1]] }, { t: 'do', id: 1, act: 'robot' }]);
    expect(a.heard).toEqual([]);
  });

  it('only pets cats that are here', () => {
    const { come } = house();
    const [a, b] = [come(), come()];
    a.heard.length = 0;
    b.guest.hear('{"t":"pet","id":99}');
    b.guest.hear('{"t":"pet","id":1}');
    expect(a.heard).toEqual([{ t: 'pet', id: 1, by: 2 }]);
  });

  it('hides players who are in a game and forgets players who leave', () => {
    const { rooms, come } = house();
    const [a, b] = [come(), come()];
    b.guest.hear('{"t":"away"}');
    expect(a.heard.at(-1)).toEqual({ t: 'out', id: 2 });
    const before = b.heard.length;
    a.guest.hear('{"t":"do","act":"wave"}');
    expect(b.heard.length).toBe(before);
    b.guest.hear(JSON.stringify(card));
    expect(a.heard.at(-1)).toMatchObject({ t: 'in', player: { id: 2 } });
    a.guest.leave();
    b.guest.leave();
    b.guest.leave();
    expect(rooms.size).toBe(0);
  });

  it('opens a new room when one is full', () => {
    const { rooms, come } = house();
    for (let i = 0; i < ROOM_SIZE; i++) come();
    expect(rooms.size).toBe(1);
    const last = come();
    expect(rooms.size).toBe(2);
    expect(last.heard[0]).toMatchObject({ all: [] });
  });

  it('hangs up on anyone sending far too much, but not on normal play', () => {
    const { come, wait } = house();
    const [good, bad] = [come(), come()];
    for (let i = 0; i < 300; i++) {
      wait(110);
      good.guest.hear('{"t":"at","x":0,"z":0,"turn":0}');
    }
    for (let i = 0; i < 60; i++) bad.guest.hear('{"t":"do","act":"wave"}');
    expect(good.closed()).toBe(false);
    expect(bad.closed()).toBe(true);
  });

  it('shows you only the players in the same house', () => {
    const { rooms, come } = house();
    const [a, b] = [come(), come()];
    a.heard.length = b.heard.length = 0;
    b.guest.hear(JSON.stringify({ ...card, house: 'cathouse' }));
    expect(a.heard).toEqual([{ t: 'out', id: 2 }]);
    expect(b.heard).toMatchObject([{ t: 'room', all: [] }]);
    a.guest.hear('{"t":"at","x":3,"z":4,"turn":1}');
    a.guest.hear('{"t":"do","act":"wave"}');
    rooms.tick();
    expect(b.heard).toHaveLength(1);
    a.guest.hear(JSON.stringify({ ...card, house: 'cathouse' }));
    expect(b.heard[1]).toMatchObject({ t: 'in', player: { id: 1, house: 'cathouse' } });
    expect(a.heard.at(-1)).toMatchObject({ t: 'room', all: [{ id: 2 }] });
  });

  it('shows you only the players on the same island', () => {
    const { rooms, come } = house();
    const [a, b, c] = [come(), come({ ...card, place: 4 }), come({ ...card, place: 4 })];
    expect(a.heard).toMatchObject([{ t: 'room', all: [] }]);
    expect(c.heard[0]).toMatchObject({ t: 'room', all: [{ id: 2 }] });
    expect(rooms.size).toBe(2);
    a.heard.length = b.heard.length = 0;
    a.guest.hear(JSON.stringify({ ...card, place: 4 }));
    expect(a.heard).toMatchObject([{ t: 'room', all: [{ id: 2 }, { id: 3 }] }]);
    expect(b.heard).toMatchObject([{ t: 'in', player: { id: 1 } }]);
    expect(rooms.size).toBe(1);
  });
});
