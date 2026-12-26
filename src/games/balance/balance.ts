import * as THREE from 'three';
import { makeMeadow } from '../../art/meadow';
import { Scales } from '../../art/scales';
import { box, paint, softBox, solid, tube } from '../../art/shape';
import { makeTemple } from '../../art/stones';
import { Cell } from '../../engine/cell';
import { damp } from '../../engine/math';
import { sound } from '../../engine/sound';
import { disposeScene } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import { PASTELS, Workshop, type Kit } from '../workshop';
import { BALANCE_SKILLS, judgeLoad, makeLoad, MOST_WEIGHTS, type Load, type Side } from './loads';

export const LOADS = 5;
const ROW = 0.42;
const ROOM = 1.5;
const FLOOR = 0.34;
const PINK = 0xff8fbf;

export interface Tried {
  box: number;
  added: number[];
}

interface Item {
  name: string;
  color: number;
  wide: number;
  gift: boolean;
  added: boolean;
}

interface Piece {
  object: THREE.Group;
  label: THREE.Sprite;
  drop: number;
}

const width = (name: string): number => Math.min(ROOM, Math.max(0.46, 0.2 + name.length * 0.125));

function rows(items: Item[]): Item[][] {
  const out: Item[][] = [];
  let used = ROOM;
  for (const item of items) {
    if (used + item.wide > ROOM + 0.001) {
      out.push([]);
      used = 0;
    }
    out.at(-1)!.push(item);
    used += item.wide + 0.03;
  }
  return out;
}

function makeGift(wide: number): THREE.Group {
  const group = new THREE.Group();
  const [wrap, band] = [paint(PINK, { roughness: 0.6 }), paint(0xffe066, { roughness: 0.4 })];
  group.add(solid(softBox(wide, ROW - 0.04, 0.42, 0.05), wrap), solid(box(0.09, ROW - 0.03, 0.43), band));
  return group;
}

export class Balance extends Workshop<Load> {
  readonly tried = new Cell<Tried>({ box: 0, added: [] });
  private readonly scales = new Scales({ tall: 3.35, arm: 1.95, rope: 2.25, dish: 0.98 });
  private readonly props: THREE.Mesh[] = [];
  private pieces: [Piece[], Piece[]] = [[], []];
  private held = 1;
  private loose = false;

  constructor(kit: Kit) {
    super(kit, { rounds: LOADS, skills: BALANCE_SKILLS, make: makeLoad, reach: 8, pause: 2.4 });
    const temple = makeTemple(6.6, 3.4, 4.3);
    this.scales.object.position.set(0, FLOOR, 0.1);
    const stone = paint(0xf4d49a);
    for (const pan of [-1, 1]) {
      const prop = solid(tube(0.34, 1), stone, pan * 1.95, 0, 0.1);
      this.props.push(prop);
      this.scene.add(prop);
    }
    this.person.object.position.set(-4.3, 0, 1.6);
    this.person.object.rotation.y = 0.6;
    this.cat.object.position.set(4.1, 0, 1.7);
    this.cat.object.rotation.y = -0.6;
    this.scene.add(makeMeadow(kit.theme, 5.4, 11), temple, this.scales.object);
    this.begin(0);
  }

  protected show(load: Load | null): void {
    this.busy.set(false);
    this.pin();
    this.tried.set({ box: 0, added: [] });
    this.person.play('idle');
    this.cat.play('sit');
    this.heart.set(0, 2.6, 0.5);
    if (load) {
      this.stack(0, load.left);
      this.stack(1, load.right);
    } else [0, 1].forEach((i) => this.empty(i));
  }

  private pin(): void {
    this.loose = false;
    this.scales.goal = 0;
  }

  private empty(i: number): void {
    for (const { object, label } of this.pieces[i]!) {
      erase(label);
      object.removeFromParent();
      disposeScene(object);
    }
    this.pieces[i] = [];
  }

