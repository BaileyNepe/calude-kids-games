import * as THREE from 'three';
import { ball, paint, solid, tube, turned } from './shape';

interface Size {
  tall?: number;
  arm?: number;
  rope?: number;
  dish?: number;
}

export class Scales {
  readonly object = new THREE.Group();
  readonly pans: [THREE.Group, THREE.Group];
  private readonly beam = new THREE.Group();
  private tilt = 0;
  private speed = 0;
  goal = 0;
  readonly tall: number;
  readonly dish: number;
  private readonly arm: number;

  constructor({ tall = 2.1, arm = 1.55, rope = 0.78, dish: wide = 0.76 }: Size = {}) {
    this.tall = tall;
    this.arm = arm;
    this.dish = -rope - 0.02;
    const [gold, deep, stone] = [paint(0xffcb3d, { metalness: 0.45, roughness: 0.3 }), paint(0xe89f2c, { metalness: 0.4, roughness: 0.35 }), paint(0xf3e2c4)];
    this.object.add(
      solid(turned([[0, 0], [0.75, 0], [0.75, 0.12], [0.6, 0.16], [0.6, 0.28], [0, 0.28]]), stone),
      solid(turned([[0.26, 0.28], [0.12, 0.5], [0.08, tall * 0.6], [0.11, tall - 0.15], [0, tall - 0.1]]), gold),
      solid(ball(0.16), deep, 0, tall, 0),
    );
    this.beam.position.y = tall;
    const bar = solid(tube(0.055, arm * 2 + 0.1), gold);
    bar.rotation.z = Math.PI / 2;
    this.beam.add(bar);
    this.object.add(this.beam);
    const make = (side: number): THREE.Group => {
      const pan = new THREE.Group();
      this.beam.add(solid(ball(0.1), deep, side * arm, 0, 0));
      const plate = solid(turned([[0, -0.1], [wide - 0.34, -0.08], [wide - 0.04, 0.04], [wide, 0.1], [wide - 0.06, 0.08], [wide - 0.36, -0.03], [0, -0.05]]), gold, 0, -rope, 0);
      pan.add(plate);
      for (let i = 0; i < 3; i++) {
        const turn = (i / 3) * Math.PI * 2 + 0.5;
        const from = new THREE.Vector3(0, 0, 0);
        const to = new THREE.Vector3(Math.cos(turn) * (wide - 0.04), -rope + 0.08, Math.sin(turn) * (wide - 0.04));
        const cord = solid(tube(0.014, from.distanceTo(to)), deep);
        cord.position.copy(from).add(to).multiplyScalar(0.5);
        cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), from.clone().sub(to).normalize());
        cord.castShadow = false;
        pan.add(cord);
      }
      this.object.add(pan);
      return pan;
    };
    this.pans = [make(-1), make(1)];
    this.update(0);
  }

  get still(): boolean {
    return Math.abs(this.tilt - this.goal) < 0.01 && Math.abs(this.speed) < 0.02;
  }

  nudge(speed: number): void {
    this.speed = speed;
  }

  update(dt: number): void {
    this.speed += ((this.goal - this.tilt) * 26 - this.speed * 4.2) * dt;
    this.tilt += this.speed * dt;
    this.beam.rotation.z = -this.tilt;
    this.pans.forEach((pan, i) => {
      const side = i ? 1 : -1;
      pan.position.set(side * this.arm * Math.cos(this.tilt), this.tall - side * this.arm * Math.sin(this.tilt), 0);
      pan.rotation.z = this.speed * 0.08;
    });
  }
}
