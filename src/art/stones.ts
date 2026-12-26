import * as THREE from 'three';
import { box, paint, softBox, solid, tube } from './shape';

export const SANDSTONE = [0xffd98a, 0xffcf74, 0xf8c465] as const;

export function makePyramid(size: number, layers: number, capped = true): THREE.Group {
  const group = new THREE.Group();
  const tall = size / layers / 1.55;
  for (let i = 0; i < layers; i++) {
    const wide = size * (1 - i / layers);
    group.add(solid(box(wide, tall, wide), SANDSTONE[i % SANDSTONE.length]!, 0, tall * (i + 0.5), 0));
  }
  if (capped) {
    const cap = solid(new THREE.ConeGeometry((size / layers) * 0.62, tall * 1.2, 4).rotateY(Math.PI / 4), paint(0xffd23e, { metalness: 0.45, roughness: 0.25, emissive: 0x7a4a00 }), 0, tall * (layers + 0.6), 0);
    group.add(cap);
  }
  return group;
}

export function makeTemple(wide = 3.9, deep = 2.6, tall = 2.6): THREE.Group {
  const group = new THREE.Group();
  const [stone, warm, vine] = [paint(0xfff0d0), paint(0xf4d49a), paint(0x5fc24a)];
  group.add(solid(box(wide + 0.4, 0.18, deep + 0.4), warm, 0, 0.09, 0), solid(box(wide, 0.16, deep), stone, 0, 0.26, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const [px, pz] = [x * (wide / 2 - 0.3), z * (deep / 2 - 0.28)];
    group.add(solid(tube(0.2, tall - 0.3, 0.17), stone, px, tall / 2 + 0.2, pz), solid(box(0.52, 0.14, 0.52), warm, px, 0.4, pz), solid(box(0.52, 0.14, 0.52), warm, px, tall, pz));
    const ring = solid(new THREE.TorusGeometry(0.2, 0.05, 8, 20).rotateX(Math.PI / 2 + x * 0.3), vine, px, 1.1 + z * 0.4, pz);
    group.add(ring);
  }
  group.add(solid(box(wide + 0.2, 0.24, deep + 0.2), warm, 0, tall + 0.18, 0));
  const gable = new THREE.Shape([new THREE.Vector2(-wide / 2 - 0.2, 0), new THREE.Vector2(wide / 2 + 0.2, 0), new THREE.Vector2(0, 0.9)]);
  const top = solid(new THREE.ExtrudeGeometry(gable, { depth: deep + 0.1, bevelEnabled: false }).translate(0, 0, -(deep + 0.1) / 2), stone, 0, tall + 0.3, 0);
  const sun = solid(softBox(0.42, 0.42, 0.06, 0.2), paint(0xffcb3d, { metalness: 0.4, roughness: 0.3 }), 0, tall + 0.62, deep / 2 + 0.08);
  group.add(top, sun);
  return group;
}
