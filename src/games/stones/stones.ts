import * as THREE from 'three';
import { Cat } from '../../art/cat';
import type { Look } from '../../art/looks';
import { breeze, plant, type Spot } from '../../art/nature';
import { Person } from '../../art/people';
import { Cell } from '../../engine/cell';
import { frame, isShort } from '../../engine/frame';
import { daylight } from '../../engine/light';
import { damp, dampAngle, fbm, makeRng, range, smoothstep } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { sound } from '../../engine/sound';
import { disposeScene, type Stage } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import type { Theme } from '../../island/themes';
import { makeWater } from '../../island/water';
import type { Cat as CatCard } from '../../save/cats';
import type { SaveBox } from '../../save/save';
import { Rounds } from '../rounds';
import { HOPS, judgeHop, makeTrail, patternSoFar, SHOWN, signed, STONE_SKILLS, type Trail } from './trails';

export const TRAILS = 5;
const GAP = 2.15;
const LANES = [-2.1, 0, 2.1] as const;
const TOP = 0.24;
const BESIDE = { x: 0.48, z: 0.12 };
const RIVER = 5.6;
const ROWS = TRAILS * (SHOWN + HOPS) + 1;
const LONG = ROWS * GAP;

interface Stone {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  label: THREE.Sprite | null;
  x: number;
  z: number;
  drop: number;
  sinking: boolean;
  lit: boolean;
}

export interface StepView {
  choices: number[];
  gone: number[];
  glow: number | null;
  so: string;
}

interface Hop {
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  time: number;
  then?: () => void;
}

const bank = (x: number, z: number): number => {
  const out = Math.abs(x) - RIVER - (fbm(z * 0.16 + (x > 0 ? 9 : 0), 2, 2) - 0.5) * 2.4;
  return -0.75 + 1.25 * smoothstep(-1.2, 1.6, out) + 1.6 * smoothstep(5, 16, out) * fbm(x * 0.1, z * 0.1, 3);
};

function banks({ land, tufts, blossom, leaves, bushes }: Theme): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.PlaneGeometry(64, LONG + 60, 64, 120).rotateX(-Math.PI / 2).translate(0, 0, -LONG / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [grass, sand, bright] = [land.grass, land.sand, land.bright].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const [x, z] = [place.getX(i), place.getZ(i)];
    const y = bank(x, z);
    place.setY(i, y);
    color.lerpColors(grass!, bright!, smoothstep(0.32, 0.62, fbm(x * 0.5, z * 0.5, 2))).lerp(sand!, 1 - smoothstep(0.22, 0.46, y));
    color.toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const ground = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  group.add(ground);

  const rng = makeRng(31);
  const along = (count: number, near: number, far: number, size: [number, number], tints: number[], least = 0.42): Spot[] => {
    const spots: Spot[] = [];
    for (let tries = 0; spots.length < count && tries < count * 20; tries++) {
      const [x, z] = [(rng() < 0.5 ? -1 : 1) * range(rng, near, far), range(rng, -LONG - 20, 8)];
      const y = bank(x, z);
      if (y > least) spots.push({ x, y: y - 0.03, z, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! });
    }
    return spots;
  };
  const tile = (name: string, spots: Spot[], shadows: boolean): void => {
    for (let from = 10; from > -LONG - 24; from -= 22) {
      const share = spots.filter((s) => s.z <= from && s.z > from - 22);
      if (share.length) group.add(plant(name, share, shadows));
    }
  };
  tile('Grass_Common_Short', along(1500, 6, 14, [0.13, 0.24], tufts), false);
  tile('Flower_3_Group', along(110, 6.4, 13, [0.18, 0.27], [0]), false);
  tile('Flower_4_Group', along(60, 6.4, 13, [0.16, 0.24], [0]), false);
  tile('Bush_Common_Flowers', along(26, 8, 16, [0.6, 1], tufts), true);
  tile('Bush_Common', along(24, 8, 17, [0.6, 1], bushes), true);
  tile('Rock_Medium_1', along(18, 5.4, 7.4, [0.3, 0.6], [0], -0.3), true);
  tile('TwistedTree_1', along(8, 9.5, 14, [0.36, 0.46], blossom), true);
  tile('TwistedTree_3', along(8, 9.5, 14, [0.34, 0.44], blossom), true);
  tile('CommonTree_3', along(16, 14, 26, [0.8, 1.1], leaves), true);
  return group;
}

