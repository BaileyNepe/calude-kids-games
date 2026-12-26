import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeMeadow } from '../../art/meadow';
import { box, paint, softBox, solid, tube } from '../../art/shape';
import { makeFactory, SWEET_COLORS, type SweetColor } from '../../art/sweets';
import { Cell } from '../../engine/cell';
import { damp } from '../../engine/math';
import { sound } from '../../engine/sound';
import { disposeScene } from '../../engine/stage';
import { PASTELS, Workshop, type Kit } from '../workshop';
import { FACTORY_LEVELS, judgeBatch, makeBatch, type Batch } from './boxes';

export const BATCHES = 5;
const CELL = 0.4;
const TOP = 0.92;
const MOST = 240;
const WALL = 0.07;
const ACROSS = 4;

interface Tray {
  x: number;
  z: number;
  columns: number;
  rows: number;
  slots: number;
}

interface Laid {
  trays: Tray[];
  sweets: { x: number; z: number; y: number; color: SweetColor }[];
}

function stripes(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#8a7bc8';
  pen.fillRect(0, 0, 256, 64);
  pen.fillStyle = '#9a8cd6';
  pen.fillRect(0, 0, 128, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(9, 1);
  return map;
}

const middle = (tray: Tray, column: number, row: number): { x: number; z: number } => ({ x: tray.x + (column + 0.5 - tray.columns / 2) * CELL, z: tray.z + (row + 0.5 - tray.rows / 2) * CELL });

export class Factory extends Workshop<Batch> {
  readonly given = new Cell<number[]>([]);
  private readonly line = new THREE.Group();
  private readonly belt = stripes();
  private readonly shells: THREE.InstancedMesh;
  private readonly wraps: THREE.InstancedMesh;
  private readonly falls: number[] = Array<number>(MOST).fill(0);
  private laid: Laid = { trays: [], sweets: [] };
  private boxes: THREE.Group | null = null;
  private lids: THREE.Group | null = null;
  private shape = '';
  private slide = -11;
  private to = 0;
  private deep = 2;
  private lidDrop = 0;

  constructor(kit: Kit) {
    super(kit, { rounds: BATCHES, levels: FACTORY_LEVELS, make: makeBatch, reach: 8, pause: 2.8 });
    const end = (side: number): THREE.BufferGeometry => new THREE.ConeGeometry(0.095, 0.12, 9).rotateZ((side * Math.PI) / 2).translate(side * 0.15, 0, 0);
    this.shells = new THREE.InstancedMesh(new THREE.SphereGeometry(0.128, 18, 12), paint(0xffffff, { roughness: 0.22 }), MOST);
    this.wraps = new THREE.InstancedMesh(mergeGeometries([end(-1), end(1)])!, paint(0xffffff, { roughness: 0.4 }), MOST);
    for (const mesh of [this.shells, this.wraps]) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.line.add(mesh);
    }
    const works = makeFactory();
    works.position.set(-1.2, 0, -4.9);
    works.scale.setScalar(1.35);
    this.scene.add(makeMeadow(kit.theme, 6.2, 23), works, this.table(), this.line);
    this.person.object.position.set(-4.9, 0, 1.4);
    this.person.object.rotation.y = 0.7;
    this.cat.object.position.set(4.8, 0, 1.7);
    this.cat.object.rotation.y = -0.6;
    this.begin(0);
  }

  private table(): THREE.Group {
    const group = new THREE.Group();
    const [side, leg, roller] = [paint(0xff8fbf, { roughness: 0.5 }), paint(0xffffff), paint(0xe8e2fa, { roughness: 0.4 })];
    const top = solid(box(26, 0.1, 3.5), paint(0xffffff, { map: this.belt, roughness: 0.8 }), 0, TOP - 0.05, 0.2);
    group.add(top);
    for (const z of [-1.62, 2.02]) group.add(solid(box(26, 0.24, 0.16), side, 0, TOP - 0.06, z));
    for (let x = -12; x <= 12; x += 3) for (const z of [-1.4, 1.8]) group.add(solid(tube(0.1, TOP), leg, x, TOP / 2 - 0.1, z));
    for (let x = -12.5; x <= 12.5; x += 1) group.add(solid(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 14).rotateX(Math.PI / 2), roller, x, TOP - 0.06, 2.11));
    return group;
  }

  protected show(batch: Batch | null): void {
    this.busy.set(false);
    this.shape = '';
    this.clear();
    this.given.set(batch ? batch.knobs.map((k) => k.start) : []);
    this.falls.fill(0);
    this.person.play('idle');
    this.cat.play('sit');
    this.heart.set(0, 2.6, 0.5);
    this.slide = -11;
    this.to = 0;
    this.lay();
  }

  private plan(): Laid {
    const { puzzle } = this.view.get();
    const given = this.given.get();
    if (!puzzle) return { trays: this.trays(1, 5, 2), sweets: [] };
    if (puzzle.kind === 'mix') {
      const slots = puzzle.size ?? puzzle.knobs[0]!.most;
      const columns = slots > 24 ? 10 : slots > 12 ? 8 : slots > 8 ? 5 : 4;
      const trays = this.trays(1, columns, Math.ceil(slots / columns));
      trays[0]!.slots = puzzle.size ?? 0;
      const colors = given.flatMap((n, i) => Array<SweetColor>(n).fill(puzzle.knobs[i]!.color!));
      return { trays, sweets: colors.slice(0, MOST).map((color, i) => ({ ...middle(trays[0]!, i % columns, Math.floor(i / columns)), y: 0, color })) };
    }
    const spareToo = puzzle.knobs[0]!.name === 'Full boxes';
    const [count, second] = given as [number, number];
    const each = spareToo ? (puzzle.sweets - puzzle.want[1]!) / puzzle.want[0]! : second;
    const most = spareToo ? each : puzzle.knobs[1]!.most;
    const columns = most > 12 ? 4 : most > 4 ? 3 : 2;
    const color: SweetColor = (['pink', 'mint', 'lemon', 'violet'] as const)[this.view.get().round % 4]!;
    const trays = this.trays(count, columns, Math.ceil(most / columns), spareToo && second > 0);
    const sweets = trays.flatMap((tray) => Array.from({ length: each }, (_, i) => ({ ...middle(tray, i % columns, Math.floor(i / columns)), y: 0, color })));
    if (spareToo) for (let i = 0; i < second; i++) sweets.push({ x: (i - (second - 1) / 2) * CELL * 1.1, z: this.deep / 2 + 0.12, y: -0.08, color });
    return { trays, sweets: sweets.slice(0, MOST) };
  }

  private trays(count: number, columns: number, rows: number, loose = false): Tray[] {
    const [wide, deep] = [columns * CELL + 0.34, rows * CELL + 0.34];
    const lines = Math.max(1, Math.ceil(count / ACROSS));
    this.deep = lines * deep + (loose ? 0.4 : 0);
    return Array.from({ length: count }, (_, i) => {
      const line = Math.floor(i / ACROSS);
      const here = Math.min(ACROSS, count - line * ACROSS);
      return { x: ((i % ACROSS) - (here - 1) / 2) * wide, z: (line - (lines - 1) / 2) * deep - (loose ? 0.2 : 0), columns, rows, slots: 0 };
    });
  }

  private lay(): void {
    const before = this.laid.sweets.length;
    this.laid = this.plan();
    const shape = JSON.stringify(this.laid.trays);
    if (shape !== this.shape) {
      this.shape = shape;
      this.clear();
      this.boxes = this.open(this.laid.trays);
      this.line.add(this.boxes);
    }
    const { sweets } = this.laid;
    for (let i = before; i < sweets.length; i++) this.falls[i] = 1.5 + (i - before) * 0.12;
    const tint = new THREE.Color();
    sweets.forEach(({ color }, i) => this.shells.setColorAt(i, tint.set(SWEET_COLORS[color])));
    if (this.shells.instanceColor) this.shells.instanceColor.needsUpdate = true;
    this.shells.count = this.wraps.count = sweets.length;
  }

  private open(trays: Tray[]): THREE.Group {
    const group = new THREE.Group();
    const [card, inside, hole] = [paint(0xffffff, { roughness: 0.7 }), paint(0xffe3f0), paint(0xf3b9d6)];
    const dimple = new THREE.CircleGeometry(0.135, 22).rotateX(-Math.PI / 2);
    trays.forEach(({ x, z, columns, rows, slots }) => {
      const [w, d] = [columns * CELL + 0.12, rows * CELL + 0.12];
      group.add(solid(box(w, 0.04, d), inside, x, TOP + 0.02, z));
      for (const side of [-1, 1]) group.add(solid(box(w + WALL, side > 0 ? 0.12 : 0.26, WALL), card, x, TOP + (side > 0 ? 0.06 : 0.13), z + (side * d) / 2), solid(box(WALL, 0.26, d + WALL), card, x + (side * w) / 2, TOP + 0.13, z));
      if (!slots) return;
      const dots = new THREE.InstancedMesh(dimple, hole, slots);
      const at = new THREE.Matrix4();
      for (let i = 0; i < slots; i++) {
        const spot = middle({ x, z, columns, rows, slots }, i % columns, Math.floor(i / columns));
        dots.setMatrixAt(i, at.makeTranslation(spot.x, TOP + 0.045, spot.z));
      }
      dots.receiveShadow = true;
      group.add(dots);
    });
    return group;
  }

  private cover(): void {
    this.lids = new THREE.Group();
    const [ribbon, bow] = [paint(0xffffff), paint(0xffd23e, { roughness: 0.4 })];
    this.laid.trays.forEach(({ x, z, columns, rows }, i) => {
      const [w, d] = [columns * CELL + 0.26, rows * CELL + 0.26];
      const lid = new THREE.Group();
      lid.add(solid(softBox(w, d, 0.14, 0.05).rotateX(-Math.PI / 2), paint(PASTELS[i % PASTELS.length]!, { roughness: 0.6 })), solid(box(0.12, 0.15, d + 0.01), ribbon), solid(box(w + 0.01, 0.15, 0.12), ribbon));
      for (const side of [-1, 1]) {
        const loop = solid(new THREE.TorusGeometry(0.11, 0.04, 8, 18), bow, side * 0.11, 0.16, 0);
        loop.rotation.set(0.5, side * 0.6, 0);
        lid.add(loop);
      }
      lid.position.set(x, TOP + 0.3, z);
      this.lids!.add(lid);
    });
    this.lidDrop = 1.7;
    this.lids.position.y = this.lidDrop;
    this.line.add(this.lids);
  }

  private clear(): void {
    for (const group of [this.boxes, this.lids]) {
      if (!group) continue;
      group.removeFromParent();
      disposeScene(group);
    }
    this.boxes = this.lids = null;
  }

  get left(): number | null {
    const { puzzle } = this.view.get();
    if (puzzle?.kind !== 'mix') return null;
    return (puzzle.size ?? puzzle.knobs[0]!.most) - this.given.get().reduce((a, b) => a + b, 0);
  }

  set(i: number, value: number): void {
    const { puzzle } = this.view.get();
    const dial = puzzle?.knobs[i];
    if (!dial || dial.fixed || !this.working) return;
    const given = this.given.get();
    const room = this.left ?? dial.most;
    const next = Math.min(THREE.MathUtils.clamp(value, dial.least, dial.most), given[i]! + Math.max(0, room));
    if (next === given[i]) return;
    this.given.set(given.map((n, k) => (k === i ? next : n)));
    this.lay();
    this.quiet();
    sound.play(next > given[i]! ? 'pop' : 'tap');
  }

  pack(): void {
    const { puzzle } = this.view.get();
    if (!puzzle || !this.working) return;
    this.settle(judgeBatch(puzzle, this.given.get()));
  }

  protected override celebrate(last: boolean): void {
    super.celebrate(last);
    this.cover();
    this.later(0.45, () => {
      sound.play('thud');
      this.burst(new THREE.Vector3(0, TOP + 0.7, 0.8), 28, [0xff6fb0, 0xffd23e, 0x5fe0d8, 0xffffff], 'star');
    });
    this.later(1.35, () => (this.to = 12));
  }

  protected act(dt: number): void {
    const before = this.slide;
    this.slide = this.to > 0 ? Math.min(this.to, this.slide + dt * 9) : damp(this.slide, 0, 5, dt);
    this.belt.offset.x -= ((this.slide - before) / 26) * this.belt.repeat.x;
    this.line.position.x = this.slide;
    if (this.lids) {
      this.lidDrop = Math.max(0, this.lidDrop - dt * 4.4);
      this.lids.position.y = this.lidDrop;
    }
    const place = new THREE.Object3D();
    const { sweets } = this.laid;
    sweets.forEach(({ x, y, z }, i) => {
      if (this.falls[i]! > 0) this.falls[i] = Math.max(0, this.falls[i]! - dt * 5.5);
      place.position.set(x, TOP + 0.17 + y + Math.min(1.5, this.falls[i]!), z);
      place.scale.setScalar(this.falls[i]! > 1.5 ? 0.0001 : 1);
      place.rotation.y = 0.35 * Math.sin(i * 2.1);
      place.updateMatrix();
      this.shells.setMatrixAt(i, place.matrix);
      this.wraps.setMatrixAt(i, place.matrix);
    });
    this.shells.instanceMatrix.needsUpdate = this.wraps.instanceMatrix.needsUpdate = true;
  }

  protected aim(): void {
    this.shoot({ at: new THREE.Vector3(0, TOP + 0.35, 0.1), wide: this.tall ? 5.2 : 8.4, high: 3.5, lean: 0.72 });
  }

  override dispose(): void {
    this.clear();
    this.belt.dispose();
    super.dispose();
  }
}
