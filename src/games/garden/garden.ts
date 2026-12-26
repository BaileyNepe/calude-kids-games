import * as THREE from 'three';
import { BED_TOP, makeBed } from '../../art/bed';
import { Cat } from '../../art/cat';
import type { Look } from '../../art/looks';
import { makeMeadow } from '../../art/meadow';
import { breeze, plant, type Spot } from '../../art/nature';
import { Person } from '../../art/people';
import { assemble, type Placement } from '../../art/places';
import { Cell } from '../../engine/cell';
import { frame, isShort } from '../../engine/frame';
import { daylight } from '../../engine/light';
import { damp, range } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { sound } from '../../engine/sound';
import { disposeScene, type Stage } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import type { Theme } from '../../island/themes';
import type { Cat as CatCard } from '../../save/cats';
import type { SaveBox } from '../../save/save';
import { Rounds } from '../rounds';
import { BED_LEVELS, judgeBed, makeBedPlan, MOST, type Bed } from './beds';

export const BEDS = 6;
const CELL = 0.5;
const SPROUT = 0.62;
const KINDS = [['Flower_3_Single', 0.24], ['Flower_4_Single', 0.2], ['Flower_3_Group', 0.17], ['Flower_4_Group', 0.15]] as const;

export interface PlotView {
  rows: number;
  each: number;
}

function fence(): THREE.Group {
  const list: Placement[] = [];
  for (let i = -3; i <= 3; i++) list.push({ name: 'Prop_WoodenFence_Single', x: i * 2, z: -4.6, dye: { wood: 0xfff0dc }, lift: 1.3 });
  return assemble(list);
}

interface Plot {
  group: THREE.Group;
  frame: THREE.Group;
  flowers: THREE.Group | null;
  labels: THREE.Sprite[];
}

export class Garden extends Rounds<Bed> {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
  readonly plot = new Cell<PlotView>({ rows: 1, each: 1 });
  private readonly light;
  private readonly sparks = new Particles(420);
  private readonly person: Person;
  private readonly cat: Cat;
  private bed: Plot | null = null;
  private readonly done: { group: THREE.Group; to: THREE.Vector3 }[] = [];
  private bloom = 0;
  private blooming = false;
  private far = 9;
  private party = 0;
  private tall = false;
  private short = false;

  constructor(stage: Stage, save: SaveBox, look: Look, buddy: CatCard, theme: Theme) {
    super(save, BEDS, BED_LEVELS, makeBedPlan, 2.3);
    this.scene.fog = new THREE.Fog(theme.sky.low, 24, 90);
    this.light = daylight(this.scene, stage.renderer, 7, theme);
    this.scene.add(makeMeadow(theme, 5, 5, 0.6), fence(), this.sparks.object);
    this.person = new Person(look);
    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.cat.play('sit');
    this.scene.add(this.person.object, this.cat.object);
    this.begin(0);
  }

  protected show(bed: Bed | null): void {
    this.clearBed();
    this.bloom = 0;
    this.blooming = false;
    this.person.play('idle');
    this.cat.play('sit');
    this.set(bed?.fixedRows ?? 1, 1);
  }

  set(rows: number, each: number): void {
    const { puzzle, phase } = this.view.get();
    if (phase !== 'work') return;
    const next = { rows: puzzle?.fixedRows ?? Math.max(1, Math.min(MOST, rows)), each: Math.max(1, Math.min(MOST, each)) };
    this.plot.patch(next);
    this.view.patch({ message: '', right: null });
    this.lay(next);
  }

  check(): void {
    const { puzzle } = this.view.get();
    if (!puzzle) return;
    const { rows, each } = this.plot.get();
    this.settle(judgeBed(puzzle, rows, each));
  }

