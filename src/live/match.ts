import { Cell } from '../engine/cell';
import type { Duo, FromPlayer, Mark, Player } from './protocol';

export const MARK_GAP = 125;

export type Winner = 'me' | 'friend' | 'both' | null;

export interface MatchView {
  friend: Mark | null;
  first: 'me' | 'friend' | null;
  gone: boolean;
}

export const START: Mark = { at: 0, x: 0, y: 0, n: 0, clean: 0, mended: 0, stars: 0, over: false };

export class Match {
  readonly view = new Cell<MatchView>({ friend: null, first: null, gone: false });
  private last: Mark | null = null;
  private sent = 0;

  constructor(
    readonly game: Duo,
    readonly seed: number,
    readonly friend: Player,
    private readonly send: (message: FromPlayer) => void,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  tell(mark: Mark): void {
    if (this.view.get().gone) return;
    const { last } = this;
    const news = !last || last.n !== mark.n || last.over !== mark.over;
    const moved = !last || Math.abs(last.at - mark.at) + Math.abs(last.x - mark.x) + Math.abs(last.y - mark.y) > 0.005 || last.stars !== mark.stars;
    if (!news && (!moved || this.clock() - this.sent < MARK_GAP)) return;
    this.last = mark;
    this.sent = this.clock();
    this.send({ t: 'mark', mark });
  }

  hear(mark: Mark): void {
    this.view.patch({ friend: mark });
  }

  finished(first: 'me' | 'friend'): void {
    this.view.patch({ first });
  }

  lose(): void {
    this.view.patch({ gone: true });
  }

  get waiting(): boolean {
    const { friend, first, gone } = this.view.get();
    return !gone && !(friend?.over && first);
  }
}
