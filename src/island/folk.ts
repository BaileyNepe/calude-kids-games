import * as THREE from 'three';
import type { Look } from '../art/looks';
import { Person, type Move } from '../art/people';
import { dampAngle } from '../engine/math';
import type { Islander } from './islanders';
import type { Pose } from './land';

export const HEARING = 2.3;
const SEEING = 4.2;
const GREETING = 1.9;

export class Local {
  readonly at: THREE.Vector3;
  readonly touch: THREE.Sphere;
  readonly person: Person;
  mood: Move = 'talk';
  private greeting = 0;

  constructor(
    readonly islander: Islander,
    look: Look,
    private readonly post: Pose,
    ground: number,
  ) {
    const { x, z } = post;
    this.at = new THREE.Vector3(x, ground, z);
    this.touch = new THREE.Sphere(this.at.clone().setY(ground + 0.85), 0.75);
    this.person = new Person(look);
    this.person.object.position.copy(this.at);
    this.person.object.rotation.y = post.turn;
  }

  greet(): void {
    this.greeting = GREETING;
  }

  update(dt: number, you: THREE.Vector3, chatting: boolean): void {
    const { object } = this.person;
    const close = this.at.distanceTo(you) < SEEING;
    object.rotation.y = dampAngle(object.rotation.y, close ? Math.atan2(you.x - this.at.x, you.z - this.at.z) : this.post.turn, chatting ? 8 : 4, dt);
    this.greeting -= dt;
    if (close && this.greeting < -9) this.greet();
    this.person.play(chatting ? this.mood : this.greeting > 0 ? 'wave' : 'idle');
    this.person.update(dt);
  }
}
