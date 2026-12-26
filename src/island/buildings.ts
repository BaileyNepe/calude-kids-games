import * as THREE from 'three';
import { assemble, type Dyes, type Placement } from '../art/places';
import { JETTY, outside, type House, type Land, type Pose } from './land';

const WALL_TOP = 3;

function house(deep: 4 | 6, dye: Dyes, door: number): Placement[] {
  const list: Placement[] = [];
  const back = -deep / 2;
  const front = deep / 2;
  const wall = (kind: 'door' | 'window' | 'plain', x: number, z: number, turn: number): void => {
    const at = { x, z, turn, dye };
    if (kind === 'plain') return void list.push({ name: 'Wall_Plaster_Straight_Base', ...at });
    if (kind === 'door') {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return void list.push(
        { name: 'Wall_Plaster_Door_Round', ...at },
        { name: 'DoorFrame_Round_WoodDark', ...at },
        { name: 'Door_1_Round', ...at, x: x - 0.52 * c, z: z + 0.52 * s, dye: { ...dye, wood: door }, lift: 3.2 },
      );
    }
    list.push({ name: 'Wall_Plaster_Window_Wide_Round', ...at }, { name: 'Window_Wide_Round1', ...at }, { name: 'WindowShutters_Wide_Round_Open', ...at, dye: { ...dye, wood: door }, lift: 1.9 });
  };
  wall('door', -1, front, 0);
  wall('window', 1, front, 0);
  wall('window', -1, back, Math.PI);
  wall('plain', 1, back, Math.PI);
  for (let i = 0; i < deep / 2; i++) {
    const z = back + 1 + i * 2;
    wall(i % 2 ? 'plain' : 'window', 2, z, Math.PI / 2);
    wall(i % 2 ? 'window' : 'plain', -2, z, -Math.PI / 2);
  }
  for (const x of [-2, 2]) for (const z of [back, front]) list.push({ name: 'Corner_Exterior_Wood', x, z, dye });
  list.push(
    { name: `Roof_RoundTiles_4x${deep}`, y: WALL_TOP, dye },
    { name: 'Roof_Front_Brick4', y: WALL_TOP, z: front, dye },
    { name: 'Roof_Front_Brick4', y: WALL_TOP, z: back, turn: Math.PI, dye },
    { name: 'Prop_Chimney', x: 1.2, y: 2.6, z: back + 1.1, size: [0.72, 1, 0.72], dye },
  );
  return list;
}

export function stand<T extends THREE.Object3D>(object: T, land: Land, at: Pose): T {
  object.position.set(at.x, land.height(at.x, at.z) - 0.06, at.z);
  object.rotation.y = at.turn;
  return object;
}

function cottage(): THREE.Group {
  const dye: Dyes = { roof: 0xa77bf0, wall: 0xffeef6, wood: 0xffe9da };
  const pots: Placement[] = [
    { name: 'Prop_Vine1', x: -0.95, y: 2.9, z: 2.13, size: 0.8 },
    { name: 'Prop_Vine2', x: 0.15, y: 3, z: 2.13, size: 0.75 },
    { name: 'Prop_Vine4', x: 2.12, y: 2.9, z: 0.9, turn: Math.PI / 2 },
    { name: 'Prop_Vine1', x: -2.13, y: 2.7, z: 0.6, turn: -Math.PI / 2 },
    { name: 'Workbench', x: 1.35, z: 2.95, size: [0.75, 0.85, 0.75] },
    { name: 'Potion_1', x: 0.9, y: 0.75, z: 2.95, size: 2.1, dye: { paint: 0xffffff } },
    { name: 'Potion_2', x: 1.25, y: 0.75, z: 2.9, size: 1.7 },
    { name: 'Potion_4', x: 1.62, y: 0.75, z: 3, size: 1.9 },
    { name: 'SmallBottles_1', x: 1.95, y: 0.75, z: 2.9, size: 1.8 },
    { name: 'Cauldron', x: -2.95, z: 2.5, size: 1.15, dye: { metal: 0x8f7fb8 } },
    { name: 'Barrel', x: 2.75, z: 1.8 },
    { name: 'Crate_Wooden', x: 2.8, z: 0.9, turn: 0.3, size: 0.85 },
    { name: 'Book_Stack_2', x: 2.78, y: 0.72, z: 0.9, size: 1.3 },
    { name: 'Bucket_Wooden_1', x: -2.2, z: 3.1 },
  ];
  return assemble([...house(4, dye, 0xff9ccb), ...pots]);
}

const HOMES: Record<House, () => THREE.Group> = {
  cottage,
  cathouse: () => assemble([...house(6, { roof: 0xff7f7a, wall: 0xfff6df, wood: 0xffeedd }, 0x7fdcd6), { name: 'Prop_Vine2', x: 0.2, y: 3, z: 3.13, size: 0.8 }, { name: 'Bench', x: 1.1, z: 3.7, size: 0.7 }]),
  dressing: () => assemble([...house(4, { roof: 0x2fc4bd, wall: 0xfff0c9, wood: 0xffeedd }, 0xffcf55), { name: 'Prop_Vine1', x: 2.13, y: 2.8, z: -0.6, turn: Math.PI / 2, size: 0.9 }, { name: 'Barrel_Apples', x: 1.9, z: 2.7 }, { name: 'FarmCrate_Carrot', x: 0.9, z: 2.75, turn: 0.2 }]),
};

export function makeHouses(land: Land): THREE.Group {
  const all = new THREE.Group();
  for (const home of land.houses) all.add(stand(HOMES[home.id](), land, home));
  return all;
}

