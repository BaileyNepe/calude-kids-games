import * as THREE from 'three';
import { plant } from '../../art/nature';
import { ball, box, paint, solid } from '../../art/shape';
import { Cell } from '../../engine/cell';
import { clamp, damp, makeRng, range } from '../../engine/math';
import { sound } from '../../engine/sound';
import { disposeScene } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import { themeFor } from '../../island/themes';
import { START, type Match } from '../../live/match';
import { num } from '../../maths/rational';
import { Partner } from '../partner';
import { OTHER_COINS } from '../rounds';
import { PASTELS, Workshop, type Kit } from '../workshop';
import { BRIDGE_LEVELS, judgeGap, makeGap, type Gap, type Plank } from './gaps';

export const GAPS = 5;
export const TOGETHER = 6;
const MOUNTAIN = 4;
const WIDE = 7;
const LEDGE = 5.6;
const STEP = WIDE + LEDGE;
const DEEP = 3.4;
const STAND = LEDGE / 2 - 0.85;
const MEET = 0.75;
const [STRIDE, BACKWARDS] = [5.8, 3];
const CROSS_AFTER = 0.75;
const SLED = { x: -0.45, y: 0.5, z: -0.4 };
const SHORT_PLANK = 1.9;
const THICK = 0.17;
const INK = { color: '#2b2350', fill: '#ffffff' };

interface Board {
  id: number;
  mesh: THREE.Mesh;
  label: THREE.Sprite;
  size: THREE.Vector3;
  from: THREE.Vector3;
  to: THREE.Vector3;
  long: number;
  fromLong: number;
  toLong: number;
  wait: number;
  t: number;
  land: boolean;
}

function ledge(rng: () => number): THREE.Group {
  const group = new THREE.Group();
  const [rock, dark, snow] = [paint(0xa9b4dc), paint(0x8d97c6), paint(0xffffff, { roughness: 0.95 })];
  for (let i = 0; i < 4; i++) {
    const shrink = i * 0.34;
    group.add(solid(new THREE.CylinderGeometry(LEDGE / 2 - 0.12 - shrink, LEDGE / 2 - 0.46 - shrink, 2.7, 9), i % 2 ? dark : rock, 0, -1.6 - i * 2.6, 0));
    group.children.at(-1)!.scale.z = DEEP / LEDGE;
    group.children.at(-1)!.rotation.y = i * 0.4;
  }
  const top = solid(new THREE.CylinderGeometry(LEDGE / 2, LEDGE / 2 - 0.14, 0.5, 40), snow, 0, -0.25, 0);
  top.scale.z = DEEP / LEDGE;
  group.add(top);
  for (let i = 0; i < 17; i++) {
    const turn = (i / 16) * Math.PI;
    const long = range(rng, 0.35, 1);
    const spike = solid(new THREE.ConeGeometry(0.1, long, 8).rotateX(Math.PI), paint(0xdff3ff, { roughness: 0.2 }), Math.cos(turn) * (LEDGE / 2 - 0.12), -0.42 - long / 2, Math.sin(turn) * (DEEP / 2 - 0.08));
    group.add(spike);
  }
  return group;
}

function backdrop(gaps: number): THREE.Group {
  const rng = makeRng(8);
  const group = new THREE.Group();
  const long = STEP * gaps;
  const [low, high] = [new THREE.Color(0x9db0ec), new THREE.Color(0xffffff)];
  for (let i = 0; i < 17; i++) {
    const tall = range(rng, 15, 27);
    const shape = new THREE.ConeGeometry(range(rng, 11, 17), tall, 9, 7);
    const place = shape.getAttribute('position');
    const colors = new Float32Array(place.count * 3);
    const color = new THREE.Color();
    for (let v = 0; v < place.count; v++) {
      const h = place.getY(v) / tall + 0.5;
      place.setX(v, place.getX(v) + Math.sin(v * 7.3 + i) * 0.9 * (1 - h));
      color.lerpColors(low, high, THREE.MathUtils.smoothstep(h + Math.sin(v * 3.1) * 0.08, 0.42, 0.66)).toArray(colors, v * 3);
    }
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const peak = solid(shape.toNonIndexed(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }), range(rng, -22, long + 22), tall / 2 - 13, range(rng, -46, -24));
    peak.castShadow = peak.receiveShadow = false;
    peak.geometry.computeVertexNormals();
    shape.dispose();
    group.add(peak);
  }
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(400, 200).rotateX(-Math.PI / 2), paint(0xeef4ff, { roughness: 1 }));
  mist.position.y = -11.4;
  group.add(mist);
  return group;
}

