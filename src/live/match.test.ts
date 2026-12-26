import { describe, expect, it } from 'vitest';
import { MARK_GAP, Match, START } from './match';
import type { FromPlayer, Player } from './protocol';

const friend: Player = { id: 2, name: 'Sunny Otter', who: 'lily', wear: {}, cat: 'tabby', place: 1, x: 0, z: 0, turn: 0 };

function start(): { match: Match; sent: FromPlayer[]; pass: (ms: number) => void } {
  let now = 0;
  const sent: FromPlayer[] = [];
  return { match: new Match('dash', 1, friend, (m) => void sent.push(m), () => now), sent, pass: (ms) => void (now += ms) };
}

describe('a match', () => {
  it('sends moves now and then, but a passed gate or a finish at once', () => {
    const { match, sent, pass } = start();
    match.tell(START);
    match.tell({ ...START, at: 1 });
    expect(sent).toHaveLength(1);
    match.tell({ ...START, at: 1, n: 1 });
    match.tell({ ...START, at: 1, n: 1, over: true });
    expect(sent).toHaveLength(3);
    pass(MARK_GAP);
    match.tell({ ...START, at: 1, n: 1, over: true });
    expect(sent).toHaveLength(3);
    match.tell({ ...START, at: 2, n: 1, over: true });
    expect(sent).toHaveLength(4);
  });

  it('waits until a friend has finished and the server says who was first, or they leave', () => {
    const { match, sent } = start();
    expect(match.waiting).toBe(true);
    match.hear({ ...START, over: true });
    expect(match.waiting).toBe(true);
    match.finished('friend');
    expect(match.waiting).toBe(false);
    const other = start().match;
    other.lose();
    expect(other.waiting).toBe(false);
    other.tell(START);
    expect(sent).toHaveLength(0);
  });
});
