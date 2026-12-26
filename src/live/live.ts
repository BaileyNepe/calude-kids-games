import { Cell } from '../engine/cell';
import { Match } from './match';
import { LIVE_PATH, type Card, type Duo, type FromPlayer, type FromServer, type Player, type Spot } from './protocol';

export interface LiveView {
  me: string | null;
  others: number;
}

export interface Watcher {
  room(all: Player[]): void;
  arrive(player: Player): void;
  depart(id: number): void;
  move(id: number, spot: Spot): void;
  act(id: number, act: string): void;
  pet(id: number, by: number): void;
  busy(name: string): void;
}

export interface Invite {
  way: 'out' | 'in';
  id: number;
  name: string;
  game: Duo;
}

const SEND_GAP = 125;

function address(): string | null {
  const set = import.meta.env.VITE_LIVE_URL as string | undefined;
  if (set) return set;
  const { protocol, host } = window.location;
  return protocol === 'http:' || protocol === 'https:' ? `${protocol === 'https:' ? 'wss' : 'ws'}://${host}${LIVE_PATH}` : null;
}

export class Live {
  readonly view = new Cell<LiveView>({ me: null, others: 0 });
  readonly invite = new Cell<Invite | null>(null);
  readonly players = new Map<number, Player>();
  onBegin: ((match: Match) => void) | null = null;
  match: Match | null = null;
  myId = 0;
  private readonly url = address();
  private socket: WebSocket | null = null;
  private card: Card | null = null;
  private watcher: Watcher | null = null;
  private retry = 0;
  private tries = 0;
  private sent = 0;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (!this.card) return;
      if (document.hidden) this.say({ t: 'away' });
      else this.greet();
    });
    window.addEventListener('online', () => this.card && this.greet());
  }

  enter(card: Card, watcher: Watcher): void {
    this.card = card;
    this.watcher = watcher;
    this.greet();
  }

  leave(): void {
    this.card = this.watcher = null;
    this.invite.set(null);
    clearTimeout(this.retry);
    this.say({ t: 'away' });
    this.forget();
  }

  stop(): void {
    this.part();
    this.leave();
    const { socket } = this;
    this.socket = null;
    socket?.close();
  }

  at(spot: Spot): void {
    if (!this.card) return;
    const now = performance.now();
    const { x, z, turn } = this.card;
    const still = Math.hypot(spot.x - x, spot.z - z) < 0.02 && Math.abs(spot.turn - turn) < 0.05;
    if (still || now - this.sent < SEND_GAP) return;
    this.sent = now;
    Object.assign(this.card, spot);
    this.say({ t: 'at', ...spot });
  }

  act(act: string): void {
    if (this.card) this.say({ t: 'do', act });
  }

  pet(id: number): void {
    if (this.card) this.say({ t: 'pet', id });
  }

  ask(id: number, game: Duo): void {
    const name = this.players.get(id)?.name;
    if (!this.card || !name || this.invite.get()) return;
    this.invite.set({ way: 'out', id, name, game });
    this.say({ t: 'ask', id, game });
  }

  reply(yes: boolean): void {
    const invite = this.invite.get();
    if (!invite) return;
    this.say({ t: 'reply', yes });
    if (!yes) this.invite.set(null);
  }

  part(): void {
    if (!this.match) return;
    this.match = null;
    this.say({ t: 'quit' });
  }

  private say(message: FromPlayer): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  private greet(): void {
    if (!this.card || document.hidden) return;
    if (this.socket?.readyState === WebSocket.OPEN) return this.say({ t: 'hi', ...this.card });
    if (this.socket || !this.url || !navigator.onLine) return;
    clearTimeout(this.retry);
    const socket = new WebSocket(this.url);
    this.socket = socket;
    socket.onopen = () => {
      this.tries = 0;
      this.greet();
    };
    socket.onmessage = ({ data }) => this.socket === socket && this.hear(JSON.parse(data as string) as FromServer);
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.match?.lose();
      this.match = null;
      this.invite.set(null);
      this.forget();
      this.watcher?.room([]);
      this.retry = window.setTimeout(() => this.greet(), Math.min(60_000, 2000 * 2 ** this.tries++));
    };
  }

  private forget(): void {
    this.players.clear();
    this.view.set({ me: null, others: 0 });
  }

  private pairUp(message: FromServer): boolean {
    if (message.t === 'mark') this.match?.hear(message.mark);
    else if (message.t === 'first') this.match?.finished(message.id === this.myId ? 'me' : 'friend');
    else if (message.t === 'gone') {
      this.match?.lose();
      this.match = null;
    } else if (message.t === 'begin') {
      this.invite.set(null);
      this.match = new Match(message.game, message.seed, message.friend, (said) => this.say(said));
      this.onBegin?.(this.match);
    } else if (message.t === 'asked') {
      const name = this.players.get(message.id)?.name;
      if (name) this.invite.set({ way: 'in', id: message.id, name, game: message.game });
    } else if (message.t === 'unasked') {
      const invite = this.invite.get();
      this.invite.set(null);
      if (invite?.way === 'out') this.watcher?.busy(invite.name);
    } else return false;
    return true;
  }

  private hear(message: FromServer): void {
    if (this.pairUp(message) || !this.watcher) return;
    if (message.t === 'room') {
      this.myId = message.me.id;
      this.players.clear();
      for (const p of message.all) this.players.set(p.id, p);
      this.view.patch({ me: message.me.name });
      this.watcher.room(message.all);
    } else if (message.t === 'in') {
      this.players.set(message.player.id, message.player);
      this.watcher.arrive(message.player);
    } else if (message.t === 'out') {
      this.players.delete(message.id);
      this.watcher.depart(message.id);
    } else if (message.t === 'at') for (const [id, x, z, turn] of message.list) this.watcher.move(id, { x, z, turn });
    else if (message.t === 'do') this.watcher.act(message.id, message.act);
    else if (message.t === 'pet') this.watcher.pet(message.id, message.by);
    if (this.view.get().others !== this.players.size) this.view.patch({ others: this.players.size });
  }
}