function lilies(): THREE.Group {
  const rng = makeRng(12);
  const group = new THREE.Group();
  const count = 60;
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.36, 22, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4fbf6a, roughness: 0.6 }), count);
  const buds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff9ccb, roughness: 0.6 }), count);
  const place = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const size = range(rng, 0.7, 1.4);
    place.position.set((rng() < 0.5 ? -1 : 1) * range(rng, 3.3, 4.6), 0.08, range(rng, -LONG, 5));
    place.rotation.y = rng() * 6;
    place.scale.setScalar(size);
    place.updateMatrix();
    pads.setMatrixAt(i, place.matrix);
    place.scale.setScalar(i % 3 ? 0.0001 : size);
    place.position.y = 0.14;
    place.updateMatrix();
    buds.setMatrixAt(i, place.matrix);
  }
  pads.renderOrder = buds.renderOrder = 2;
  group.add(pads, buds);
  return group;
}

export class Stones extends Rounds<Trail> {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  readonly step = new Cell<StepView>({ choices: [], gone: [], glow: null, so: '' });
  private readonly light;
  private readonly sparks = new Particles(420);
  private readonly shape = new THREE.CylinderGeometry(0.86, 0.98, 0.8, 12);
  private readonly stones: Stone[] = [];
  private readonly person: Person;
  private readonly cat: Cat;
  private readonly at = new THREE.Vector3(0, TOP, GAP);
  private readonly catAt = new THREE.Vector3(BESIDE.x, TOP, GAP + BESIDE.z);
  private readonly hops: Hop[] = [];
  private catHop: Hop | null = null;
  private facing = Math.PI;
  private row = 0;
  private hopsDone = 0;
  private party = 0;
  private reach = { high: 6.6, back: 5.2, ahead: 2.6 };

  constructor(stage: Stage, save: SaveBox, look: Look, buddy: CatCard, theme: Theme) {
    super(save, TRAILS, STONE_SKILLS, makeTrail);
    this.scene.fog = new THREE.Fog(theme.sky.glow, 26, 90);
    this.light = daylight(this.scene, stage.renderer, 9, theme);
    this.scene.add(banks(theme), lilies(), makeWater(theme, 1.3), this.sparks.object);
    this.person = new Person(look);
    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.scene.add(this.person.object, this.cat.object);
    this.place(0, GAP, null);
    this.begin(0);
  }

  private place(x: number, z: number, value: number | null, bright = false): Stone {
    const mesh = new THREE.Mesh(this.shape, new THREE.MeshStandardMaterial({ color: bright ? 0xffe9c9 : 0xd9cfe6, roughness: 0.95 }));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.rotation.y = x + z;
    const label = value === null ? null : writing(signed(value), bright ? 0.86 : 0.7, { color: '#2b2350', fill: '#ffffff', border: bright ? '#ff7f7a' : '#8a6fd8' });
    if (label) {
      label.renderOrder = 4;
      this.scene.add(label);
    }
    this.scene.add(mesh);
    const stone: Stone = { mesh, label, x, z, drop: 1.2, sinking: false, lit: false };
    this.stones.push(stone);
    return stone;
  }

  private sink(stone: Stone): void {
    stone.sinking = true;
    if (stone.label) erase(stone.label);
    stone.label = null;
  }

  protected show(trail: Trail | null): void {
    this.hopsDone = 0;
    this.step.patch({ choices: [], gone: [], glow: null, so: '' });
    const start = this.row;
    const shown = trail ? trail.shown : Array<null>(SHOWN).fill(null);
    shown.forEach((value, i) => this.place(0, -(start + i) * GAP, value));
    this.row += shown.length;
    shown.forEach((_, i) => this.hopTo(0, -(start + i) * GAP, 0.42, i === shown.length - 1 && trail ? () => this.offer() : undefined));
  }