  private stack(i: number, side: Side, added: number[] = [], falling = 2.4): void {
    const kept = this.pieces[i]!.length;
    this.empty(i);
    const { box: value } = this.tried.get();
    const letter = this.view.get().puzzle?.order.includes('box n') ? 'n' : '?';
    const items: Item[] = [
      ...side.weights.map(({ name }, n) => ({ name, color: PASTELS[(n + i * 2 + 1) % PASTELS.length]!, wide: width(name), gift: false, added: false })),
      ...Array.from({ length: side.boxes }, () => ({ name: value ? `${value}` : letter, color: PINK, wide: 0.48, gift: true, added: false })),
      ...added.map((n) => ({ name: `${n}`, color: 0xffd76a, wide: width(`${n}`), gift: false, added: true })),
    ].sort((a, b) => Number(a.added) - Number(b.added));
    const pan = this.scales.pans[i]!;
    let count = 0;
    rows(items).forEach((row, r) => {
      const all = row.reduce((sum, item) => sum + item.wide, 0) + (row.length - 1) * 0.03;
      let x = -all / 2;
      for (const item of row) {
        const object = item.gift ? makeGift(item.wide) : new THREE.Group();
        if (!item.gift) object.add(solid(softBox(item.wide, ROW - 0.03, 0.42, 0.07), paint(item.color, { roughness: 0.55 })));
        const label = writing(item.name, 0.34, item.gift ? { color: '#2b2350', fill: '#ffffff', border: '#ff5f9f' } : { color: '#2b2350', edge: '#ffffff' });
        label.renderOrder = 4;
        label.position.set(0, 0, 0.26);
        const room = item.wide * 0.94;
        if (label.scale.x > room) label.scale.multiplyScalar(room / label.scale.x);
        object.add(label);
        const drop = count >= kept || kept === 0 ? falling : 0;
        object.position.set(x + item.wide / 2, this.scales.dish + 0.02 + ROW * (r + 0.5) + drop, 0.04);
        x += item.wide + 0.03;
        pan.add(object);
        this.pieces[i]!.push({ object, label, drop });
        count++;
      }
    });
  }

  private change(tried: Tried): void {
    this.tried.set(tried);
    this.pin();
    this.quiet();
  }

  add(size: number): void {
    const { puzzle } = this.view.get();
    const { box: value, added } = this.tried.get();
    if (!puzzle || !this.working || puzzle.kind !== 'add' || added.length >= MOST_WEIGHTS) return;
    this.change({ box: value, added: [...added, size] });
    this.stack(1, puzzle.right, this.tried.get().added, 1);
    sound.play('thud');
  }

  undo(all = false): void {
    const { puzzle } = this.view.get();
    const { box: value, added } = this.tried.get();
    if (!puzzle || !this.working || !added.length) return;
    this.change({ box: value, added: all ? [] : added.slice(0, -1) });
    this.stack(1, puzzle.right, this.tried.get().added, 0);
    sound.play('tap');
  }

  guess(value: number): void {
    const { puzzle } = this.view.get();
    if (!puzzle || !this.working || puzzle.kind !== 'solve') return;
    this.change({ box: THREE.MathUtils.clamp(value, 0, puzzle.most), added: [] });
    this.stack(0, puzzle.left, [], 0);
    this.stack(1, puzzle.right, [], 0);
    sound.play('pop');
  }

  letGo(): void {
    const { puzzle } = this.view.get();
    if (!puzzle || !this.working || this.loose) return;
    const verdict = judgeLoad(puzzle, this.tried.get());
    this.busy.set(true);
    this.loose = true;
    sound.play('claw');
    this.later(0.3, () => {
      if (verdict.tip) this.scales.goal = Math.sign(verdict.tip) * (0.16 + 0.16 * Math.min(1, Math.abs(verdict.tip) / 12));
      else this.scales.nudge(0.35);
    });
    this.later(verdict.correct ? 0.9 : 1.1, () => {
      if (!verdict.correct) {
        this.busy.set(false);
        this.person.play('think');
      }
      this.settle(verdict);
    });
  }

  protected override celebrate(last: boolean): void {
    super.celebrate(last);
    this.burst(new THREE.Vector3(0, 3.4, 1), 34, [0xffd23e, 0xffffff, 0xff8fc4], 'star');
  }

  protected act(dt: number): void {
    this.held = damp(this.held, this.loose ? 0 : 1, this.loose ? 14 : 8, dt);
    this.scales.update(dt);
    const top = FLOOR + this.scales.tall + this.scales.dish - 0.1;
    for (const prop of this.props) {
      prop.scale.y = Math.max(0.01, (top - FLOOR) * this.held);
      prop.position.y = FLOOR + prop.scale.y / 2;
    }
    for (const side of this.pieces) for (const piece of side) {
      if (piece.drop <= 0) continue;
      const before = piece.drop;
      piece.drop = Math.max(0, piece.drop - dt * (3 + (2.6 - piece.drop) * 5));
      piece.object.position.y += piece.drop - before;
    }
  }

  protected aim(): void {
    this.shoot({ at: new THREE.Vector3(0, 2.35, 0), wide: this.tall ? 6.4 : 10, high: 4.7, lean: 0.1 });
  }

  override dispose(): void {
    for (const side of this.pieces) for (const { label } of side) erase(label);
    super.dispose();
  }
}