function makeSled(): THREE.Group {
  const group = new THREE.Group();
  const [red, wood] = [paint(0xff5470), paint(0xf2c194)];
  for (const z of [-0.42, 0.42]) {
    group.add(solid(box(2.1, 0.07, 0.09), red, 0, 0.05, z));
    const nose = solid(new THREE.TorusGeometry(0.2, 0.042, 8, 16, Math.PI * 0.75).rotateZ(-Math.PI / 2), red, 1.05, 0.25, z);
    group.add(nose);
    for (const x of [-0.65, 0.65]) group.add(solid(box(0.08, 0.26, 0.08), red, x, 0.18, z));
  }
  group.add(solid(box(2, 0.08, 1.06), wood, 0, 0.34, 0));
  return group;
}

export class Bridge extends Workshop<Gap> {
  readonly picked = new Cell<number[]>([]);
  private readonly sled = makeSled();
  private boards: Board[] = [];
  private measure: { group: THREE.Group; label: THREE.Sprite } | null = null;
  private stage = 0;
  private built = false;
  private walk = STAND;
  private ledge = 0;
  private pull = 0;
  private eye = 0;
  readonly mine = new Cell(0);
  private laid = 0;
  private met = false;
  private alone = false;
  readonly match: Match | null;
  readonly friend: Partner | null;
  private friendLedge: number;
  private friendAt: number;

  constructor(kit: Kit) {
    super({ ...kit, theme: themeFor(MOUNTAIN) }, { rounds: kit.match ? TOGETHER : GAPS, levels: BRIDGE_LEVELS, make: makeGap, reach: 10, pause: 3 });
    this.match = kit.match ?? null;
    this.friend = kit.match ? new Partner(kit.match.friend) : null;
    this.friendLedge = this.total;
    this.friendAt = this.total * STEP - STAND;
    const rng = makeRng(21);
    for (let i = 0; i <= this.total; i++) {
      const one = ledge(rng);
      one.position.x = i * STEP;
      this.scene.add(one);
    }
    const pines = Array.from({ length: this.total + 1 }, (_, i) => ({ x: i * STEP - 1.75, z: -0.75, y: -0.05, turn: i, size: 0.4 + (i % 2) * 0.06, tint: 0xbfe4dc }));
    this.scene.add(backdrop(this.total), plant('CommonTree_3', pines), this.sled);
    if (this.friend) this.scene.add(this.friend.person.object, this.friend.cat.object);
    else this.scene.add(this.flag());
    this.begin(0);
    this.eye = this.shotAt();
  }

