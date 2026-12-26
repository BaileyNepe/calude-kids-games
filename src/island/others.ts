import * as THREE from 'three';
import { LOOKS } from '../art/looks';
import { Person } from '../art/people';
import { dressed } from '../art/wear';
import { clamp, damp, dampAngle } from '../engine/math';
import { erase, writing } from '../engine/writing';
import type { Player, Spot } from '../live/protocol';
import { getCat } from '../save/cats';
import { Acting } from './acting';
import type { Floor } from './land';
import { Stroller } from './stroller';

class Visitor {
  readonly person: Person;
  readonly stroller: Stroller;
  readonly acting: Acting;
  readonly at: THREE.Vector3;
  private readonly tag: THREE.Sprite;
  private turn: number;
  private pace = 0;

  constructor(
    readonly player: Player,
    readonly goal: Spot,
    private readonly floor: Floor,
  ) {
    const { x, z, turn } = goal;
    this.person = new Person(dressed(LOOKS.find((l) => l.id === player.who)!, player.wear));
    this.acting = new Acting(this.person);
    this.at = new THREE.Vector3(x, floor.height(x, z), z);
    this.turn = turn;
    this.stroller = new Stroller({ ...getCat(player.cat)!, outfit: player.outfit }, floor, x - 0.7, z - 0.7, 0);
    this.tag = writing(player.name, 0.21);
    this.tag.center.set(0.5, 0);
    this.tag.position.y = 1.95;
    this.tag.renderOrder = 7;
    this.person.object.add(this.tag);
  }

  update(dt: number): void {
    const [dx, dz] = [this.goal.x - this.at.x, this.goal.z - this.at.z];
    const gap = Math.hypot(dx, dz);
    if (gap > 9) this.at.set(this.goal.x, 0, this.goal.z);
    const step = gap > 9 ? 0 : Math.min(gap, clamp(gap * 5, 0.6, 7) * dt);
    if (step > 0.0005) {
      this.at.x += (dx / gap) * step;
      this.at.z += (dz / gap) * step;
    }
    this.pace = damp(this.pace, step / Math.max(dt, 0.001), 12, dt);
    const walking = this.pace > 0.45;
    const y = this.floor.height(this.at.x, this.at.z);
    this.at.y = gap > 9 ? y : damp(this.at.y, y, 16, dt);
    this.turn = dampAngle(this.turn, walking && gap > 0.15 ? Math.atan2(dx, dz) : this.goal.turn, 10, dt);
    if (!this.acting.update(dt, walking)) this.person.play(this.pace > 2.4 ? 'jog' : walking ? 'walk' : 'idle', 0.18);
    this.person.object.position.copy(this.at);
    this.person.object.rotation.y = this.turn;
    this.person.update(dt * (this.pace > 2.4 ? this.pace / 3.6 : walking ? clamp(this.pace / 1.5, 0.6, 1.7) : 1));
    this.stroller.update(dt, this.at, this.turn);
  }

  dispose(): void {
    this.acting.stop();
    erase(this.tag);
    this.person.dispose();
    this.stroller.cat.dispose();
  }
}

export class Others {
  readonly object = new THREE.Group();
  readonly here = new Map<number, Visitor>();
  private waiting: Player[] = [];
  private readonly sight = new THREE.Frustum();
  private readonly lens = new THREE.Matrix4();
  private readonly around = new THREE.Sphere();

  constructor(private readonly floor: Floor) {}

  room(all: Player[]): void {
    for (const id of [...this.here.keys()]) this.remove(id);
    this.waiting = [...all];
  }

  add(player: Player): void {
    this.remove(player.id);
    this.waiting.push(player);
  }

  remove(id: number): void {
    this.waiting = this.waiting.filter((p) => p.id !== id);
    this.here.get(id)?.dispose();
    this.here.delete(id);
  }

  move(id: number, spot: Spot): void {
    const goal = this.here.get(id)?.goal ?? this.waiting.find((p) => p.id === id);
    if (goal) Object.assign(goal, spot);
  }

  act(id: number, act: string): void {
    this.here.get(id)?.acting.start(act);
  }

  get cats(): { stroller: Stroller; id: number }[] {
    return [...this.here].map(([id, { stroller }]) => ({ stroller, id }));
  }

  update(dt: number, camera: THREE.Camera): void {
    const next = this.waiting.shift();
    if (next) {
      const visitor = new Visitor(next, { x: next.x, z: next.z, turn: next.turn }, this.floor);
      this.here.set(next.id, visitor);
      this.object.add(visitor.person.object, visitor.stroller.cat.object);
    }
    this.sight.setFromProjectionMatrix(this.lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const visitor of this.here.values()) {
      visitor.update(dt);
      for (const object of [visitor.person.object, visitor.stroller.cat.object]) object.visible = this.sight.intersectsSphere(this.around.set(object.position, 3));
    }
  }

  dispose(): void {
    this.room([]);
  }
}
