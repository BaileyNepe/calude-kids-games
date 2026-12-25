import * as THREE from 'three';
import { plant, type Spot } from '../../art/nature';
import { makeRng, range } from '../../engine/math';
import { rainbowArch } from '../../island/extras';
import type { Theme } from '../../island/themes';
import { makeWater } from '../../island/water';

const STRIP = 230;
const WAVE = 780 / 90;

function islets({ land, blossom, leaves, bushes: berries, tufts: greens }: Theme): THREE.Group {
  const rng = makeRng(77);
  const pick = (list: number[]): number => list[Math.floor(rng() * list.length)]!;
  const group = new THREE.Group();
  const mounds: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const near = i % 4 < 2;
    mounds.push({ x: side * (near ? range(rng, 13, 20) : range(rng, 27, 58)), z: -((i + 0.5) / 26) * STRIP + range(rng, -3, 3), r: near ? range(rng, 2.6, 4.4) : range(rng, 5, 9) });
  }
  const dome = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const sand = new THREE.InstancedMesh(dome, new THREE.MeshStandardMaterial({ color: land.sand, roughness: 1 }), mounds.length);
  const grass = new THREE.InstancedMesh(dome, new THREE.MeshStandardMaterial({ color: land.grass, roughness: 1 }), mounds.length);
  sand.receiveShadow = grass.receiveShadow = true;
  const place = new THREE.Object3D();
  const trees: Record<string, Spot[]> = { TwistedTree_1: [], TwistedTree_3: [], CommonTree_3: [], CommonTree_1: [] };
  const bushes: Spot[] = [];
  const blooms: Spot[] = [];
  const flowers: Spot[] = [];
  const tufts: Spot[] = [];
  const rocks: Spot[] = [];
  const names = Object.keys(trees);
  mounds.forEach(({ x, z, r }, i) => {
    const tall = 0.75 + r * 0.09;
    place.position.set(x, -0.25, z);
    place.scale.set(r, tall, r);
    place.updateMatrix();
    sand.setMatrixAt(i, place.matrix);
    place.position.set(x, -0.18, z);
    place.scale.set(r * 0.8, tall + 0.14, r * 0.8);
    place.updateMatrix();
    grass.setMatrixAt(i, place.matrix);
    const top = (dx: number, dz: number): number => (tall + 0.14) * Math.sqrt(Math.max(0, 1 - (dx * dx + dz * dz) / (r * 0.8) ** 2)) - 0.2;
    const spot = (far: number, size: number, tint = 0): Spot => {
      const turn = rng() * 6.28;
      const out = Math.sqrt(rng()) * r * 0.8 * far;
      const [dx, dz] = [Math.sin(turn) * out, Math.cos(turn) * out];
      return { x: x + dx, y: top(dx, dz), z: z + dz, turn: rng() * 6.28, size, tint };
    };
    const name = names[i % names.length]!;
    const twisted = name.startsWith('Twisted');
    trees[name]!.push(spot(0.2, (twisted ? 0.3 : 0.6) * (0.55 + r * 0.075), pick(twisted ? blossom : leaves)));
    bushes.push(spot(0.75, range(rng, 0.45, 0.8), pick(berries)));
    blooms.push(spot(0.75, range(rng, 0.45, 0.75), pick(greens)));
    for (let k = 0; k < 5; k++) flowers.push(spot(0.85, range(rng, 0.2, 0.3)));
    for (let k = 0; k < 14; k++) tufts.push(spot(0.92, range(rng, 0.14, 0.24), pick(greens)));
    const turn = rng() * 6.28;
    rocks.push({ x: x + Math.sin(turn) * r, y: -0.25, z: z + Math.cos(turn) * r, turn, size: range(rng, 0.5, 0.95) });
  });
  sand.computeBoundingSphere();
  grass.computeBoundingSphere();
  group.add(sand, grass);
  for (const [name, spots] of Object.entries(trees)) group.add(plant(name, spots, false));
  group.add(plant('Bush_Common', bushes, false), plant('Bush_Common_Flowers', blooms, false), plant('Flower_3_Group', flowers, false), plant('Grass_Common_Short', tufts, false), plant('Rock_Medium_1', rocks, false));
  return group;
}

export class Sea {
  readonly object = new THREE.Group();
  private readonly water: THREE.Mesh;
  private readonly strips: THREE.Group[];
  private readonly rainbow = rainbowArch(88, 22);

  constructor(theme: Theme) {
    this.water = makeWater(theme, 1.5);
    const first = islets(theme);
    this.strips = [first, first.clone()];
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(780, 780).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: theme.sea.middle }));
    bed.position.y = -3;
    this.water.add(bed);
    this.object.add(this.water, this.rainbow, ...this.strips);
    this.follow(0);
  }

  follow(z: number): void {
    this.water.position.z = Math.round(z / WAVE) * WAVE;
    this.rainbow.position.set(0, -4, z - 190);
    const lap = Math.floor((-z - 12) / STRIP);
    this.strips.forEach((strip, i) => (strip.position.z = -(lap + ((((i - lap) % 2) + 2) % 2)) * STRIP));
  }
}