  private offer(): void {
    const { puzzle } = this.view.get();
    if (!puzzle) return;
    const options = puzzle.options[this.hopsDone]!;
    options.forEach((value, i) => this.place(LANES[i]!, -this.row * GAP, value, true));
    this.step.patch({ choices: options, gone: [], glow: null, so: patternSoFar([...puzzle.shown, ...puzzle.answers.slice(0, this.hopsDone)]) });
  }

  private offered(): Stone[] {
    return this.stones.slice(-LANES.length);
  }

  choose(i: number): void {
    const { puzzle, phase, misses } = this.view.get();
    const { choices, gone } = this.step.get();
    const value = choices[i];
    if (!puzzle || phase !== 'work' || value === undefined || gone.includes(i) || this.hops.length) return;
    const stone = this.offered()[i]!;
    if (!judgeHop(puzzle, this.hopsDone, value)) {
      this.sink(stone);
      sound.play('splash');
      this.sparks.burst(new THREE.Vector3(stone.x, 0.2, stone.z), 26, [0xffffff, 0xc8f6ff], 'dot', 0.24, 3, 0.9, -7);
      this.settle({ correct: false, message: `${value} does not fit the pattern.` });
      const right = choices.indexOf(puzzle.answers[this.hopsDone]!);
      this.step.patch({ gone: [...gone, i], glow: misses >= 1 ? right : null });
      this.offered()[right]!.lit = misses >= 1;
      return;
    }
    this.offered().forEach((other) => other !== stone && !other.sinking && this.sink(other));
    this.row++;
    this.hopsDone++;
    this.step.patch({ choices: [] });
    if (misses) this.view.patch({ message: '', right: null });
    this.hopTo(stone.x, stone.z, 0.5, () => {
      sound.play('coin');
      this.sparks.burst(this.at.clone().setY(0.6), 16, [0xffd23e, 0xffffff, 0xff8fc4], 'star', 0.34, 2.4, 0.9, -2);
      if (this.hopsDone < HOPS) return this.offer();
      this.step.patch({ so: [...puzzle.shown, ...puzzle.answers].join(', ') });
      this.settle({ correct: true, message: 'You found the pattern!' });
    });
  }

  tap(x: number, y: number): void {
    if (!this.step.get().choices.length) return;
    const spot = new THREE.Vector3();
    const near = this.offered().map((stone, i) => {
      spot.set(stone.x, 0.7, stone.z).project(this.camera);
      return { i, far: Math.hypot(((spot.x + 1) / 2) * innerWidth - x, ((1 - spot.y) / 2) * innerHeight - y) };
    }).sort((a, b) => a.far - b.far)[0]!;
    if (near.far < Math.min(innerWidth, innerHeight) * 0.13) this.choose(near.i);
  }

  protected celebrate(last: boolean): void {
    this.person.play('cheer');
    this.cat.play('call');
    if (last) this.party = 4;
    if (this.view.get().puzzle) return;
    const start = this.row;
    for (let i = 0; i < HOPS; i++) {
      this.place(0, -(start + i) * GAP, null);
      this.hopTo(0, -(start + i) * GAP, 0.36);
    }
    this.row += HOPS;
  }

  private hopTo(x: number, z: number, time: number, then?: () => void): void {
    this.hops.push({ from: new THREE.Vector3(), to: new THREE.Vector3(x, TOP, z), t: 0, time, ...(then && { then }) });
  }

