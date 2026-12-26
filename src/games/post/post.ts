import * as THREE from 'three';
import { makeMeadow } from '../../art/meadow';
import { letter, Owl } from '../../art/owl';
import { ball, box, paint, solid, tube } from '../../art/shape';
import { Cell } from '../../engine/cell';
import { damp, dampAngle } from '../../engine/math';
import { sound } from '../../engine/sound';
import { disposeScene } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import { PASTELS, Workshop, type Kit } from '../workshop';
import { judgeDrop, makeStreet, POST_SKILLS, type Spot, type Street } from './streets';

export const LETTERS = 6;
const ROW = { gap: 1.36, y: 1.95, sign: 1.24 };
const TOWN = { gap: 1.16, y: 1.05 };
const ROOFS = [0xf2609a, 0x4f9ff0, 0xf5a52a, 0x5fb84a, 0x9a6cf0];
const WINDOW = 6;
const INK = { color: '#2b2350', fill: '#ffffff' };

interface Town {
  group: THREE.Group;
  signs: (THREE.Sprite | null)[];
  grown: number;
}

const roofShape = (): THREE.BufferGeometry => {
  const shape = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 0.46)]);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.72, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0.28, -0.36);
};

function makeChick(): THREE.Group {
  const group = new THREE.Group();
  const [yellow, dark, beak] = [paint(0xffdb4d), paint(0x2b2350), paint(0xff9a3a)];
  group.add(solid(ball(0.15), yellow));
  for (const side of [-1, 1]) group.add(solid(ball(0.022), dark, side * 0.055, 0.035, 0.135));
  const nose = solid(new THREE.ConeGeometry(0.032, 0.08, 8), beak, 0, -0.01, 0.17);
  nose.rotation.x = Math.PI / 2;
  group.add(nose);
  group.visible = false;
  return group;
}

