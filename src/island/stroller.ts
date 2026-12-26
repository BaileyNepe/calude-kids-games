import * as THREE from 'three';
import { Cat, type CatMove } from '../art/cat';
import { clamp, damp, dampAngle, range } from '../engine/math';
import type { Cat as CatCard } from '../save/cats';
import type { Floor } from './land';

export class Stroller {
  readonly cat: Cat;
  readonly at: THREE.Vector3;
  private turn = 0;
  private wait = 0;
  private goal: THREE.Vector2 | null = null;
  petted = 0;

  constructor(
    readonly card: CatCard,
    private readonly floor: Floor,
    x: number,
    z: number,
    private readonly slot: number | null,
    private readonly bed: { y: number; turn: number } | null = null,
  ) {
    this.cat = new Cat(card.look, card.id, card.outfit);
    this.cat.object.scale.setScalar(1.05);
    this.at = new THREE.Vector3(x, bed?.y ?? floor.height(x, z), z);
    this.turn = bed?.turn ?? 0;
    if (bed) this.cat.play('sleep');
    this.wait = 2 + Math.random() * 5;
  }

  pet(): void {
    this.petted = 1.6;
    this.goal = null;
    this.cat.play('call');
  }

  update(dt: number, player: THREE.Vector3, facing: number): void {
    this.petted -= dt;
    let speed = 0;
    if (this.bed) {
      if (this.petted <= 0) this.cat.play('sleep', 0.5);
    } else if (this.slot !== null) {
      const side = this.slot % 2 ? -0.75 : 0.75;
      const back = 1.15 + Math.floor(this.slot / 2) * 0.7;
      const [gx, gz] = [player.x - Math.sin(facing) * back + Math.cos(facing) * side, player.z - Math.cos(facing) * back - Math.sin(facing) * side];
      const queue = 0.95 + this.slot * 0.85;
      const [bx, bz] = [player.x - Math.sin(facing) * queue, player.z - Math.cos(facing) * queue];
      const { follow, stand, height } = this.floor;
      const clear = follow(gx, gz) && stand((gx + player.x) / 2, (gz + player.z) / 2);
      const [tx, tz] = clear ? [gx, gz] : stand(bx, bz) ? [bx, bz] : [player.x, player.z];
      const far = Math.hypot(player.x - this.at.x, player.z - this.at.z);
      const gap = Math.hypot(tx - this.at.x, tz - this.at.z);
      if (far > 13) this.at.set(tx, height(tx, tz), tz);
      else if (this.goal ? gap > 0.25 && far > 0.8 : far > 1.9) {
        this.goal = new THREE.Vector2(tx, tz);
        speed = clamp(gap * 1.9, 1.1, 5.4);
      } else this.goal = null;
    } else if (this.petted <= 0) {
      this.wait -= dt;
      if (this.goal) {
        speed = 0.95;
        if (Math.hypot(this.goal.x - this.at.x, this.goal.y - this.at.z) < 0.2) {
          this.goal = null;
          this.wait = range(Math.random, 4, 11);
          this.cat.play((['sit', 'idle', 'sit', 'sleep', 'idle_alt'] as CatMove[])[Math.floor(Math.random() * 5)]!);
        }
      } else if (this.wait <= 0) {
        const [x, z] = [this.at.x + range(Math.random, -4, 4), this.at.z + range(Math.random, -4, 4)];
        if (this.floor.roam(x, z) && this.floor.stand((x + this.at.x) / 2, (z + this.at.z) / 2)) this.goal = new THREE.Vector2(x, z);
        else this.wait = 0.4;
      }
    }
    if (speed > 0 && this.goal && this.petted <= 0) {
      const turn = Math.atan2(this.goal.x - this.at.x, this.goal.y - this.at.z);
      this.turn = dampAngle(this.turn, turn, 9, dt);
      const [x, z] = [this.at.x + Math.sin(this.turn) * speed * dt, this.at.z + Math.cos(this.turn) * speed * dt];
      if (this.floor.stand(x, z)) {
        this.at.x = x;
        this.at.z = z;
      } else if (this.slot === null) this.goal = null;
      else {
        this.at.x += (player.x - this.at.x) * dt * 2;
        this.at.z += (player.z - this.at.z) * dt * 2;
      }
      this.cat.play(speed > 2.4 ? 'run' : 'walk', 0.15);
    } else if (this.slot !== null && this.petted <= 0) this.cat.play('idle');
    else if (this.petted > 0) this.turn = dampAngle(this.turn, Math.atan2(player.x - this.at.x, player.z - this.at.z), 8, dt);
    this.at.y = damp(this.at.y, this.bed?.y ?? this.floor.height(this.at.x, this.at.z), 14, dt);
    this.cat.object.position.copy(this.at);
    this.cat.object.rotation.y = this.turn;
    this.cat.update(dt, speed > 0 ? (speed > 2.4 ? speed / 3.6 : speed / 0.9) : 1);
  }
}
