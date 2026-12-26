import * as THREE from 'three';
import { plant, type Spot } from '../art/nature';
import { fbm, makeRng, range, smoothstep } from '../engine/math';
import { EDGE_OF_MAP, insideBox, inView, outside, type Land, type Start } from './land';
import type { Theme } from './themes';

const FIRST_SIZE = 2505;
const SEGMENTS = 224;

export function makeGround({ land: colours }: Theme, land: Land): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(EDGE_OF_MAP * 2, EDGE_OF_MAP * 2, SEGMENTS, SEGMENTS).rotateX(-Math.PI / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [grass, bright, sand, wet, track, moss] = [colours.grass, colours.bright, colours.sand, colours.wet, colours.track, colours.moss].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const [x, z] = [place.getX(i), place.getZ(i)];
    const inside = land.inland(x, z);
    const y = land.height(x, z);
    place.setY(i, y);
    if (inside > -4) {
      const rough = fbm(x * 0.55, z * 0.55, 3);
      color.lerpColors(grass!, bright!, smoothstep(0.32, 0.62, rough)).lerp(moss!, smoothstep(1.3, 3, y) * 0.6);
      color.lerp(track!, 1 - smoothstep(0.75, 1.25, land.pathNear(x, z) + (rough - 0.45) * 0.9));
      color.lerp(sand!, 1 - smoothstep(3.6, 4.7, inside + (rough - 0.45) * 2));
      color.lerp(wet!, 1 - smoothstep(-0.2, 1, inside));
    } else color.copy(wet!);
    color.toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const ground = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  return ground;
}

export function makePlants({ tufts: greens, blossom, leaves, bushes, pines }: Theme, land: Land, hidden: readonly { x: number; z: number }[], arrivals: readonly Start[]): THREE.Group {
  const rng = makeRng(21);
  const group = new THREE.Group();
  const { west, east, north, south, size } = land.bounds;
  const more = Math.min(1.45, size / FIRST_SIZE);
  const free = (x: number, z: number, slack: number, path: number): boolean => land.inland(x, z) > 5 && !land.built(x, z, slack) && land.pathNear(x, z) > path;
  const quiet = (x: number, z: number): boolean => hidden.every((h) => Math.hypot(h.x - x, h.z - z) > 1.7);
  const open = (x: number, z: number, wide: number): boolean => !inView(arrivals, x, z, wide);
  const scatter = (count: number, sizes: [number, number], tints: number[], ok: (x: number, z: number) => boolean, apart = 0): Spot[] => {
    const spots: Spot[] = [];
    for (let tries = 0; spots.length < count && tries < count * 60; tries++) {
      const [x, z] = [range(rng, west, east), range(rng, north, south)];
      if (ok(x, z) && (!apart || spots.every((s) => Math.hypot(s.x - x, s.z - z) > apart))) spots.push({ x, y: land.height(x, z) - 0.03, z, turn: rng() * 6.28, size: range(rng, ...sizes), tint: tints[Math.floor(rng() * tints.length)]! });
    }
    return spots;
  };
  const patch = (x: number, z: number): boolean => free(x, z, 0.6, 0.9) && fbm(x * 0.3 + 9, z * 0.3) > 0.47;
  const edge = (x: number, z: number): boolean => free(x, z, 0.3, 0.95) && (land.pathNear(x, z) < 1.9 || land.houses.some((h) => insideBox(h, x, z, 1.3)));
  const grove = (x: number, z: number): boolean => free(x, z, 2.6, 3.2) && land.inland(x, z) > 6 && quiet(x, z) && open(x, z, 3.1) && fbm(x * 0.07 + 31, z * 0.07 + 12, 2) > 0.36;
  const beach = (x: number, z: number): boolean => land.inland(x, z) > 0.6 && land.inland(x, z) < 4 && !land.deckAt(x, z, 0.6);
  const rocks = (x: number, z: number): boolean => beach(x, z) && land.inland(x, z) < 2.6 && land.pathNear(x, z) > 2.4 && !land.deckAt(x, z, 2) && quiet(x, z) && open(x, z, 1.6);
  const shade = (x: number, z: number): boolean => free(x, z, 2.2, 1.9) && land.pathNear(x, z) < 6 && land.inland(x, z) > 5.5 && quiet(x, z) && open(x, z, 2.7) && Math.hypot(x - land.start.x, z - land.start.z) > 7;
  const tiles = (name: string, spots: Spot[]): void => {
    const shares = new Map<string, Spot[]>();
    for (const spot of spots) {
      const tile = `${Math.floor(spot.x / 13.5)},${Math.floor(spot.z / 13.5)}`;
      shares.set(tile, [...(shares.get(tile) ?? []), spot]);
    }
    for (const share of shares.values()) {
      const tile = plant(name, share, false);
      tile.userData.near = new THREE.Vector3(share.reduce((sum, s) => sum + s.x, 0) / share.length, 0, share.reduce((sum, s) => sum + s.z, 0) / share.length);
      group.add(tile);
    }
  };
  const add = (name: string, spots: Spot[], shadows = true): void => {
    if (spots.length) group.add(plant(name, spots, shadows));
  };
  const some = (count: number): number => Math.round(count * more);
  tiles('Grass_Common_Short', scatter(some(3000), [0.13, 0.24], greens, (x, z) => free(x, z, 0.1, 0.95)));
  tiles('Grass_Wispy_Short', scatter(some(380), [0.15, 0.25], greens, (x, z) => free(x, z, 0.1, 1)));
  tiles('Flower_4_Group', scatter(some(42), [0.15, 0.23], [0], patch));
  tiles('Flower_3_Group', scatter(some(155), [0.18, 0.27], [0], patch));
  tiles('Flower_4_Single', scatter(some(65), [0.15, 0.22], [0], edge));
  tiles('Flower_3_Single', scatter(some(195), [0.18, 0.27], [0], edge));
  const trees = scatter(some(20), pines ? [0.7, 1.05] : [0.7, 1], leaves, grove, 4.2);
  const blossoms = scatter(some(7), [0.36, 0.46], blossom, (x, z) => shade(x, z) && trees.every((t) => Math.hypot(t.x - x, t.z - z) > 3.5), 8);
  const stones = scatter(some(9), [0.4, 1.05], [0], rocks, 6);
  const half = <T>(list: T[], part: number): T[] => list.filter((_, i) => i % 2 === part);
  add('Fern_1', scatter(some(26), [0.5, 0.8], greens, (x, z) => free(x, z, 0.5, 2) && trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.5)), false);
  add('Mushroom_Common', scatter(some(12), [0.5, 0.9], [0xff5f7f, 0xffa03a, 0xb77bff], (x, z) => free(x, z, 0.6, 1.6) && trees.some((t) => Math.hypot(t.x - x, t.z - z) < 3.5)), false);
  add('Bush_Common_Flowers', scatter(some(26), [0.55, 0.95], greens, (x, z) => free(x, z, 0.9, 2) && quiet(x, z) && open(x, z, 1.7), 1.6));
  add('Bush_Common', scatter(some(22), [0.55, 1], bushes, (x, z) => free(x, z, 0.9, 2.2) && quiet(x, z) && open(x, z, 1.7), 1.6));
  add('TwistedTree_1', half(blossoms, 0));
  add('TwistedTree_3', half(blossoms, 1));
  add(pines ? 'Pine_1' : 'CommonTree_3', half(trees, 0));
  add(pines ? 'Pine_3' : 'CommonTree_1', half(trees, 1));
  add('Rock_Medium_1', half(stones, 0));
  add('Rock_Medium_3', half(stones, 1));
  add('Pebble_Round_1', scatter(some(40), [0.5, 1.1], [0], beach), false);
  add('Pebble_Round_3', scatter(some(40), [0.5, 1.1], [0], beach), false);
  return group;
}

