import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { plant, type Spot } from '../art/nature';
import { LOOKS, type Look } from '../art/looks';
import { Person } from '../art/people';
import { assemble, type Placement } from '../art/places';
import { dressed, SLOTS, wearFor, type Wear } from '../art/wear';
import { daylight } from '../engine/light';
import { clamp, damp, lerp, makeRng, range } from '../engine/math';
import type { Stage } from '../engine/stage';
import type { Cat as CatCard } from '../save/cats';
import type { Way } from './doors';
import { DEEP, DOOR_REACH, doorstep, floorOf, INDOORS, TREASURE_ROOM, WIDE, type Indoors } from './indoors';
import type { House } from './land';
import { Stroller } from './stroller';
import type { Theme } from './themes';
import { Walk } from './walk';

const [SIDE, BACK] = [WIDE / 2, DEEP / 2];
const PIECES = { plain: ['Wall_Plaster_Straight'], window: ['Wall_Plaster_Window_Wide_Round', 'Window_Wide_Round1'], door: ['Wall_Plaster_Door_Round', 'DoorFrame_Round_WoodDark'] };
const DOOR_DYE: Record<House, number> = { cottage: 0xff9ccb, cathouse: 0x7fdcd6, dressing: 0xffcf55 };
const ROAMING = 5;

function shell(house: House, { walls, floor, door, back }: Indoors): THREE.Group {
  const list: Placement[] = [];
  const wall = (kind: keyof typeof PIECES, x: number, z: number, turn: number): void => {
    for (const name of PIECES[kind]) list.push({ name, x, z, turn, dye: walls });
  };
  back.forEach((kind, i) => wall(kind, i * 2 - 4, -BACK, 0));
  list.push({ name: 'Door_1_Round', x: door - 0.52, z: -BACK, dye: { ...walls, wood: DOOR_DYE[house] }, lift: 3.2 });
  for (let i = 0; i < DEEP / 2; i++) {
    const z = i * 2 - BACK + 1;
    wall(i % 2 ? 'window' : 'plain', -SIDE, z, Math.PI / 2);
    wall(i % 2 ? 'window' : 'plain', SIDE, z, -Math.PI / 2);
  }
  for (const x of [-SIDE, SIDE]) for (const z of [-BACK, BACK]) list.push({ name: 'Corner_Exterior_Wood', x, z, size: [1.5, 1.04, 1.5], dye: walls });
  for (let x = -SIDE + 1; x < SIDE; x += 2) for (let z = -BACK + 1; z < BACK; z += 2) list.push({ name: 'Floor_WoodLight', x, z, dye: { wood: floor }, lift: 1.3 });
  return assemble(list);
}

function trim(): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  const bar = (w: number, h: number, d: number, x: number, y: number, z: number): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  bar(WIDE + 0.6, 0.16, 0.5, 0, 3.16, -BACK - 0.11);
  for (const side of [-1, 1]) bar(0.5, 0.16, DEEP + 0.1, side * (SIDE + 0.11), 3.16, 0);
  bar(WIDE + 0.6, 0.2, 0.16, 0, -0.1, BACK + 0.08);
  return group;
}

