import * as THREE from 'three';
import type { Person } from '../art/people';
import { erase, writing } from '../engine/writing';
import { actById, type Act } from '../live/protocol';

const HEAD = 2.25;

export class Acting {
  private act: Act | null = null;
  private left = 0;
  private bubble: THREE.Sprite | null = null;
  private grown = 0;
  private size = new THREE.Vector3();

  constructor(private readonly person: Person) {}

  start(id: string): void {
    const act = actById(id);
    if (!act) return;
    this.stop();
    this.act = act;
    this.left = act.kind === 'dance' ? Infinity : 2.6;
    if (!act.face) return;
    this.bubble = writing(act.face, 0.62, { fill: '#ffffff', font: 'plain' });
    this.bubble.center.set(0.5, 0);
    this.bubble.renderOrder = 8;
    this.size.copy(this.bubble.scale);
    this.grown = 0;
    this.person.object.add(this.bubble);
  }

  stop(): void {
    this.act = null;
    if (this.bubble) erase(this.bubble);
    this.bubble = null;
  }

  update(dt: number, walking: boolean): boolean {
    if (!this.act) return false;
    this.left -= dt;
    if (this.left <= 0 || (walking && this.act.kind === 'dance')) {
      this.stop();
      return false;
    }
    if (this.bubble) {
      this.grown = Math.min(1, this.grown + dt * 5);
      const pop = Math.min(this.grown * (1 + Math.sin(this.grown * Math.PI) * 0.35), this.left * 6);
      this.bubble.scale.copy(this.size).multiplyScalar(Math.max(0.001, pop));
      this.bubble.position.y = HEAD + 0.12;
    }
    if (walking || !this.act.move) return false;
    this.person.play(this.act.move, 0.2);
    return true;
  }
}
