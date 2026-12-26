import * as THREE from 'three';
import { BED_TOP, makeBed } from '../art/bed';
import { plant, type Spot } from '../art/nature';
import { assemble } from '../art/places';
import { makeRng, range } from '../engine/math';
import { outside, POND_SIZE, STONES, type Box, type Land } from './land';
import type { Theme } from './themes';

export function makePatch({ tufts }: Theme, land: Land, plot: Box): THREE.Group {
  const group = new THREE.Group();
  const kinds: Record<string, Spot[]> = { Flower_3_Single: [], Flower_4_Single: [], Bush_Common_Flowers: [] };
  const names = Object.keys(kinds);
  [-1.25, 1.25].forEach((z, back) =>
    [-2.45, 0, 2.45].forEach((x, i) => {
      const bed = makeBed(2, 1.8);
      bed.position.set(x, 0, z);
      group.add(bed);
      const kind = names[(i + back * 2) % names.length]!;
      const [across, deep, size] = kind.startsWith('Bush') ? [3, 2, 0.24] : [4, 3, kind === 'Flower_4_Single' ? 0.24 : 0.28];
      for (let a = 0; a < across; a++) for (let b = 0; b < deep; b++) {
        kinds[kind]!.push({ x: x + ((a + 0.5) / across - 0.5) * 1.7, y: BED_TOP - 0.03, z: z + ((b + 0.5) / deep - 0.5) * 1.5, turn: a * 2 + b, size, tint: tufts[(a + b) % tufts.length]! });
      }
    }),
  );
  for (const name of names) group.add(plant(name, kinds[name]!));
  group.add(assemble([
    { name: 'Bucket_Wooden_1', x: 3.4, z: 2.75, size: 1 },
    { name: 'FarmCrate_Carrot', x: -3.35, z: 2.8, turn: 0.3, size: 0.95 },
    { name: 'Barrel', x: -3.3, z: -2.55, size: 0.85 },
  ]));
  group.position.set(plot.x, land.height(plot.x, plot.z) - 0.04, plot.z);
  group.rotation.y = plot.turn;
  return group;
}

export const STONE_GAP = 1.12;

export function makePond({ tufts }: Theme, land: Land): THREE.Group {
  const { pond } = land;
  const group = new THREE.Group();
  const rng = makeRng(5);
  const stone = new THREE.MeshStandardMaterial({ color: 0xd9cfe6, roughness: 0.95 });
  const count = 7;
  const stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.47, 0.54, 0.5, 9), stone, count);
  const place = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    place.position.set(range(rng, -0.08, 0.08), STONES.top - 0.25, (i - (count - 1) / 2) * STONE_GAP);
    place.rotation.y = rng() * 6;
    place.scale.set(range(rng, 0.95, 1.08), 1, range(rng, 0.95, 1.08));
    place.updateMatrix();
    stones.setMatrixAt(i, place.matrix);
  }
  stones.castShadow = stones.receiveShadow = true;
  const reeds: Spot[] = Array.from({ length: 30 }, () => {
    const turn = rng() * Math.PI * 2;
    const out = POND_SIZE + range(rng, -0.1, 0.5);
    return { x: Math.cos(turn) * out, z: Math.sin(turn) * out, turn: rng() * 6, size: range(rng, 0.35, 0.55), tint: tufts[Math.floor(rng() * tufts.length)]! };
  }).filter(({ x }) => Math.abs(x) > 1.1).map((spot) => {
    const { x, z } = outside(pond, spot.x, spot.z);
    return { ...spot, y: land.height(x, z) - 0.03 };
  });
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 22, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x4fbf6a, roughness: 0.6 }), 9);
  for (let i = 0; i < 9; i++) {
    const [turn, out] = [i * 0.7 + 0.35, range(rng, 1.6, 2.7)];
    place.position.set(Math.cos(turn) * out, 0.075, Math.sin(turn) * out);
    if (Math.abs(place.position.x) < 0.95) place.position.x = Math.sign(place.position.x || 1) * range(rng, 1.1, 2);
    place.rotation.y = rng() * 6;
    place.scale.setScalar(range(rng, 0.7, 1.25));
    place.updateMatrix();
    pads.setMatrixAt(i, place.matrix);
  }
  pads.renderOrder = 2;
  group.add(stones, plant('Grass_Wispy_Short', reeds, false), pads);
  group.position.set(pond.x, 0, pond.z);
  group.rotation.y = pond.turn;
  return group;
}