function makeRug({ x, z, r }: Indoors['rug'], colours: number[]): THREE.Group {
  const group = new THREE.Group();
  const pick = (i: number): number => colours[i % colours.length]!;
  const bands = [{ size: 1, color: pick(0) }, { size: 0.9, color: 0xffffff }, { size: 0.84, color: pick(1) }, { size: 0.5, color: 0xffffff }, { size: 0.45, color: pick(2) }];
  bands.forEach(({ size, color }, i) => {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(r * size, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    ring.position.set(x, 0.022 + i * 0.004, z);
    ring.receiveShadow = true;
    group.add(ring);
  });
  return group;
}

function meadow({ land, tufts, bushes, blossom, leaves, pines }: Theme): THREE.Group {
  const group = new THREE.Group();
  const grass = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: land.grass, roughness: 1 }));
  grass.position.y = -0.2;
  grass.receiveShadow = true;
  const rng = makeRng(12);
  const scatter = (count: number, near: number, far: number, size: [number, number], tints: number[]): Spot[] => {
    const spots: Spot[] = [];
    while (spots.length < count) {
      const [x, z] = [range(rng, -far, far), range(rng, -far, far * 0.7)];
      if (Math.abs(x) < SIDE + near && z > -BACK - near && z < BACK + near) continue;
      spots.push({ x, y: -0.2, z, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! });
    }
    return spots;
  };
  group.add(
    grass,
    plant('Grass_Common_Short', scatter(700, 0.5, 15, [0.14, 0.24], tufts), false),
    plant('Flower_4_Group', scatter(40, 0.7, 12, [0.15, 0.23], [0]), false),
    plant('Flower_3_Group', scatter(60, 0.7, 12, [0.18, 0.27], [0]), false),
    plant('Bush_Common_Flowers', scatter(12, 1.5, 12, [0.55, 0.9], bushes), false),
    plant('TwistedTree_1', [{ x: -8.2, y: -0.2, z: -7, turn: 0.4, size: 0.5, tint: blossom[0]! }, { x: 8.8, y: -0.2, z: -6.4, turn: 2, size: 0.46, tint: blossom[1 % blossom.length]! }], false),
    plant(pines ? 'Pine_1' : 'CommonTree_3', [-13, -4.5, 3, 12].map((x, i) => ({ x, y: -0.2, z: -12 - (i % 2) * 2, turn: i, size: 1, tint: leaves[i % leaves.length]! })), false),
  );
  return group;
}

function outfits(level: number): Wear[] {
  const upTo = Array.from({ length: level }, (_, i) => wearFor(level - i)).flat();
  return [0, 1, 2].map((n) => Object.fromEntries(SLOTS.flatMap((slot) => {
    const choice = upTo.filter((w) => w.slot === slot);
    return choice.length ? [[slot, choice[n % choice.length]!.id]] : [];
  })));
}

export class Room extends Walk {
  private readonly light;
  private readonly models: Person[] = [];
  private mirror: Reflector | null = null;
  protected readonly zooms = [0.45, 1.3] as const;
  private pitch = 0.44;
  private puff = 0;
  private brew: THREE.Vector3 | null = null;

  constructor(
    stage: Stage,
    look: Look,
    cats: CatCard[],
    theme: Theme,
    level: number,
    readonly house: House,
    brewing: boolean,
  ) {
    const indoors = house === 'cottage' && !brewing ? TREASURE_ROOM : INDOORS[house];
    const step = doorstep(indoors);
    const { main } = indoors;
    const [tx, ty, tz, radius] = main.touch;
    const ways: Way[] = [
      { id: main.id, at: new THREE.Vector3(main.x, 0, main.z), sign: new THREE.Vector3(...main.sign), reach: main.reach, touch: new THREE.Sphere(new THREE.Vector3(tx, ty, tz), radius) },
      { id: 'out', at: new THREE.Vector3(step.x, 0, step.z), sign: new THREE.Vector3(step.x, 2.75, -BACK), reach: DOOR_REACH, touch: new THREE.Sphere(new THREE.Vector3(step.x, 1.3, -BACK), 1) },
    ];
    super(stage, look, floorOf(indoors), ways, { x: step.x, z: step.z + 1.15, yaw: 0, facing: 0 });
    this.steer = 0;
    this.grab = 0;
    this.pinned = 0.25;
    this.camera.fov = 40;
    this.scene.fog = new THREE.Fog(theme.sky.low, 26, 80);
    this.light = daylight(this.scene, stage.renderer, 9, theme);
    this.light.sun.position.set(5, 14, 11);
    this.scene.add(shell(house, indoors), trim(), assemble(indoors.things), makeRug(indoors.rug, theme.blossom), meadow(theme));
    if (indoors.main.id === 'potion') this.addBrew(indoors.main);
    if (house === 'dressing') this.addModels(indoors, look, level);

    const [buddy, ...rest] = cats;
    if (buddy) this.addCat(new Stroller(buddy, this.floor, this.at.x + 0.6, this.at.z, 0));
    if (house !== 'cathouse') return;
    const { beds } = indoors;
    const rng = makeRng(6);
    rest.slice(0, beds.length + ROAMING).forEach((card, i) => {
      const bed = beds[i - Math.min(3, rest.length - 1)];
      if (bed) return this.addCat(new Stroller(card, this.floor, bed.x, bed.z, null, bed));
      let [x, z] = [0, 0];
      do [x, z] = [range(rng, -3, 3), range(rng, -1.6, 2.6)];
      while (!this.floor.stand(x, z));
      this.addCat(new Stroller(card, this.floor, x, z, null));
    });
  }