  private leap(hop: Hop, dt: number, at: THREE.Vector3, high: number): boolean {
    hop.t = Math.min(1, hop.t + dt / hop.time);
    at.lerpVectors(hop.from, hop.to, hop.t);
    at.y = TOP + Math.sin(hop.t * Math.PI) * high;
    return hop.t === 1;
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.tick(dt);
    const hop = this.hops[0];
    if (hop) {
      if (hop.t === 0) {
        hop.from.copy(this.at);
        this.catHop = { from: this.catAt.clone(), to: new THREE.Vector3(hop.to.x + BESIDE.x, TOP, hop.to.z + BESIDE.z), t: 0, time: hop.time * 1.15 };
        this.person.play('jump', 0.08);
        this.cat.play('jump');
        sound.play('step');
      }
      if (this.leap(hop, dt, this.at, 0.85)) {
        this.hops.shift();
        if (!this.hops.length) this.person.play('idle', 0.15);
        hop.then?.();
      }
      this.facing = dampAngle(this.facing, Math.atan2(hop.to.x - hop.from.x, hop.to.z - hop.from.z), 12, dt);
    } else this.facing = dampAngle(this.facing, this.view.get().phase === 'work' ? Math.PI : 0.2, 6, dt);
    if (this.catHop && this.leap(this.catHop, dt, this.catAt, 0.6)) {
      this.catHop = null;
      this.cat.play('sit');
    }
    this.person.object.position.copy(this.at);
    this.person.object.rotation.y = this.facing;
    this.cat.object.position.copy(this.catAt);
    this.cat.object.rotation.y = this.facing;
    this.person.update(dt);
    this.cat.update(dt);

    for (let i = this.stones.length - 1; i >= 0; i--) {
      const stone = this.stones[i]!;
      stone.drop = damp(stone.drop, stone.sinking ? 1.6 : 0, stone.sinking ? 3 : 7, dt);
      const y = TOP - 0.4 - stone.drop + (stone.lit ? Math.abs(Math.sin(time * 5)) * 0.12 : 0);
      stone.mesh.position.set(stone.x, y, stone.z);
      if (stone.lit) stone.mesh.material.emissive.setHSL(0.14, 1, 0.25 + 0.15 * Math.sin(time * 5));
      const under = Math.hypot(stone.x - this.at.x, stone.z - this.at.z) < 0.9;
      if (stone.label) {
        stone.label.position.set(stone.x, y + 1.02, stone.z + 0.45);
        stone.label.visible = !under && stone.z < this.at.z + 1 && stone.drop < 0.5;
      }
      if ((stone.sinking && stone.drop > 1.5) || stone.z > this.at.z + 14) {
        if (stone.label) erase(stone.label);
        stone.mesh.removeFromParent();
        stone.mesh.material.dispose();
        this.stones.splice(i, 1);
      }
    }
    if (this.party > 0) {
      this.party -= dt;
      for (let i = 0; i < 3; i++) this.sparks.add({ at: new THREE.Vector3(this.at.x + range(Math.random, -4, 4), range(Math.random, 4, 6), this.at.z + range(Math.random, -4, 1)), going: [range(Math.random, -0.6, 0.6), -0.9, 0], pull: -0.8, drag: 0.4, color: [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff][Math.floor(Math.random() * 5)]!, size: 0.2, life: 3, shape: 'paper' });
    }
    this.sparks.update(dt);

    const rate = 1 - Math.exp(-4 * dt);
    const { high, back, ahead } = this.reach;
    this.camera.position.lerp(new THREE.Vector3(this.at.x * 0.3, high, this.at.z + back), rate);
    this.camera.lookAt(this.camera.position.x, 0.5, this.camera.position.z - back - ahead);
    this.light.sun.position.set(this.at.x + 6, 14, this.at.z + 6);
    this.light.sun.target.position.copy(this.at);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.reach = this.camera.aspect < 0.85 ? { high: 10.4, back: 8.2, ahead: 1.8 } : isShort(w, h) ? { high: 6.8, back: 5.6, ahead: 0.6 } : { high: 6.6, back: 5.2, ahead: 2.6 };
    frame(this.camera, w, h);
    this.camera.position.set(0, this.reach.high, this.at.z + this.reach.back);
  }

  dispose(): void {
    for (const { label } of this.stones) if (label) erase(label);
    this.person.dispose();
    this.cat.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