  private flag(): THREE.Group {
    const group = new THREE.Group();
    group.add(solid(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 10), 0xffffff, 0, 1.3, 0));
    const cloth = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.25, -0.36), new THREE.Vector2(0, -0.76)]);
    group.add(solid(new THREE.ExtrudeGeometry(cloth, { depth: 0.04, bevelEnabled: false }), 0xff5f9f, 0.04, 2.55, 0), solid(ball(0.1), 0xffd23e, 0, 2.66, 0));
    group.position.set(this.total * STEP + 0.5, 0, -0.5);
    return group;
  }

  private get theirs(): number {
    return this.match?.view.get().friend?.n ?? 0;
  }

  private get goal(): number {
    return this.ledge * STEP + (this.met && this.ledge === this.mine.get() ? -MEET : STAND);
  }

  protected override isLast(round: number): boolean {
    return round + 1 + this.theirs >= this.total;
  }

  protected override get played(): number {
    return this.match ? this.mine.get() : this.total;
  }

  private get left(): number {
    return this.stage * STEP + LEDGE / 2;
  }

  protected show(gap: Gap | null): void {
    this.stage = this.view.get().round;
    this.busy.set(false);
    this.built = false;
    this.picked.set([]);
    for (const { label } of this.boards) erase(label);
    this.boards = [];
    this.unmeasure();
    this.ledge = this.stage;
    this.walk = this.goal;
    this.pull = -Infinity;
    this.person.play('idle');
    this.cat.play('sit');
    if (!gap) return;
    this.measure = this.ruler(gap.gap.name);
    let from = this.left;
    gap.laid.forEach((plank, i) => {
      const long = this.scale(plank);
      this.boards.push(this.board(-1 - i, plank, 0x9fb0ff, new THREE.Vector3(from + long / 2, THICK / 2, 0), long));
      from += long;
    });
  }

  private scale(plank: Plank): number {
    const { puzzle } = this.view.get();
    return puzzle ? (num(plank.size) / num(puzzle.gap.size)) * WIDE : WIDE;
  }

  private unmeasure(): void {
    if (!this.measure) return;
    erase(this.measure.label);
    this.measure.group.removeFromParent();
    disposeScene(this.measure.group);
    this.measure = null;
  }

  private ruler(name: string): { group: THREE.Group; label: THREE.Sprite } {
    const group = new THREE.Group();
    const violet = new THREE.MeshBasicMaterial({ color: 0x8a6fd8, fog: false });
    const line = new THREE.Mesh(box(WIDE - 0.5, 0.075, 0.03), violet);
    group.add(line);
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 3).rotateZ((-side * Math.PI) / 2), violet);
      tip.position.x = side * (WIDE / 2 - 0.2);
      group.add(tip);
    }
    const label = writing(`${name} m`, 0.78, { ...INK, border: '#8a6fd8' });
    label.renderOrder = 4;
    label.position.z = 0.25;
    group.add(label);
    group.position.set(this.left + WIDE / 2, -0.86, 1.3);
    this.scene.add(group);
    return { group, label };
  }

  private board(id: number, plank: Plank, color: number, at: THREE.Vector3, long: number): Board {
    const mesh = solid(box(1, THICK, 1.5), color, at.x, at.y, at.z);
    mesh.scale.x = long;
    const label = writing(plank.name, 0.6, { ...INK, border: `#${color.toString(16).padStart(6, '0')}` });
    label.renderOrder = 4;
    this.scene.add(mesh, label);
    return { id, mesh, label, size: label.scale.clone(), from: at.clone(), to: at.clone(), long, fromLong: long, toLong: long, wait: 0, t: 1, land: false };
  }

  private send(board: Board, to: THREE.Vector3, long: number, wait = 0, land = false): void {
    Object.assign(board, { from: board.mesh.position.clone(), to, fromLong: board.long, toLong: long, wait, t: 0, land });
  }

  private pile(): void {
    this.picked.get().forEach((id, i) => {
      const board = this.boards.find((b) => b.id === id)!;
      this.send(board, new THREE.Vector3(this.stage * STEP + SLED.x, SLED.y + i * 0.36, SLED.z), SHORT_PLANK);
    });
  }

  toggle(i: number): void {
    const { puzzle } = this.view.get();
    const plank = puzzle?.planks[i];
    if (!plank || !this.working) return;
    const picked = this.picked.get();
    const has = picked.includes(i);
    if (has) {
      const board = this.boards.find((b) => b.id === i)!;
      erase(board.label);
      board.mesh.removeFromParent();
      board.mesh.geometry.dispose();
      this.boards = this.boards.filter((b) => b !== board);
    } else {
      this.boards.push(this.board(i, plank, PASTELS[i % PASTELS.length]!, new THREE.Vector3(this.stage * STEP + SLED.x, 3.6, SLED.z), SHORT_PLANK));
    }
    this.picked.set(has ? picked.filter((n) => n !== i) : [...picked, i]);
    this.built = false;
    this.pile();
    this.quiet();
    sound.play(has ? 'tap' : 'pop');
  }

  build(): void {
    const { puzzle } = this.view.get();
    const picked = this.picked.get();
    if (!puzzle || !this.working || !picked.length || this.built) return;
    this.busy.set(true);
    this.built = true;
    let from = this.left + puzzle.laid.reduce((sum, plank) => sum + this.scale(plank), 0);
    picked.forEach((id, i) => {
      const long = this.scale(puzzle.planks[id]!);
      const over = from + long > this.left + WIDE + 0.01;
      const high = over ? THICK * 1.5 + 0.02 * i : THICK / 2;
      this.send(this.boards.find((b) => b.id === id)!, new THREE.Vector3(from + long / 2, high, 0), long, i * 0.4, true);
      from += long;
    });
    this.later(picked.length * 0.4 + 0.5, () => {
      const verdict = judgeGap(puzzle, picked);
      if (!verdict.correct) {
        this.busy.set(false);
        this.person.play('think');
      }
      this.settle(verdict);
    });
  }

  protected override celebrate(last: boolean): void {
    super.celebrate(last);
    this.mine.set(this.mine.get() + 1);
    this.unmeasure();
    this.burst(new THREE.Vector3(this.left + WIDE / 2, 1, 0.4), 30, [0xffd23e, 0xffffff, 0x9fe0ff], 'star');
    if (!this.view.get().puzzle) {
      const mesh = solid(box(WIDE, THICK, 1.5), 0xffd76a, this.left + WIDE / 2, THICK / 2, 0);
      this.scene.add(mesh);
    }
    this.later(CROSS_AFTER, () => {
      this.person.play('run');
      this.cat.play('run');
      this.ledge = this.stage + 1;
    });
  }

  private layTheirs(): void {
    this.laid++;
    const ledge = this.total - this.laid;
    const at = new THREE.Vector3(ledge * STEP + STEP / 2, THICK / 2, 0);
    this.scene.add(solid(box(WIDE, THICK, 1.5), 0x7fdcd6, at.x, at.y, at.z));
    this.burst(at.clone().setY(1), 30, [0x7fdcd6, 0xffffff, 0x9fe0ff], 'star');
    sound.play('thud');
    this.friend!.person.play('cheer');
    this.later(CROSS_AFTER, () => {
      this.friendLedge = ledge;
      this.friend!.person.play('run');
      this.friend!.cat.play('run');
    });
  }

  private meet(): void {
    this.met = true;
    this.alone = this.match!.view.get().gone;
    this.party = 5;
    const { coins, phase } = this.view.get();
    this.view.patch({ coins: coins + this.laid * OTHER_COINS });
    if (phase !== 'work') return;
    this.unmeasure();
    for (const { mesh, label } of this.boards) {
      erase(label);
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.boards = [];
    this.person.play('walk');
    this.stopEarly(`You met ${this.friend!.name} in the middle!`);
  }

  private besideFriend(dt: number, on: (x: number) => number): void {
    const { match, friend } = this;
    if (!match || !friend) return;
    match.tell({ ...START, at: this.walk, n: this.mine.get(), clean: this.view.get().clean, over: this.met });
    while (this.laid < Math.min(this.theirs, this.total - this.mine.get())) this.layTheirs();
    if (!this.met && this.mine.get() + this.theirs >= this.total) this.meet();
    const goal = this.friendLedge * STEP + (this.met && this.friendLedge === this.total - this.laid ? MEET : -STAND);
    const gap = goal - this.friendAt;
    const moving = Math.abs(gap) > 0.001;
    this.friendAt += clamp(gap, -dt * STRIDE, dt * BACKWARDS);
    if (moving && Math.abs(goal - this.friendAt) <= 0.001) {
      friend.person.play(this.met ? 'cheer' : 'idle');
      friend.cat.play('sit');
    }
    const turn = !moving ? -0.75 : gap < 0 ? -Math.PI / 2 : Math.PI / 2;
    friend.person.object.position.set(this.friendAt, on(this.friendAt), 0.25);
    friend.person.object.rotation.y = damp(friend.person.object.rotation.y, turn, 9, dt);
    const pet = this.friendAt + (moving ? 1.25 : 0.75);
    friend.cat.object.position.set(pet, on(pet), moving ? 0.25 : 0.95);
    friend.cat.object.rotation.y = friend.person.object.rotation.y;
    friend.person.object.visible = friend.cat.object.visible = this.met ? !this.alone : !match.view.get().gone;
    friend.update(dt);
  }

  private shotAt(): number {
    const { phase, round } = this.view.get();
    if (this.met) return this.mine.get() * STEP;
    if (phase === 'work') return this.stage * STEP + STEP / 2 - (this.tall ? 0.5 : 1.35);
    return this.walk + (round + 1 === this.total ? -1.2 : 1.2);
  }

  protected act(dt: number): void {
    const gap = this.goal - this.walk;
    const moving = Math.abs(gap) > 0.001;
    this.walk += clamp(gap, -dt * BACKWARDS, dt * STRIDE);
    if (moving && Math.abs(this.goal - this.walk) <= 0.001) {
      this.person.play(this.met || this.view.get().phase === 'done' || this.view.get().round + 1 === this.total ? 'cheer' : 'idle');
      this.cat.play('sit');
    }
    const on = (x: number): number => {
      const from = x - Math.floor((x + LEDGE / 2) / STEP) * STEP;
      return from > LEDGE / 2 && from < STEP - LEDGE / 2 ? THICK : 0;
    };
    this.person.object.position.set(this.walk, on(this.walk), 0.25);
    this.person.object.rotation.y = damp(this.person.object.rotation.y, !moving ? 0.75 : gap < 0 ? -Math.PI / 2 : Math.PI / 2, 9, dt);
    this.pull = Math.max(this.pull, this.walk - STAND + SLED.x);
    this.sled.position.set(this.pull, on(this.pull), SLED.z);
    this.besideFriend(dt, on);
    this.heart.set(this.eye, 2, 0);
    const pet = this.walk - (moving ? 1.25 : 0.75);
    this.cat.object.position.set(damp(this.cat.object.position.x || pet, pet, 9, dt), 0, damp(this.cat.object.position.z, moving ? 0.25 : 0.95, 9, dt));
    this.cat.object.position.y = on(this.cat.object.position.x);
    this.cat.object.rotation.y = this.person.object.rotation.y;

    for (const board of this.boards) {
      if (board.t < 1 && (board.wait -= dt) <= 0) {
        board.t = Math.min(1, board.t + dt / 0.42);
        const t = 1 - (1 - board.t) ** 2;
        board.mesh.position.lerpVectors(board.from, board.to, t);
        board.mesh.position.y += Math.sin(t * Math.PI) * (board.land ? 1.4 : 0.2);
        board.long = THREE.MathUtils.lerp(board.fromLong, board.toLong, t);
        board.mesh.scale.x = board.long;
        if (board.t === 1 && board.land) {
          sound.play('thud');
          this.burst(board.mesh.position.clone(), 8, [0xffffff, 0xe6f4ff], 'puff', 0.5);
        }
      }
      const { x, y, z } = board.mesh.position;
      const onSled = board.id >= 0 && !this.built;
      board.label.position.set(x, y + (onSled ? 0 : 0.5), z + (onSled ? 0.9 : 0.4));
      board.label.scale.copy(board.size).multiplyScalar(onSled ? 0.4 / board.size.y : 1);
    }
    this.eye = damp(this.eye, this.shotAt(), 3.4, dt);
    this.light.sun.position.set(this.eye + 6, 14, 12);
    this.light.sun.target.position.set(this.eye, 0, 0);
    this.aim();
  }

  protected aim(): void {
    this.shoot({ at: new THREE.Vector3(this.eye, 0.35, 0), wide: STEP + (this.tall ? -2.2 : 0.6), high: 4.4, lean: 0.24 });
  }

  override dispose(): void {
    for (const { label } of this.boards) erase(label);
    this.unmeasure();
    this.friend?.dispose();
    super.dispose();
  }
}