export function makeFences(land: Land): THREE.Object3D {
  const spots: Spot[] = [];
  const open = (x: number, z: number): boolean => land.stand(x, z) && land.pathNear(x, z) > 1.15 && land.inland(x, z) > 3.4 && !land.built(x, z, 0.5);
  for (const house of land.houses) for (const side of [-1, 1]) {
    const [x, back, front] = [side * (house.w / 2 + 1.7), -house.d / 2 - 0.6, house.d / 2 + 1.4];
    const count = Math.floor((front - back) / 2);
    const run = Array.from({ length: count }, (_, i): Spot => ({ ...outside(house, x, back + 1 + i * 2), turn: house.turn + Math.PI / 2, size: 1 }));
    if (run.every((s) => [-1, 0, 1].every((k) => open(s.x + Math.cos(s.turn) * k, s.z - Math.sin(s.turn) * k)))) spots.push(...run);
  }
  const group = new THREE.Group();
  if (!spots.length) return group;
  const wood = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.8 });
  const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.85, 0.13), wood, spots.length * 2);
  const rail = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 0.11, 0.07), wood, spots.length * 2);
  const place = new THREE.Object3D();
  spots.forEach((s, i) => {
    const ends = [-0.5, 0.5].map((k) => ({ x: s.x + Math.cos(s.turn) * k, z: s.z - Math.sin(s.turn) * k }));
    const [low, high] = ends.map(({ x, z }) => land.height(x, z)) as [number, number];
    ends.forEach(({ x, z }, k) => {
      place.rotation.set(0, s.turn, 0);
      place.position.set(x, (k ? high : low) + 0.36, z);
      place.updateMatrix();
      post.setMatrixAt(i * 2 + k, place.matrix);
      place.rotation.set(0, s.turn, Math.atan2(high - low, 1), 'YXZ');
      place.position.set(s.x, (low + high) / 2 + 0.3 + k * 0.3, s.z);
      place.updateMatrix();
      rail.setMatrixAt(i * 2 + k, place.matrix);
    });
  });
  post.castShadow = rail.castShadow = post.receiveShadow = rail.receiveShadow = true;
  group.add(post, rail);
  return group;
}

