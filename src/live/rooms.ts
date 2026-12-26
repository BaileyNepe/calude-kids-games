import { Pairs } from './pairs';
import { readMessage, ROOM_SIZE, type FromServer, type Player } from './protocol';

const FIRST = ['Sunny', 'Sparkly', 'Brave', 'Speedy', 'Fluffy', 'Clever', 'Jolly', 'Cosmic', 'Bouncy', 'Lucky', 'Cheeky', 'Dreamy', 'Zippy', 'Golden', 'Minty', 'Starry'];
const SECOND = ['Otter', 'Panda', 'Fox', 'Koala', 'Kiwi', 'Bunny', 'Dolphin', 'Penguin', 'Tiger', 'Gecko', 'Puffin', 'Lynx', 'Seal', 'Owl', 'Hedgehog', 'Llama'];
const REFILL = 15;
const BURST = 45;

export interface Line {
  send(text: string): void;
  close(): void;
}

interface Room {
  place: number;
  guests: Set<Guest>;
}

export interface Guest {
  hear(text: string): void;
  leave(): void;
}

export class Rooms {
  private readonly rooms = new Set<Room>();
  private next = 1;
  readonly pairs: Pairs;

  constructor(
    private readonly clock: () => number = Date.now,
    private readonly rng: () => number = Math.random,
  ) {
    this.pairs = new Pairs(clock, rng);
  }

  get size(): number {
    return this.rooms.size;
  }

  join(line: Line): Guest {
    return new Visitor(line, this.next++, this, this.clock);
  }

  seat(guest: Visitor, place: number): Room {
    let room = [...this.rooms].find((r) => r.place === place && r.guests.size < ROOM_SIZE);
    if (!room) this.rooms.add((room = { place, guests: new Set() }));
    const taken = new Set([...room.guests].map((g) => (g as Visitor).name));
    while (!guest.name || taken.has(guest.name)) guest.name = `${this.pick(FIRST)} ${this.pick(SECOND)}`;
    room.guests.add(guest);
    return room;
  }

  empty(room: Room): void {
    if (room.guests.size === 0) this.rooms.delete(room);
  }

  tick(): void {
    this.pairs.tick();
    for (const { guests } of this.rooms) {
      const here = [...guests] as Visitor[];
      const moved = here.filter((g) => g.player && g.moved);
      if (!moved.length) continue;
      for (const g of here) {
        const list = moved.filter((m) => m.sees(g)).map(({ player: p }): [number, number, number, number] => [p!.id, p!.x, p!.z, p!.turn]);
        if (list.length) g.tell({ t: 'at', list });
      }
      for (const m of moved) m.moved = false;
    }
  }

  private pick(list: string[]): string {
    return list[Math.floor(this.rng() * list.length)]!;
  }
}

class Visitor implements Guest {
  name = '';
  player: Player | null = null;
  moved = false;
  private room: Room | null = null;
  private tokens = BURST;
  private last: number;

  constructor(
    private readonly line: Line,
    readonly id: number,
    private readonly rooms: Rooms,
    private readonly clock: () => number,
  ) {
    this.last = clock();
  }

  tell(message: FromServer): void {
    this.line.send(JSON.stringify(message));
  }

  sees(other: Visitor): boolean {
    return other !== this && !!this.player && !!other.player && this.player.house === other.player.house;
  }

  private others(): Visitor[] {
    return ([...(this.room?.guests ?? [])] as Visitor[]).filter((g) => this.sees(g));
  }

  private spread(message: FromServer): void {
    for (const g of this.others()) g.tell(message);
  }

  private tired(): boolean {
    const now = this.clock();
    this.tokens = Math.min(BURST, this.tokens + ((now - this.last) / 1000) * REFILL) - 1;
    this.last = now;
    return this.tokens < 0;
  }

  hear(text: string): void {
    if (this.tired()) return this.line.close();
    const said = readMessage(text);
    if (!said) return;
    const { pairs } = this.rooms;
    if (said.t === 'mark') return pairs.mark(this, said.mark);
    if (said.t === 'quit') return pairs.quit(this);
    if (said.t === 'hi') {
      pairs.quit(this);
      const { t: _, ...card } = said;
      if (this.player && this.player.house !== card.house) this.hide();
      if (this.room && this.room.place !== card.place) this.stepOut();
      this.room ??= this.rooms.seat(this, card.place);
      this.player = { ...card, id: this.id, name: this.name };
      this.tell({ t: 'room', me: { id: this.id, name: this.name }, all: this.others().map((g) => g.player!) });
      this.spread({ t: 'in', player: this.player });
      return;
    }
    if (!this.player) return;
    if (said.t === 'at') {
      Object.assign(this.player, { x: said.x, z: said.z, turn: said.turn });
      this.moved = true;
    } else if (said.t === 'do') this.spread({ t: 'do', id: this.id, act: said.act });
    else if (said.t === 'ask') pairs.ask(this, this.others().find((g) => g.id === said.id), said.game);
    else if (said.t === 'reply') pairs.reply(this, said.yes);
    else if (said.t === 'pet') {
      if (this.others().some((g) => g.player!.id === said.id)) this.spread({ t: 'pet', id: said.id, by: this.id });
    } else this.hide();
  }

  private hide(): void {
    if (!this.player) return;
    this.rooms.pairs.hide(this);
    this.spread({ t: 'out', id: this.id });
    this.player = null;
    this.moved = false;
  }

  leave(): void {
    this.rooms.pairs.leave(this);
    this.stepOut();
  }

  private stepOut(): void {
    this.hide();
    if (!this.room) return;
    this.room.guests.delete(this);
    this.rooms.empty(this.room);
    this.room = null;
  }
}