  private addBrew({ x, z }: { x: number; z: number }): void {
    const brew = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc46bff, emissive: 0xa03cff, emissiveIntensity: 0.6, roughness: 0.2 }));
    brew.position.set(x, 1.05, z);
    this.brew = brew.position;
    this.scene.add(brew);
  }

  private addModels({ stands }: Indoors, look: Look, level: number): void {
    const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    const people = LOOKS.filter((l) => l.id !== look.id);
    const wear = outfits(level);
    stands.forEach(({ x, z, turn }, i) => {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.22, 40), wood);
      plinth.position.set(x, 0.11, z);
      plinth.castShadow = plinth.receiveShadow = true;
      const person = new Person(dressed(people[(i * 2) % people.length]!, wear[i]!));
      person.object.position.set(x, 0.22, z);
      person.object.rotation.y = turn;
      this.scene.add(plinth, person.object);
      this.models.push(person);
    });
    this.mirror = new Reflector(new THREE.PlaneGeometry(1.5, 2.3), { textureWidth: 512, textureHeight: 786, color: 0xbcbcbc, clipBias: 0.003 });
    this.mirror.position.set(0, 1.35, -3.55);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.62, 0.14), new THREE.MeshStandardMaterial({ color: 0xffd36e, roughness: 0.45 }));
    frame.position.set(0, 1.35, -3.64);
    frame.castShadow = true;
    this.scene.add(frame, this.mirror);
  }

  protected turn(dx: number, dy: number): void {
    this.yaw = clamp(this.yaw - dx * 0.004, -0.5, 0.5);
    this.pitch = clamp(this.pitch + dy * 0.003, 0.3, 0.95);
  }

  protected follow(dt: number): void {
    const spread = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
    const far = clamp((SIDE + 0.5) / spread, 9.4, 12.5) * this.zoom;
    const hidden = Math.max(0, SIDE + 0.7 - far * spread);
    this.look.x = damp(this.look.x, clamp(this.at.x / 2.6, -1, 1) * hidden, 5, dt);
    this.look.y = 1;
    const close = clamp((1 - this.zoom) * 2, 0, 1);
    this.look.z = damp(this.look.z, lerp(this.at.z * 0.45 - 0.4, this.at.z, close), 5, dt);
    this.camera.position.set(
      this.look.x + Math.sin(this.yaw) * Math.cos(this.pitch) * far,
      this.look.y + Math.sin(this.pitch) * far,
      this.look.z + Math.cos(this.yaw) * Math.cos(this.pitch) * far,
    );
    this.camera.lookAt(this.look);
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    for (const person of this.models) person.update(dt);
    if (!this.brew || (this.puff -= dt) > 0) return;
    this.puff = 0.14;
    const at = this.brew.clone().add(new THREE.Vector3(range(Math.random, -0.35, 0.35), 0.07, range(Math.random, -0.35, 0.35)));
    this.sparks.add({ at, going: [0, 0.6, 0], color: Math.random() < 0.5 ? 0xe2b0ff : 0xffb8e4, size: 0.45, life: 1.7, shape: 'puff', grow: 1.2 });
    if (Math.random() < 0.5) this.sparks.add({ at: at.clone(), going: [0, 0.8, 0], color: 0xf3c8ff, size: 0.14, life: 1.2, shape: 'bubble' });
  }

  override dispose(): void {
    for (const person of this.models) person.dispose();
    this.mirror?.dispose();
    this.light.dispose();
    super.dispose();
  }
}
