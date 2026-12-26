import type { Duo, FromServer, Mark, Player } from './protocol';

export const ASK_LASTS = 20_000;
export const COOL_OFF = 60_000;

export interface Side {
  readonly id: number;
  readonly player: Player | null;
  tell(message: FromServer): void;
}

interface Ask {
  from: Side;
  to: Side;
  game: Duo;
  until: number;
}

interface Match {
  sides: readonly [Side, Side];
  first: number | null;
}

export class Pairs {
  private readonly asks = new Map<Side, Ask>();
  private readonly matches = new Map<Side, Match>();
  private readonly refused = new Map<Side, Map<number, number>>();

  constructor(
    private readonly clock: () => number,
    private readonly rng: () => number,
  ) {}

  ask(from: Side, to: Side | undefined, game: Duo): void {
    if (this.matches.has(from)) return;
    const held = this.asks.get(from);
    if (held) {
      if (held.from === to && held.game === game) this.reply(from, true);
      return;
    }
    const cooling = to && (this.refused.get(from)?.get(to.id) ?? 0) > this.clock();
    if (!to?.player?.plays || cooling || this.asks.has(to) || this.matches.has(to)) return from.tell({ t: 'unasked' });
    const ask: Ask = { from, to, game, until: this.clock() + ASK_LASTS };
    this.asks.set(from, ask).set(to, ask);
    to.tell({ t: 'asked', id: from.id, game });
  }

  reply(side: Side, yes: boolean): void {
    const ask = this.asks.get(side);
    if (!ask || (yes && side === ask.from)) return;
    if (yes) return this.begin(ask);
    this.drop(ask);
    if (side === ask.from) return ask.to.tell({ t: 'unasked' });
    this.refused.set(ask.from, (this.refused.get(ask.from) ?? new Map<number, number>()).set(ask.to.id, this.clock() + COOL_OFF));
    ask.from.tell({ t: 'unasked' });
  }

  mark(side: Side, mark: Mark): void {
    const match = this.matches.get(side);
    if (!match) return;
    this.friendOf(match, side).tell({ t: 'mark', mark });
    if (!mark.over || match.first !== null) return;
    match.first = side.id;
    for (const one of match.sides) one.tell({ t: 'first', id: side.id });
  }

  quit(side: Side): void {
    const match = this.matches.get(side);
    if (!match) return;
    for (const one of match.sides) this.matches.delete(one);
    this.friendOf(match, side).tell({ t: 'gone' });
  }

  hide(side: Side): void {
    const ask = this.asks.get(side);
    if (!ask) return;
    this.drop(ask);
    (ask.from === side ? ask.to : ask.from).tell({ t: 'unasked' });
  }

  leave(side: Side): void {
    this.hide(side);
    this.quit(side);
    this.refused.delete(side);
  }

  tick(): void {
    const now = this.clock();
    for (const ask of new Set(this.asks.values())) {
      if (ask.until > now) continue;
      this.drop(ask);
      ask.from.tell({ t: 'unasked' });
      ask.to.tell({ t: 'unasked' });
    }
  }

  private begin(ask: Ask): void {
    this.drop(ask);
    const { from, to, game } = ask;
    if (!from.player || !to.player) return;
    const match: Match = { sides: [from, to], first: null };
    this.matches.set(from, match).set(to, match);
    const seed = Math.floor(this.rng() * 2 ** 31);
    from.tell({ t: 'begin', game, seed, friend: to.player });
    to.tell({ t: 'begin', game, seed, friend: from.player });
  }

  private drop(ask: Ask): void {
    this.asks.delete(ask.from);
    this.asks.delete(ask.to);
  }

  private friendOf({ sides: [a, b] }: Match, side: Side): Side {
    return a === side ? b : a;
  }
}