export class Post extends Workshop<Street> {
  readonly spot = new Cell<Spot>({ x: 0, y: 0 });
  private readonly owl = new Owl();
  private readonly mail = letter();
  private readonly chick = makeChick();
  private readonly ring = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 10, 44), new THREE.MeshBasicMaterial({ color: 0xffc928, fog: false }));
  private readonly at = new THREE.Vector3();
  private town: Town | null = null;
  private eye = 0;
  private drop: { from: THREE.Vector3; to: THREE.Vector3; t: number; then: () => void } | null = null;
  private facing = 0;

  constructor(kit: Kit) {
    super(kit, { rounds: LETTERS, skills: POST_SKILLS, make: makeStreet, reach: 11, pause: 2.2 });
    this.scene.add(makeMeadow(kit.theme, 11, 17, 2.6), this.owl.object, this.mail, this.chick, this.ring);
    this.owl.flying = true;
    this.mail.visible = false;
    this.begin(0);
    this.at.copy(this.perch());
    this.eye = this.window();
  }

  private get street(): Street | null {
    return this.view.get().puzzle;
  }

  private get grid(): boolean {
    return (this.street?.up.length ?? 1) > 1;
  }

  private house({ x, y }: Spot): THREE.Vector3 {
    const { street } = this;
    const wide = (street?.across.length ?? 1) - 1;
    return this.grid ? new THREE.Vector3((x - wide / 2) * TOWN.gap, TOWN.y + y * TOWN.gap, 0) : new THREE.Vector3((x - wide / 2) * ROW.gap, ROW.y, 0);
  }

  private perch(): THREE.Vector3 {
    const at = this.house(this.spot.get());
    return this.grid ? at.add(new THREE.Vector3(0, 0.42, 1)) : at.add(new THREE.Vector3(0, 0.98, 0.35));
  }

  private window(): number {
    const { street } = this;
    if (!street || this.grid || !(this.tall || this.short)) return 0;
    const spare = Math.max(0, (street.across.length - WINDOW) / 2) * ROW.gap;
    return THREE.MathUtils.clamp(this.house(this.spot.get()).x, -spare, spare);
  }

  protected show(street: Street | null): void {
    this.clear();
    this.chick.visible = false;
    this.owl.carry(true);
    this.busy.set(false);
    this.person.play('wave');
    this.cat.play('sit');
    if (!street) return void (this.ring.visible = false);
    this.spot.set(street.start);
    this.town = this.build(street);
    this.scene.add(this.town.group);
    this.place();
  }

  private build(street: Street): Town {
    const group = new THREE.Group();
    const spots = street.up.flatMap((_, y) => street.across.map((__, x) => ({ x, y })));
    const size = this.grid ? 0.8 : 1;
    const place = new THREE.Object3D();
    const tint = new THREE.Color();
    const many = (shape: THREE.BufferGeometry, color: number | readonly number[], y = 0, z = 0): void => {
      const mesh = new THREE.InstancedMesh(shape.translate(0, y, z), paint(typeof color === 'number' ? color : 0xffffff), spots.length);
      spots.forEach((spot, i) => {
        place.position.copy(this.house(spot));
        place.scale.setScalar(size);
        place.updateMatrix();
        mesh.setMatrixAt(i, place.matrix);
        if (typeof color !== 'number') mesh.setColorAt(i, tint.set(color[(spot.x + spot.y * 2) % color.length]!));
      });
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    many(box(0.74, 0.62, 0.6), PASTELS);
    many(roofShape(), ROOFS);
    many(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 24).rotateX(Math.PI / 2), 0x4a3f78, 0.04, 0.3);
    many(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8).rotateX(Math.PI / 2), 0xf2c194, -0.19, 0.36);
    const signs = this.grid ? this.trellis(group, street) : this.posts(group, street, many);
    return { group, signs, grown: 0 };
  }

  private posts(group: THREE.Group, { across, shown }: Street, many: (shape: THREE.BufferGeometry, color: number, y: number, z: number) => void): THREE.Sprite[] {
    many(tube(0.075, ROW.y - 0.3), 0xe0a878, -(ROW.y + 0.3) / 2, 0);
    many(new THREE.SphereGeometry(0.2, 14, 8).scale(1, 0.4, 1), 0xc98f63, -ROW.y, 0);
    const wide = (across.length - 1) * ROW.gap;
    const rail = solid(box(wide + 0.4, 0.09, 0.07), 0xf2c194, 0, 0.62, -0.05);
    group.add(rail);
    return across.map((name, x) => {
      const known = shown.includes(x);
      const sign = writing(known ? name.replace('-', '−') : '?', 0.57, { ...INK, color: known ? '#2b2350' : '#b7afd6', border: known ? '#8a6fd8' : '#d5cfea' });
      return this.hang(group, sign, x);
    });
  }

  private hang(group: THREE.Group, sign: THREE.Sprite, x: number): THREE.Sprite {
    sign.position.set(this.house({ x, y: 0 }).x, ROW.sign, 0.45);
    sign.renderOrder = 3;
    group.add(sign);
    return sign;
  }

  private trellis(group: THREE.Group, { across, up }: Street): THREE.Sprite[] {
    const [low, high] = [this.house({ x: 0, y: 0 }), this.house({ x: across.length - 1, y: up.length - 1 })];
    const [wide, tall] = [high.x - low.x, high.y - low.y];
    const [wood, xLine, yLine] = [paint(0xffe6c7), paint(0x8a6fd8), paint(0xff7f7a)];
    const middle = (low.y + high.y) / 2;
    across.forEach((name, x) => {
      const axis = name === '0';
      group.add(solid(box(axis ? 0.13 : 0.07, tall + 1.1, 0.07), axis ? yLine : wood, this.house({ x, y: 0 }).x, middle, axis ? -0.34 : -0.4));
    });
    up.forEach((name, y) => {
      const axis = name === '0';
      group.add(solid(box(wide + 1.1, axis ? 0.13 : 0.07, 0.07), axis ? xLine : wood, 0, this.house({ x: 0, y }).y, axis ? -0.34 : -0.4));
    });
    const tag = (text: string, x: number, y: number, border: string): THREE.Sprite => {
      const sign = writing(text.replace('-', '−'), 0.52, { ...INK, border });
      sign.position.set(x, y, 0.3);
      group.add(sign);
      return sign;
    };
    return [
      ...across.map((name, x) => tag(name, this.house({ x, y: 0 }).x, low.y - 0.78, '#8a6fd8')),
      ...up.map((name, y) => tag(name, low.x - 0.92, this.house({ x: 0, y }).y, '#ff7f7a')),
      tag('x', high.x + 0.86, low.y - 0.78, '#8a6fd8'),
      tag('y', low.x - 0.92, high.y + 0.82, '#ff7f7a'),
    ];
  }

  private clear(): void {
    if (!this.town) return;
    this.town.signs.forEach((sign) => sign && erase(sign));
    this.town.group.removeFromParent();
    disposeScene(this.town.group);
    this.town = null;
  }

  private name(x: number, border: string): void {
    const { street, town } = this;
    if (!street || !town || this.grid) return;
    const old = town.signs[x];
    if (old) erase(old);
    town.signs[x] = this.hang(town.group, writing(street.across[x]!.replace('-', '−'), 0.62, { ...INK, border }), x);
  }

  move(dx: number, dy: number): void {
    const { street } = this;
    if (!street || !this.working) return;
    const { x, y } = this.spot.get();
    this.fly({ x: THREE.MathUtils.clamp(x + dx, 0, street.across.length - 1), y: THREE.MathUtils.clamp(y + dy, 0, street.up.length - 1) });
  }

  private fly(to: Spot): void {
    const { x, y } = this.spot.get();
    if (to.x === x && to.y === y) return;
    this.spot.set(to);
    this.quiet();
    sound.play('step');
  }

  tap(x: number, y: number): void {
    const { street } = this;
    if (!street || !this.working) return;
    const near = street.up.flatMap((_, row) => street.across.map((__, column) => {
      const spot = { x: column, y: row };
      const seen = this.spotOn(this.house(spot));
      return { spot, far: Math.hypot(seen.x - x, seen.y - y) };
    })).sort((a, b) => a.far - b.far)[0]!;
    const one = this.spotOn(this.house({ x: 0, y: 0 }));
    const two = this.spotOn(this.house({ x: 1, y: 0 }));
    if (near.far < Math.max(34, Math.abs(two.x - one.x) * 0.9)) this.fly(near.spot);
  }

  deliver(): void {
    const { street } = this;
    if (!street || !this.working) return;
    const spot = this.spot.get();
    this.busy.set(true);
    this.owl.carry(false);
    sound.play('pop');
    this.drop = {
      from: this.at.clone().add(new THREE.Vector3(0, 0.3, 0.3)), to: this.house(spot).add(new THREE.Vector3(0, 0.04, 0.34)), t: 0,
      then: () => {
        const verdict = judgeDrop(street, spot);
        this.name(spot.x, verdict.correct ? '#ffb629' : '#ff7f7a');
        this.settle(verdict);
        if (verdict.correct) return this.thank(this.house(spot));
        this.owl.shake();
        this.owl.carry(true);
        this.busy.set(false);
      },
    };
  }

  private thank(at: THREE.Vector3): void {
    this.chick.position.copy(at).add(new THREE.Vector3(0, 0.05, 0.36));
    this.chick.visible = true;
    sound.play('hoot');
    this.burst(at.clone().add(new THREE.Vector3(0, 0.5, 0.5)), 26, [0xff6fa8, 0xffd23e, 0xffffff], 'heart');
  }

  protected place(): void {
    const { street } = this;
    const [wide, tall] = [street?.across.length ?? 9, street?.up.length ?? 1];
    const side = this.grid ? (wide * TOWN.gap) / 2 + 1.5 : (wide * ROW.gap) / 2 + 0.7;
    this.person.object.position.set(-side, 0, 0.7);
    this.person.object.rotation.y = 0.5;
    this.cat.object.position.set(side - (this.grid ? 0.4 : 0), 0, 0.9);
    this.cat.object.rotation.y = -0.6;
    this.heart.set(this.eye, this.grid ? tall * TOWN.gap * 0.7 : 2.6, 0);
  }

  protected act(dt: number, time: number): void {
    const goal = this.perch();
    const before = this.at.x;
    this.at.x = damp(this.at.x, goal.x, 7, dt);
    this.at.y = damp(this.at.y, goal.y, 7, dt);
    this.at.z = damp(this.at.z, goal.z, 7, dt);
    const drift = (this.at.x - before) / Math.max(dt, 0.001);
    this.facing = dampAngle(this.facing, THREE.MathUtils.clamp(drift * 0.22, -1.1, 1.1), 10, dt);
    this.owl.object.position.copy(this.at).setY(this.at.y + Math.sin(time * 2.6) * 0.05);
    this.owl.object.rotation.y = this.facing;
    this.owl.object.scale.setScalar(this.grid ? 0.66 : 0.95);
    this.owl.update(dt, time);

    const { town } = this;
    this.ring.visible = town !== null && this.view.get().phase === 'work';
    this.ring.position.copy(this.house(this.spot.get())).add(new THREE.Vector3(0, 0.09, 0.32));
    this.ring.scale.setScalar((this.grid ? 0.84 : 1) * (1 + 0.04 * Math.sin(time * 5)));
    if (town && town.grown < 1) {
      town.grown = Math.min(1, town.grown + dt / 0.55);
      const t = town.grown;
      town.group.scale.y = t < 1 ? Math.max(0.02, 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2) : 1;
    }
    if (this.drop) {
      const { from, to, then } = this.drop;
      const t = (this.drop.t = Math.min(1, this.drop.t + dt / 0.55));
      this.mail.visible = t < 1;
      this.mail.position.lerpVectors(from, to, t * t);
      this.mail.rotation.set(-0.3 + t * 0.3, Math.sin(t * 9) * 0.5, 0);
      this.mail.scale.setScalar(1 - 0.55 * t);
      if (t === 1) {
        this.drop = null;
        then();
      }
    }
    if (this.chick.visible) this.chick.position.y += Math.cos(time * 9) * dt * 0.35;
    this.eye = damp(this.eye, this.window(), 6, dt);
    this.aim();
  }

  protected aim(): void {
    const { street } = this;
    if (this.grid) {
      const tall = (street?.up.length ?? 6) * TOWN.gap;
      const [left, up, room] = this.short ? [1.7, 0.7, 2.2] : this.tall ? [0.3, 1.4, 3.6] : [0.3, 0.15, 0.7];
      return this.shoot({ at: new THREE.Vector3(-left, tall / 2 + up, 0), wide: tall + (this.tall ? room : 2.4), high: tall + room, lean: 0.06 });
    }
    const wide = this.tall || this.short ? WINDOW * ROW.gap : (street?.across.length ?? 9) * ROW.gap + 2.8;
    this.shoot({ at: new THREE.Vector3(this.eye, 1.9, 0), wide, high: 3.9, lean: 0.14 });
  }

  override dispose(): void {
    this.clear();
    super.dispose();
  }
}
