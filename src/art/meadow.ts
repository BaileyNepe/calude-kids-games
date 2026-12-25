import * as THREE from 'three';
import { fbm, makeRng, range, smoothstep } from '../engine/math';
import type { Theme } from '../island/themes';
import { plant, type Spot } from './nature';

export function makeMeadow({ land, tufts, blossom, leaves, bushes }: Theme, clear: number, seed = 5, grassFrom = clear): THREE.Group {
  const rng = makeRng(seed);
  const pick = (list: number[], i: number): number => list[i % list.length]!;
  const ring = (count: number, near: number, far: number, size: [number, number], tints: number[]): Spot[] =>
    Array.from({ length: count }, () => {
      const turn = rng() * Math.PI * 2;
      const out = near + Math.sqrt(rng()) * (far - near);
      return { x: Math.sin(turn) * out, z: Math.cos(turn) * out, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! };
    });
  const shape = new THREE.PlaneGeometry(150, 150, 150, 150).rotateX(-Math.PI / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [grass, bright, color] = [new THREE.Color(land.grass), new THREE.Color(land.bright), new THREE.Color()];
  for (let i = 0; i < place.count; i++) color.lerpColors(grass, bright, smoothstep(0.35, 0.62, fbm(place.getX(i) * 0.45 + 20, place.getZ(i) * 0.45 + 20, 3))).toArray(colors, i * 3);
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const floor = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  floor.receiveShadow = true;
  const behind = (spots: Spot[]): Spot[] => spots.filter((s) => s.z < 1);
  const group = new THREE.Group();
  group.add(
    floor,
    plant('Grass_Common_Short', ring(800 + Math.round((clear - grassFrom) * 90), grassFrom, clear + 9, [0.12, 0.22], tufts), false),
    plant('Flower_3_Group', ring(56, clear + 0.4, clear + 7, [0.16, 0.25], [0]), false),
    plant('Flower_4_Group', ring(28, clear + 0.4, clear + 7, [0.14, 0.22], [0]), false),
    plant('Bush_Common', behind(ring(18, clear + 3.5, clear + 8, [0.5, 0.9], bushes))),
    plant('Bush_Common_Flowers', behind(ring(14, clear + 3, clear + 7, [0.5, 0.9], tufts))),
    plant('TwistedTree_1', [{ x: -clear - 5, z: -clear - 5, turn: 0.4, size: 0.45, tint: pick(blossom, 0) }]),
    plant('TwistedTree_3', [{ x: clear + 5.4, z: -clear - 4.6, turn: 1.2, size: 0.44, tint: pick(blossom, 1) }]),
    plant('CommonTree_3', [-14, -5, 4, 13].map((x, i) => ({ x, z: -clear - 11 - (i % 2) * 3, turn: i * 2, size: 1 + (i % 3) * 0.12, tint: pick(leaves, i) }))),
  );
  return group;
}