export function makeBridges(land: Land): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xffe0bd, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0xc88a55, roughness: 0.9 });
  const cap = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  for (const deck of land.plan.bridges ?? []) {
    const { arch = 0, top, w, d } = deck;
    const rise = (t: number): number => top + arch * (1 - t * t);
    const [planks, posts] = [Math.round(d / 0.42), Math.round(d / 2)];
    const floor = new THREE.InstancedMesh(new THREE.BoxGeometry(w, 0.12, 0.38), wood, planks);
    const stands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.11, 1, 10), dark, (posts + 1) * 2);
    const knobs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 8), cap, (posts + 1) * 2);
    const place = new THREE.Object3D();
    for (let i = 0; i < planks; i++) {
      const t = ((i + 0.5) / planks) * 2 - 1;
      place.position.set(0, rise(t) - 0.06, (t * d) / 2);
      place.rotation.set(Math.atan2(arch * 2 * t, d / 2), 0, 0);
      place.updateMatrix();
      floor.setMatrixAt(i, place.matrix);
    }
    place.rotation.set(0, 0, 0);
    for (let i = 0; i <= posts; i++) for (const side of [0, 1]) {
      const t = (i / posts) * 2 - 1;
      place.position.set((side - 0.5) * (w - 0.1), rise(t) + 0.32, (t * d) / 2);
      place.updateMatrix();
      stands.setMatrixAt(i * 2 + side, place.matrix);
      place.position.y += 0.56;
      place.updateMatrix();
      knobs.setMatrixAt(i * 2 + side, place.matrix);
    }
    const bridge = new THREE.Group();
    bridge.add(floor, stands, knobs);
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => {
        const t = (i / 12) * 2 - 1;
        return new THREE.Vector3((side * (w - 0.1)) / 2, rise(t) + 0.62, (t * d) / 2);
      }));
      bridge.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.055, 8), dark));
    }
    bridge.position.set(deck.x, 0, deck.z);
    bridge.rotation.y = deck.turn;
    bridge.traverse((o) => (o.castShadow = o.receiveShadow = true));
    group.add(bridge);
  }
  return group;
}

export function makeButterflies(land: Land): { object: THREE.InstancedMesh; update(time: number): void } {
  const wing = new THREE.Shape();
  wing.moveTo(0, 0);
  wing.bezierCurveTo(0.02, 0.09, 0.1, 0.12, 0.12, 0.07);
  wing.bezierCurveTo(0.13, 0.03, 0.08, 0.0, 0.05, 0);
  wing.bezierCurveTo(0.1, -0.02, 0.09, -0.08, 0.05, -0.08);
  wing.bezierCurveTo(0.02, -0.08, 0.0, -0.04, 0, 0);
  const shape = new THREE.ShapeGeometry(wing, 6).rotateX(-Math.PI / 2);
  const count = 16;
  const object = new THREE.InstancedMesh(shape, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.08 }), count * 2);
  const rng = makeRng(4);
  const { x: sx, z: sz } = land.start;
  const paths = Array.from({ length: count }, () => ({ x: sx + range(rng, -12, 14), z: sz + range(rng, -13, 3), s: rng() * 100, f: range(rng, 9, 13) }));
  const tints = [0xff7fb8, 0xffc93c, 0x7fd0ff, 0xb48bf0, 0xffffff];
  const color = new THREE.Color();
  for (let i = 0; i < count * 2; i++) object.setColorAt(i, color.set(tints[Math.floor(i / 2) % tints.length]!));
  const [body, flap, all] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
  const flip = new THREE.Matrix4().makeScale(-1, 1, 1);
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const at = new THREE.Vector3();
  object.frustumCulled = false;
  return {
    object,
    update(time) {
      paths.forEach((p, i) => {
        const t = time * 0.35 + p.s;
        const x = p.x + Math.sin(t) * 2.2 + Math.sin(t * 2.3) * 0.6;
        const z = p.z + Math.cos(t * 0.8) * 2 + Math.cos(t * 2.1) * 0.6;
        at.set(x, Math.max(land.height(x, z), 0) + 0.75 + 0.35 * Math.sin(t * 3.1), z);
        turn.setFromAxisAngle(up, t * 1.2);
        body.compose(at, turn, one);
        const beat = Math.sin(time * p.f + p.s) * 1.05 + 0.25;
        object.setMatrixAt(i * 2, all.multiplyMatrices(body, flap.makeRotationZ(beat)));
        object.setMatrixAt(i * 2 + 1, all.multiplyMatrices(body, flap.makeRotationZ(-beat).multiply(flip)));
      });
      object.instanceMatrix.needsUpdate = true;
    },
  };
}
