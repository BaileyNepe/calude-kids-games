import * as THREE from 'three';
import { assemble } from '../../art/places';
import { plant } from '../../art/nature';
import { box, paint, softBox, solid, tube } from '../../art/shape';
import { SANDSTONE } from '../../art/stones';
import { Cell } from '../../engine/cell';
import { damp, fbm, makeRng, range, smoothstep } from '../../engine/math';
import { sound } from '../../engine/sound';
import { themeFor } from '../../island/themes';
import { Workshop, type Kit } from '../workshop';
import { BLOCKS, FITS, judgeBlocks, makeQuarry, PYRAMID_LEVELS, type Quarry } from './blocks';

export const LAYERS = 5;
const DESERT = 7;
const BASE = 5.6;
const TALL = 0.72;
const SITE = new THREE.Vector3(0, 0, -2.6);
const STONE = 0.86;
const FRONT = 2.35;

interface Stone {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  home: THREE.Vector3;
  to: THREE.Vector3 | null;
  wait: number;
  t: number;
}

interface Layer {
  group: THREE.Group;
  up: number;
}

function dunes(): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(170, 170, 130, 130).rotateX(-Math.PI / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [low, high, color] = [new THREE.Color(0xf3c56c), new THREE.Color(0xffe6a6), new THREE.Color()];
  for (let i = 0; i < place.count; i++) {
    const [x, z] = [place.getX(i), place.getZ(i)];
    const out = Math.hypot(x, z + 1);
    const wave = fbm(x * 0.05 + 4, z * 0.09, 3);
    place.setY(i, smoothstep(9, 26, out) * wave * (z < 0 ? 7 : 2.4) - 0.02);
    color.lerpColors(low, high, smoothstep(0.25, 0.72, fbm(x * 0.24, z * 0.5 + 8, 3))).toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const ground = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  return ground;
}

function makeLayer(i: number): THREE.Group {
  const group = new THREE.Group();
  const count = LAYERS - i;
  const wide = BASE * (count / LAYERS);
  const cell = wide / count;
  for (let x = 0; x < count; x++) for (let z = 0; z < count; z++) {
    if (x > 0 && z > 0 && x < count - 1 && z < count - 1) continue;
    const color = SANDSTONE[(x * 2 + z + i) % SANDSTONE.length]!;
    group.add(solid(softBox(cell - 0.03, TALL - 0.03, cell - 0.03, 0.05), paint(color, { roughness: 0.95 }), (x + 0.5) * cell - wide / 2, TALL / 2, (z + 0.5) * cell - wide / 2));
  }
  group.position.copy(SITE).setY(0.12 + i * TALL);
  return group;
}

function palm(x: number, z: number, tall: number, lean: number): THREE.Group {
  const group = new THREE.Group();
  const [bark, leaf] = [paint(0xc98f5a), paint(0x4fb85a, { side: THREE.DoubleSide })];
  let at = new THREE.Vector3();
  for (let i = 0; i < 7; i++) {
    const next = at.clone().add(new THREE.Vector3(lean * (0.05 + i * 0.03), tall / 7, 0));
    const piece = solid(tube(0.15 - i * 0.009, tall / 7 + 0.03, 0.18 - i * 0.009), bark);
    piece.position.copy(at).add(next).multiplyScalar(0.5);
    group.add(piece);
    at = next;
  }
  for (let i = 0; i < 8; i++) {
    const frond = new THREE.PlaneGeometry(1.75, 0.42, 8, 2).translate(0.9, 0, 0);
    const place = frond.getAttribute('position');
    for (let v = 0; v < place.count; v++) {
      const out = place.getX(v) / 1.75;
      place.setXYZ(v, place.getX(v), 0.32 * Math.sin(out * 2.4) - out * out * 0.95 - Math.abs(place.getY(v)) * 0.5, place.getY(v) * Math.sin(Math.min(1, out * 1.05) * Math.PI) * 1.7);
    }
    frond.computeVertexNormals();
    const one = solid(frond, leaf);
    one.position.copy(at);
    one.rotation.y = (i / 8) * Math.PI * 2 + 0.3;
    group.add(one);
  }
  group.position.set(x, 0, z);
  return group;
}

export class Pyramid extends Workshop<Quarry> {
  readonly picked = new Cell<number[]>([]);
  private stones: Stone[] = [];
  private readonly layers: Layer[] = [];
  private readonly shape = softBox(STONE, STONE, STONE, 0.08);
  private readonly cap: THREE.Mesh;
  private capped = 0;

  constructor(kit: Kit) {
    const theme = themeFor(DESERT);
    super({ ...kit, theme }, { rounds: LAYERS, levels: PYRAMID_LEVELS, make: makeQuarry, reach: 9, pause: 2.8 });
    this.shape.userData.shared = true;
    const rng = makeRng(14);
    const rocks = Array.from({ length: 16 }, () => {
      const turn = range(rng, 0.6, 5.7);
      const out = range(rng, 7, 13);
      return { x: Math.sin(turn) * out, z: Math.cos(turn) * out - 1, turn: turn * 3, size: range(rng, 0.35, 0.9) };
    });
    this.cap = solid(new THREE.ConeGeometry(0.86, 0.95, 4).rotateY(Math.PI / 4).translate(0, 0.475, 0), paint(0xffd23e, { metalness: 0.45, roughness: 0.25, emissive: 0x7a4a00 }));
    this.cap.visible = false;
    this.scene.add(
      dunes(), plant('Rock_Medium_1', rocks), palm(-6.4, -1.6, 4, 1), palm(-7.5, -3.4, 3.1, -0.6), palm(6.9, -2.7, 3.7, -1),
      solid(box(BASE + 0.9, 0.14, BASE + 0.9), 0xe9b45a, SITE.x, 0.06, SITE.z), this.cap,
      assemble([{ name: 'Barrel', x: 5, z: 0.4, size: 0.8 }, { name: 'Crate_Wooden', x: 5.7, z: -0.3, size: 0.8, turn: 0.4 }]),
    );
    this.person.object.position.set(-4.5, 0, 1.3);
    this.person.object.rotation.y = 0.6;
    this.cat.object.position.set(4.5, 0, 1.6);
    this.cat.object.rotation.y = -0.6;
    this.begin(0);
  }

  protected show(quarry: Quarry | null): void {
    this.clear();
    this.busy.set(false);
    this.picked.set([]);
    this.person.play('idle');
    this.cat.play('sit');
    this.heart.set(0, 3, 0);
    if (!quarry) return;
    this.stones = quarry.blocks.map((_, i) => {
      const material = paint(SANDSTONE[i % SANDSTONE.length]!, { roughness: 0.95 });
      const mesh = new THREE.Mesh(this.shape, material);
      mesh.castShadow = mesh.receiveShadow = true;
      const home = new THREE.Vector3((i - (BLOCKS - 1) / 2) * 1.12, STONE / 2, FRONT);
      mesh.position.copy(home).setY(4 + i * 0.5);
      this.scene.add(mesh);
      return { mesh, home, to: null, wait: 0, t: 0 };
    });
  }

  private clear(): void {
    for (const { mesh } of this.stones) {
      mesh.removeFromParent();
      mesh.material.dispose();
    }
    this.stones = [];
  }

  toggle(i: number): void {
    const { puzzle } = this.view.get();
    if (!puzzle?.blocks[i] || !this.working) return;
    const picked = this.picked.get();
    const has = picked.includes(i);
    if (!has && picked.length >= FITS) return;
    this.picked.set(has ? picked.filter((n) => n !== i) : [...picked, i]);
    this.quiet();
    sound.play(has ? 'tap' : 'pop');
  }

  build(): void {
    const { puzzle } = this.view.get();
    const picked = this.picked.get();
    if (!puzzle || !this.working || !picked.length) return;
    this.settle(judgeBlocks(puzzle, picked));
  }

  protected override celebrate(last: boolean): void {
    super.celebrate(last);
    const layer = this.layers.length;
    const y = 0.12 + layer * TALL + TALL / 2;
    this.picked.get().forEach((id, i) => {
      const stone = this.stones[id];
      if (stone) Object.assign(stone, { to: new THREE.Vector3((i - 1) * 1.1 * (1 - layer / LAYERS), y, SITE.z), wait: i * 0.22, t: 0 });
    });
    this.later(1.15, () => {
      const group = makeLayer(layer);
      this.layers.push({ group, up: 0 });
      this.scene.add(group);
      for (const { mesh, to } of this.stones) if (to) mesh.visible = false;
      sound.play('thud');
      const wide = (BASE * (LAYERS - layer)) / LAYERS / 2;
      for (let i = 0; i < 26; i++) this.sparks.add({ at: new THREE.Vector3(range(Math.random, -wide, wide), y - TALL / 2, SITE.z + wide), going: [range(Math.random, -1.4, 1.4), range(Math.random, 0.2, 1), range(Math.random, 0.3, 1.5)], color: [0xffe3a8, 0xf6d08a, 0xffffff][i % 3]!, size: range(Math.random, 0.5, 1), life: 1.1, shape: 'puff', drag: 1.6, grow: 0.9 });
      if (last) this.later(0.55, () => this.crown());
    });
  }

  private crown(): void {
    this.cap.position.copy(SITE).setY(0.12 + LAYERS * TALL + 3.5);
    this.cap.visible = true;
    this.capped = 1;
    sound.play('chest');
    this.burst(new THREE.Vector3(SITE.x, LAYERS * TALL + 1, SITE.z + 0.6), 40, [0xffd23e, 0xffffff, 0xffe99a], 'star', 0.4);
  }

  protected act(dt: number, time: number): void {
    const { puzzle, misses, right } = this.view.get();
    const picked = this.picked.get();
    this.stones.forEach((stone, i) => {
      const { mesh, home } = stone;
      if (stone.to) {
        if ((stone.wait -= dt) > 0) return;
        stone.t = Math.min(1, stone.t + dt / 0.62);
        const from = home.clone().setY(home.y + 0.55);
        mesh.position.lerpVectors(from, stone.to, stone.t);
        mesh.position.y += Math.sin(stone.t * Math.PI) * 2.2;
        mesh.rotation.y = stone.t * Math.PI;
        return;
      }
      const on = picked.includes(i);
      const y = home.y + (on ? 0.55 + Math.sin(time * 3 + i) * 0.05 : 0);
      mesh.position.y = damp(mesh.position.y, y, 9, dt);
      const wrong = on && right === false && misses > 0 && puzzle?.blocks[i]?.fits === false;
      mesh.position.x = home.x + (wrong ? Math.sin(time * 40) * 0.02 : 0);
      mesh.material.emissive.setHex(wrong ? 0xff3a4a : 0xffb020);
      mesh.material.emissiveIntensity = damp(mesh.material.emissiveIntensity, on ? 0.38 : 0, 10, dt);
    });
    for (const layer of this.layers) {
      layer.up = Math.min(1, layer.up + dt / 0.4);
      const t = layer.up;
      layer.group.scale.setScalar(t * (1 + 0.22 * Math.sin(t * Math.PI)) || 0.01);
    }
    if (this.capped) this.cap.position.y = damp(this.cap.position.y, 0.12 + LAYERS * TALL, 5, dt);
  }

  protected aim(): void {
    this.shoot({ at: new THREE.Vector3(0, this.short ? -0.9 : this.tall ? 0.6 : 1.1, 0), wide: this.tall ? 7.6 : 10.6, high: this.short ? 8.6 : 6, lean: 0.24 });
  }

  override dispose(): void {
    this.clear();
    this.shape.dispose();
    super.dispose();
  }
}