  private lay({ rows, each }: PlotView): void {
    this.clearBed();
    const [w, d] = [each * CELL + 0.24, rows * CELL + 0.24];
    const group = new THREE.Group();
    const frame = makeBed(w, d);
    const points: number[] = [];
    for (let c = 1; c < each; c++) points.push((c - each / 2) * CELL, 0, (-rows / 2) * CELL, (c - each / 2) * CELL, 0, (rows / 2) * CELL);
    for (let r = 1; r < rows; r++) points.push((-each / 2) * CELL, 0, (r - rows / 2) * CELL, (each / 2) * CELL, 0, (r - rows / 2) * CELL);
    const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), new THREE.LineBasicMaterial({ color: 0xc79a7c }));
    grid.position.y = BED_TOP - 0.01;
    frame.add(grid);
    group.add(frame);
    const labels = this.view.get().puzzle?.fixedRows ? [] : this.sides(rows, each);
    group.add(...labels);
    this.scene.add(group);
    this.bed = { group, frame, flowers: null, labels };
    this.grow(SPROUT);
  }

  private sides(rows: number, each: number): THREE.Sprite[] {
    const ink = { color: '#2b2350', fill: '#ffffff', border: '#8a6fd8' };
    const tall = (this.tall ? 0.028 : 0.045) * this.distance(rows, each);
    const front = writing(`${each}`, tall, ink);
    front.position.set(0, 0.32, (rows / 2) * CELL + 0.2 + tall);
    const side = writing(`${rows}`, tall, { ...ink, border: '#ff7f7a' });
    side.position.set((-each / 2) * CELL - 0.1 - tall, 0.32, 0);
    for (const { material } of [front, side]) material.depthTest = false;
    return [front, side];
  }

  private distance(rows: number, each: number): number {
    const across = (this.tall ? each * CELL * 1.12 + 2.4 : each * CELL + 3) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect * (this.tall ? 0.92 : this.short ? 0.48 : 0.6));
    return Math.max(8.4, rows * CELL * (this.tall ? 3.8 : 3) + (this.short ? 5.4 : 4), across);
  }

  private grow(size: number): void {
    if (!this.bed) return;
    const { rows, each } = this.plot.get();
    const [name, full] = KINDS[this.view.get().round % KINDS.length]!;
    this.dropFlowers();
    const spots: Spot[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < each; c++) {
      spots.push({ x: (c + 0.5 - each / 2) * CELL, y: BED_TOP - 0.03, z: (r + 0.5 - rows / 2) * CELL, turn: (r * 5 + c * 3) % 6, size: full * size });
    }
    this.bed.flowers = plant(name, spots);
    this.bed.group.add(this.bed.flowers);
  }

  private dropFlowers(): void {
    this.bed?.flowers?.removeFromParent();
    this.bed?.flowers?.children.forEach((c) => (c as THREE.InstancedMesh).dispose());
    if (this.bed) this.bed.flowers = null;
  }

  private clearBed(): void {
    if (!this.bed) return;
    this.dropFlowers();
    this.bed.labels.forEach(erase);
    this.bed.group.removeFromParent();
    disposeScene(this.bed.frame);
    this.bed = null;
  }

  protected celebrate(last: boolean): void {
    this.blooming = true;
    this.person.play('cheer');
    this.cat.play('call');
    sound.play('chest');
    const { rows, each } = this.plot.get();
    for (let i = 0; i < 34; i++) this.sparks.add({ at: new THREE.Vector3((Math.random() - 0.5) * each * CELL, BED_TOP + 0.3, (Math.random() - 0.5) * rows * CELL), going: [range(Math.random, -0.4, 0.4), range(Math.random, 1.4, 2.8), range(Math.random, -0.4, 0.4)], pull: -2, drag: 0.6, color: [0xffd23e, 0xff8fc4, 0xffffff, 0xb48bf0][i % 4]!, size: 0.3, life: 1.5, shape: i % 3 ? 'star' : 'heart' });
    if (last) this.party = 4;
  }

  private keep(): void {
    if (!this.bed) return;
    const at = this.done.length;
    this.bed.labels.forEach(erase);
    this.bed.labels = [];
    this.done.push({ group: this.bed.group, to: new THREE.Vector3((at - (BEDS - 1) / 2) * 2.5, 0, -6.4 - (at % 2) * 0.8) });
    this.bed = null;
  }

  protected override begin(round: number): void {
    if (this.view.get().puzzle && round > 0) this.keep();
    super.begin(round);
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.tick(dt);
    if (this.blooming && this.bloom < 1) {
      this.bloom = Math.min(1, this.bloom + dt / 0.7);
      const t = this.bloom;
      this.grow(SPROUT + (1 + 0.35 * Math.sin(t * Math.PI)) * t * SPROUT);
    }
    for (const { group, to } of this.done) {
      group.position.lerp(to, 1 - Math.exp(-3 * dt));
      group.scale.setScalar(damp(group.scale.x, 0.36, 3, dt));
    }
    if (this.party > 0) {
      this.party -= dt;
      for (let i = 0; i < 3; i++) this.sparks.add({ at: new THREE.Vector3(range(Math.random, -4, 4), range(Math.random, 3, 5), range(Math.random, -3, 2)), going: [range(Math.random, -0.6, 0.6), -0.8, 0], pull: -0.6, drag: 0.4, color: [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff][Math.floor(Math.random() * 5)]!, size: 0.18, life: 3, shape: 'paper' });
    }
    this.sparks.update(dt);
    const { rows, each } = this.plot.get();
    const [wide, deep] = [each * CELL, rows * CELL];
    this.person.object.position.x = damp(this.person.object.position.x, -wide / 2 - (this.tall ? 0.8 : 1.7), 5, dt);
    this.person.object.position.z = damp(this.person.object.position.z, -deep / 2 + 0.1, 5, dt);
    this.person.object.rotation.y = 0.5;
    this.cat.object.position.set(damp(this.cat.object.position.x, wide / 2 + (this.tall ? 0.6 : 1.2), 5, dt), 0, this.person.object.position.z + 0.3);
    this.cat.object.rotation.y = -0.5;
    this.person.update(dt);
    this.cat.update(dt);

    this.far = damp(this.far, this.distance(rows, each), 3.5, dt);
    const lean = 0.86;
    this.camera.position.set(0, Math.sin(lean) * this.far, Math.cos(lean) * this.far);
    this.camera.lookAt(0, 0.1, 0);
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.tall = this.camera.aspect < 0.85;
    this.short = isShort(w, h);
    frame(this.camera, w, h, 0, h * (this.short ? 0.02 : this.tall ? -0.07 : -0.095));
  }

  dispose(): void {
    this.bed?.labels.forEach(erase);
    this.person.dispose();
    this.cat.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