export function makeStalls(land: Land): THREE.Group {
  const all = new THREE.Group();
  const [first, second] = land.stalls;
  if (!first || !second) return all;
  all.add(
    stand(assemble([
      { name: 'Stall_Empty', dye: { cloth: 0xff8fbf } },
      { name: 'FarmCrate_Apple', x: -0.45, y: 0.95, z: 0.12, size: 0.9 },
      { name: 'FarmCrate_Carrot', x: 0.42, y: 0.95, z: 0.12, size: 0.9 },
      { name: 'Barrel_Apples', x: 1.35, z: 0.1, size: 0.9 },
    ]), land, first),
    stand(assemble([
      { name: 'Stall_Empty', dye: { cloth: 0x5fd8d2 } },
      { name: 'Vase_2', x: -0.6, y: 0.95, size: 0.6 },
      { name: 'Vase_4', x: -0.05, y: 0.95, size: 0.9, dye: { paint: 0xffc6e0 } },
      { name: 'Bottle_1', x: 0.3, y: 0.95, size: 1.2 },
      { name: 'Vase_4', x: 0.62, y: 0.95, size: 0.8, dye: { paint: 0xd8c0ff } },
      { name: 'Crate_Wooden', x: -1.4, z: 0.1, size: 0.8, turn: 0.4 },
    ]), land, second),
  );
  return all;
}

export function makeLighthouse(): { object: THREE.Group; lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> } {
  const object = new THREE.Group();
  const tower = [[1.75, 0], [1.72, 0.5], [1.55, 0.55], [1.38, 3], [1.22, 5.6], [1.12, 7.6], [1.5, 7.75], [1.5, 8], [0, 8]].map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.LatheGeometry(tower, 40).toNonIndexed();
  shape.computeVertexNormals();
  const smooth = new THREE.LatheGeometry(tower, 40);
  const material = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace(
      '#include <map_fragment>',
      `float turn = atan(vRest.z, vRest.x) / 6.2832;
      float swirl = fract(vRest.y * 0.24 + turn);
      float edge = fwidth(vRest.y) * 0.3;
      float stripe = smoothstep(0.5 - edge, 0.5 + edge, swirl) * (1.0 - smoothstep(1.0 - edge, 1.0, swirl));
      diffuseColor.rgb = mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.27, 0.37), stripe * step(0.55, vRest.y) * step(vRest.y, 7.6));`,
    );
  };
  shape.dispose();
  const body = new THREE.Mesh(smooth, material);
  body.castShadow = body.receiveShadow = true;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.15, 24), new THREE.MeshStandardMaterial({ color: 0xfff0a8, emissive: 0xffd95e, emissiveIntensity: 0.9, roughness: 0.2 }));
  lamp.position.y = 8.55;
  const top = assemble([{ name: 'Roof_Tower_RoundTiles', y: 9.25, size: 0.42, dye: { roof: 0xff6f8f } }, { name: 'DoorFrame_Round_WoodDark', y: -0.02, z: 1.66, size: 0.82 }, { name: 'Door_1_Round', x: -0.42, y: -0.02, z: 1.76, size: 0.82, dye: { wood: 0x8fd8ff }, lift: 3.2 }]);
  object.add(body, lamp, top);
  return { object, lamp };
}

export function makeJetty({ jetty }: Land): THREE.Group {
  const planks: Placement[] = [];
  const dye: Dyes = { wood: 0xffe6cf };
  const { top, half } = JETTY;
  const { long } = jetty;
  for (let z = 1; z < long + 0.5; z += 2) planks.push({ name: 'Floor_WoodLight', y: top, z, dye });
  planks.push(
    { name: 'Barrel', x: -0.62, y: top, z: 3.8, size: 0.8 },
    { name: 'Crate_Wooden', x: -0.55, y: top, z: 4.7, size: 0.75, turn: 0.2 },
    { name: 'Rope_1', x: -0.55, y: top + 0.62, z: 4.7, size: 0.8 },
    { name: 'Bucket_Wooden_1', x: 0.7, y: top, z: 5.8, size: 0.9 },
    { name: 'Chest_Wood', x: -0.55, y: top, z: 11.2, size: 0.62, turn: Math.PI / 2 },
  );
  const group = assemble(planks);
  const wood = new THREE.MeshStandardMaterial({ color: 0xc88a55, roughness: 0.9 });
  const cap = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const spots: [number, number][] = [];
  for (let z = 0.6; z <= long; z += 2.9) spots.push([-half, z], [half, z]);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.15, 4, 10), wood, spots.length);
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 14, 10), cap, spots.length);
  const place = new THREE.Matrix4();
  spots.forEach(([px, pz], i) => {
    posts.setMatrixAt(i, place.makeTranslation(px, top - 1.35, pz));
    caps.setMatrixAt(i, place.makeTranslation(px, top + 0.68, pz));
  });
  posts.castShadow = posts.receiveShadow = caps.castShadow = true;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, long), wood);
  edge.position.set(-1, top - 0.09, long / 2);
  const other = edge.clone();
  other.position.x = 1;
  const end = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.1), wood);
  end.position.set(0, top - 0.09, long - 0.42);
  group.add(posts, caps, edge, other, end);
  group.position.set(jetty.x, 0, jetty.z);
  group.rotation.y = jetty.turn;
  return group;
}

export function cauldronSpot(land: Land): THREE.Vector3 {
  const [home] = land.houses;
  const { x, z } = outside(home!, -2.95, 2.5);
  return new THREE.Vector3(x, land.height(home!.x, home!.z) + 0.85, z);
}
