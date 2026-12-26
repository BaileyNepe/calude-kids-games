import * as THREE from 'three';
import { damp } from '../engine/math';
import { ball, paint, solid } from './shape';

export class Owl {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly wings: THREE.Group[] = [];
  private readonly lids: THREE.Mesh[] = [];
  private readonly letter: THREE.Group;
  private lift = 0;
  private no = 0;
  flying = false;

  constructor(feathers = 0xb98a5f, pale = 0xffe9c9) {
    const [coat, cream, dark, beak] = [paint(feathers), paint(pale), paint(0x2b2350, { roughness: 0.3 }), paint(0xffa53a, { roughness: 0.4 })];
    const add = (mesh: THREE.Mesh, sx = 1, sy = 1, sz = 1): void => {
      mesh.scale.set(sx, sy, sz);
      this.body.add(mesh);
    };
    add(solid(ball(0.34), coat, 0, 0.36, 0), 1, 1.15, 0.9);
    add(solid(ball(0.27), cream, 0, 0.31, 0.1), 0.95, 1.1, 0.8);
    add(solid(ball(0.3), coat, 0, 0.72, 0.02), 1.12, 0.9, 0.95);
    for (const side of [-1, 1]) {
      add(solid(ball(0.14), cream, side * 0.13, 0.74, 0.22), 1, 1.05, 0.45);
      add(solid(ball(0.075), dark, side * 0.12, 0.74, 0.28), 1, 1, 0.5);
      add(solid(ball(0.024), 0xffffff, side * 0.12 + 0.025, 0.77, 0.32));
      const lid = solid(ball(0.145), coat, side * 0.13, 0.74, 0.225);
      lid.scale.set(1, 0.001, 0.47);
      this.lids.push(lid);
      this.body.add(lid);
      const ear = solid(new THREE.ConeGeometry(0.08, 0.2, 12), coat, side * 0.21, 0.98, 0.02);
      ear.rotation.z = side * -0.35;
      this.body.add(ear);
      add(solid(ball(0.055), beak, side * 0.12, 0.03, 0.1), 1, 0.5, 1.5);
      const wing = new THREE.Group();
      wing.position.set(side * 0.3, 0.55, -0.02);
      const long = solid(ball(0.3), coat, side * 0.04, -0.18, 0);
      long.scale.set(0.3, 0.95, 0.75);
      wing.add(long);
      this.wings.push(wing);
      this.body.add(wing);
    }
    const nose = solid(new THREE.ConeGeometry(0.05, 0.12, 10), beak, 0, 0.66, 0.31);
    nose.rotation.x = 2.5;
    this.body.add(nose);
    this.letter = letter();
    this.letter.position.set(0, 0.5, 0.42);
    this.letter.rotation.x = -0.25;
    this.body.add(this.letter);
    this.object.add(this.body);
  }

  carry(on: boolean): void {
    this.letter.visible = on;
  }

  shake(): void {
    this.no = 1;
  }

  update(dt: number, time: number): void {
    this.lift = damp(this.lift, this.flying ? 1 : 0, 9, dt);
    const beat = Math.sin(time * 17);
    this.wings.forEach((wing, i) => {
      const side = i ? 1 : -1;
      wing.rotation.z = side * this.lift * (1.35 + beat * 0.75);
    });
    this.no = Math.max(0, this.no - dt);
    this.body.rotation.y = Math.sin(this.no * 22) * 0.4 * this.no;
    this.body.position.y = this.lift * beat * -0.05 + (1 - this.lift) * Math.abs(Math.sin(time * 1.6)) * 0.02;
    this.body.rotation.x = this.lift * 0.3;
    const blink = time % 3.4 < 0.13 ? 1 : 0.001;
    for (const lid of this.lids) lid.scale.y = blink;
  }
}

export function letter(): THREE.Group {
  const group = new THREE.Group();
  group.add(solid(new THREE.BoxGeometry(0.34, 0.23, 0.03), 0xffffff));
  const flap = new THREE.Shape([new THREE.Vector2(-0.16, 0.1), new THREE.Vector2(0.16, 0.1), new THREE.Vector2(0, -0.025)]);
  const fold = new THREE.Mesh(new THREE.ShapeGeometry(flap), paint(0xffd3e4));
  fold.position.z = 0.017;
  group.add(fold, solid(ball(0.032), 0xff4f7b, 0, 0, 0.018));
  return group;
}
