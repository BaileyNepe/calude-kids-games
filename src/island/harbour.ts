import * as THREE from 'three';
import { Fish, PAINTS } from '../art/fish';
import { breeze, plant, type Spot } from '../art/nature';
import { LOOKS, type Look } from '../art/looks';
import { Person } from '../art/people';
import { makeSubmarine } from '../art/submarine';
import { Cell } from '../engine/cell';
import { Input } from '../engine/input';
import { daylight } from '../engine/light';
import { clamp, damp, dampAngle, fbm, makeRng, range, smoothstep } from '../engine/math';
import { Particles } from '../engine/particles';
import { sound } from '../engine/sound';
import { disposeScene, type Stage, type World } from '../engine/stage';
import type { Cat as CatCard } from '../save/cats';
import { cauldronSpot, makeCottage, makeJetty, makeLighthouse, makeVillage } from './buildings';
import { built, canStand, COTTAGE, ground, height, HOUSES, inland, insideBox, JETTY, onJetty, pathNear, STALLS, SUB_SPOT } from './land';
import type { Live, Watcher } from '../live/live';
import type { Spot as Place } from '../live/protocol';
import { Acting } from './acting';
import { Extras } from './extras';
import { Others } from './others';
import { Stroller } from './stroller';
import type { Theme } from './themes';
import { makeWater } from './water';

export type Door = 'dive' | 'potion' | 'dash' | 'shop';

export interface HarbourView {
  near: Door | null;
  talk: { name: string; line: string } | null;
  cat: string | null;
  owner: string | null;
  news: string | null;
}

const STALL = STALLS[0]!;
export const RIDE = { x: 4.3, z: 19.1 };
interface Way {
  id: Door;
  at: THREE.Vector3;
  sign: THREE.Vector3;
  reach: number;
  leave: { x: number; z: number; yaw: number; facing: number };
}
const POTION = { x: COTTAGE.x + 2.6 * Math.sin(COTTAGE.turn) - 0.95 * Math.cos(COTTAGE.turn), z: COTTAGE.z + 2.6 * Math.cos(COTTAGE.turn) + 0.95 * Math.sin(COTTAGE.turn) };
const SHOP = { x: STALL.x + 1.6 * Math.sin(STALL.turn), z: STALL.z + 1.6 * Math.cos(STALL.turn) };
const DOORS: Way[] = [
  { id: 'dive', at: new THREE.Vector3(JETTY.x, JETTY.top, 20.6), sign: new THREE.Vector3(SUB_SPOT.x, 2.35, SUB_SPOT.z), reach: 2.6, leave: { x: JETTY.x, z: 19, yaw: 0, facing: Math.PI } },
  { id: 'potion', at: new THREE.Vector3(POTION.x, 0, POTION.z), sign: new THREE.Vector3(POTION.x, height(POTION.x, POTION.z) + 3.1, POTION.z), reach: 2.3, leave: { x: POTION.x, z: POTION.z + 1.2, yaw: COTTAGE.turn + Math.PI, facing: COTTAGE.turn } },
  { id: 'dash', at: new THREE.Vector3(0.9, 0, 16.4), sign: new THREE.Vector3(RIDE.x, 2.1, RIDE.z), reach: 2.6, leave: { x: 0.2, z: 14.6, yaw: 0.5, facing: Math.PI + 0.5 } },
  { id: 'shop', at: new THREE.Vector3(SHOP.x, 0, SHOP.z), sign: new THREE.Vector3(STALL.x, height(STALL.x, STALL.z) + 3, STALL.z), reach: 1.7, leave: { x: SHOP.x + 0.5 * Math.sin(STALL.turn), z: SHOP.z + 0.5 * Math.cos(STALL.turn), yaw: STALL.turn, facing: STALL.turn } },
];
const FRIENDS: { at: [number, number]; turn: number; line: string }[] = [
  { at: [7.4, 9.6], turn: -2.2, line: 'The submarine is at the end of the jetty. The chests are never where you expect!' },
  { at: [-4.7, 3.9], turn: 0.9, line: 'I spilled a potion once. My cat was purple for a week. Measure carefully.' },
  { at: [5.2, -3.4], turn: 0.2, line: 'I love your outfit! The shop is under the pink roof. Every game you finish earns coins.' },
];

function makeLand({ land: colours }: Theme): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(112, 112, 200, 200).rotateX(-Math.PI / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [grass, bright, sand, wet, track, moss] = [colours.grass, colours.bright, colours.sand, colours.wet, colours.track, colours.moss].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const [x, z] = [place.getX(i), place.getZ(i)];
    const inside = inland(x, z);
    place.setY(i, height(x, z));
    const rough = fbm(x * 0.55, z * 0.55, 3);
    color.lerpColors(grass!, bright!, smoothstep(0.32, 0.62, rough)).lerp(moss!, smoothstep(-13, -22, z) * 0.6);
    color.lerp(track!, 1 - smoothstep(0.75, 1.25, pathNear(x, z) + (rough - 0.45) * 0.9));
    color.lerp(sand!, 1 - smoothstep(3.6, 4.7, inside + (rough - 0.45) * 2));
    color.lerp(wet!, 1 - smoothstep(-0.2, 1, inside));
    color.toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const land = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  land.receiveShadow = true;
  return land;
}

function garden({ tufts: greens, blossom, leaves, bushes, pines }: Theme): THREE.Group {
  const pick = (list: number[], i: number): number => list[i % list.length]!;
  const rng = makeRng(21);
  const group = new THREE.Group();
  const free = (x: number, z: number, slack: number, path: number): boolean => inland(x, z) > 5 && !built(x, z, slack) && pathNear(x, z) > path;
  const scatter = (count: number, size: [number, number], tints: number[], ok: (x: number, z: number) => boolean): Spot[] => {
    const spots: Spot[] = [];
    for (let tries = 0; spots.length < count && tries < count * 60; tries++) {
      const [x, z] = [range(rng, -25, 25), range(rng, -25, 24)];
      if (ok(x, z)) spots.push({ x, y: height(x, z) - 0.02, z, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! });
    }
    return spots;
  };
  const at = (x: number, z: number, turn: number, size: number, tint: number): Spot => ({ x, y: height(x, z) - 0.05, z, turn, size, tint });
  const patch = (x: number, z: number): boolean => free(x, z, 0.6, 0.9) && fbm(x * 0.3 + 9, z * 0.3) > 0.47;
  const edge = (x: number, z: number): boolean => free(x, z, 0.3, 0.95) && (pathNear(x, z) < 1.9 || HOUSES.some((h) => insideBox(h, x, z, 1.3)));
  const forest = (x: number, z: number): boolean => free(x, z, 2.4, 3) && inland(x, z) > 6.5 && (z < -13 || x < -16);
  const tiles = (name: string, spots: Spot[]): void => {
    const shares = new Map<number, Spot[]>();
    for (const spot of spots) {
      const tile = Math.floor((spot.x + 27) / 13.5) * 10 + Math.floor((spot.z + 27) / 13.5);
      shares.set(tile, [...(shares.get(tile) ?? []), spot]);
    }
    for (const share of shares.values()) group.add(plant(name, share, false));
  };
  tiles('Grass_Common_Short', scatter(2400, [0.13, 0.24], greens, (x, z) => free(x, z, 0.1, 0.95)));
  tiles('Grass_Wispy_Short', scatter(300, [0.15, 0.25], greens, (x, z) => free(x, z, 0.1, 1)));
  tiles('Flower_4_Group', scatter(32, [0.15, 0.23], [0], patch));
  tiles('Flower_3_Group', scatter(120, [0.18, 0.27], [0], patch));
  tiles('Flower_4_Single', scatter(50, [0.15, 0.22], [0], edge));
  tiles('Flower_3_Single', scatter(150, [0.18, 0.27], [0], edge));
  group.add(
    plant('Fern_1', scatter(26, [0.5, 0.8], greens, (x, z) => free(x, z, 0.5, 2) && z < -8), false),
    plant('Mushroom_Common', scatter(12, [0.5, 0.9], [0xff5f7f, 0xffa03a, 0xb77bff], (x, z) => free(x, z, 0.6, 1.6) && z < -6), false),
    plant('Bush_Common_Flowers', scatter(20, [0.55, 0.95], greens, (x, z) => free(x, z, 0.9, 2))),
    plant('Bush_Common', scatter(17, [0.55, 1], bushes, (x, z) => free(x, z, 0.9, 2.2))),
    plant('TwistedTree_1', [at(-13.8, 4.8, 0.4, 0.42, pick(blossom, 0)), at(6.4, -9.4, 2, 0.4, pick(blossom, 1)), at(-3.5, -7.6, 1, 0.38, pick(blossom, 2))]),
    plant('TwistedTree_3', [at(17.6, 0.8, 1.2, 0.36, pick(blossom, 2)), at(-15.4, -7.5, 3, 0.46, pick(blossom, 3))]),
    plant(pines ? 'Pine_1' : 'CommonTree_3', scatter(pines ? 20 : 12, [0.7, 1.05], leaves, forest)),
    plant(pines ? 'Pine_3' : 'CommonTree_1', scatter(pines ? 14 : 8, [0.7, 1], leaves, forest)),
    plant('Rock_Medium_1', [at(23.4, 7.6, 0, 0.9, 0), at(22.4, 1.6, 2, 0.7, 0), at(-1.6, 21, 1, 0.8, 0), at(-22, 9, 4, 1.1, 0)]),
    plant('Rock_Medium_3', [at(23.6, 3.6, 1, 0.8, 0), at(-20.5, 11.6, 2, 0.7, 0), at(-14.5, 19.6, 0.4, 0.8, 0)]),
    plant('Pebble_Round_1', scatter(40, [0.5, 1.1], [0], (x, z) => inland(x, z) > 0.6 && inland(x, z) < 4 && !onJetty(x, z, 0.6)), false),
    plant('Pebble_Round_3', scatter(40, [0.5, 1.1], [0], (x, z) => inland(x, z) > 0.6 && inland(x, z) < 4 && !onJetty(x, z, 0.6)), false),
  );
  return group;
}

function fences(): THREE.Object3D {
  const spots: Spot[] = [];
  const run = (ax: number, az: number, bx: number, bz: number): void => {
    const far = Math.hypot(bx - ax, bz - az);
    const count = Math.round(far / 2);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
      spots.push({ x, z, turn: Math.atan2(-(bz - az), bx - ax), size: 1 });
    }
  };
  run(-13.5, 1.8, -10.2, 6.6);
  run(5.2, -13.6, 11.2, -10.6);
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.8 });
  const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.85, 0.13), wood, spots.length * 2);
  const rail = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 0.11, 0.07), wood, spots.length * 2);
  const place = new THREE.Object3D();
  spots.forEach((s, i) => {
    for (const k of [0, 1]) {
      const dx = k ? 0.5 : -0.5;
      const [px, pz] = [s.x + Math.cos(s.turn) * dx, s.z - Math.sin(s.turn) * dx];
      place.rotation.set(0, s.turn, 0);
      place.position.set(px, height(px, pz) + 0.36, pz);
      place.updateMatrix();
      post.setMatrixAt(i * 2 + k, place.matrix);
      place.position.set(s.x, height(s.x, s.z) + 0.3 + k * 0.3, s.z);
      place.updateMatrix();
      rail.setMatrixAt(i * 2 + k, place.matrix);
    }
  });
  post.castShadow = rail.castShadow = post.receiveShadow = rail.receiveShadow = true;
  group.add(post, rail);
  return group;
}

function butterflies(): { object: THREE.InstancedMesh; update(time: number): void } {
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
  const paths = Array.from({ length: count }, () => ({ x: range(rng, -12, 14), z: range(rng, -8, 8), s: rng() * 100, f: range(rng, 9, 13) }));
  const tints = [0xff7fb8, 0xffc93c, 0x7fd0ff, 0xb48bf0, 0xffffff];
  const color = new THREE.Color();
  for (let i = 0; i < count * 2; i++) object.setColorAt(i, color.set(tints[Math.floor(i / 2) % tints.length]!));
  const [body, flap, all] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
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
        at.set(x, Math.max(height(x, z), 0) + 0.75 + 0.35 * Math.sin(t * 3.1), z);
        turn.setFromAxisAngle(up, t * 1.2);
        body.compose(at, turn, one);
        const beat = Math.sin(time * p.f + p.s) * 1.05 + 0.25;
        object.setMatrixAt(i * 2, all.multiplyMatrices(body, flap.makeRotationZ(beat)));
        object.setMatrixAt(i * 2 + 1, all.multiplyMatrices(body, flap.makeRotationZ(-beat).multiply(new THREE.Matrix4().makeScale(-1, 1, 1))));
      });
      object.instanceMatrix.needsUpdate = true;
    },
  };
}

export class Harbour implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 900);
  readonly view = new Cell<HarbourView>({ near: null, talk: null, cat: null, owner: null, news: null });
  readonly input: Input;
  readonly signs = DOORS.map(({ id }) => ({ id, x: 0, y: 0, shown: false, edge: null as 'left' | 'right' | null }));
  onEnter: ((door: Door) => void) | null = null;
  private readonly light;
  private readonly extras: Extras;
  private readonly player: Person;
  private readonly at = new THREE.Vector3(0, 0, 5.4);
  private facing = Math.PI * 0.12;
  private speed = 0;
  private yaw = -0.35;
  private pitch = 0.2;
  private far = 6.4;
  private readonly look = new THREE.Vector3();
  private walkTo: THREE.Vector2 | null = null;
  private stuck = 0;
  private readonly friends: { person: Person; at: THREE.Vector3; line: string; turn: number; greeted: number }[] = [];
  private readonly cats: Stroller[] = [];
  private readonly submarine = makeSubmarine(1.5);
  private readonly dolphin = new Fish('dolphin', PAINTS.dolphin[0]!, 2);
  private readonly ride = new Fish('dolphin', PAINTS.dolphin[1]!, 2);
  private readonly flutter = butterflies();
  private readonly sparks = new Particles(260);
  private readonly cauldron = cauldronSpot();
  private readonly brew: THREE.Mesh;
  private puff = 0;
  private leap = 3;
  private stepIn = 0;
  private touring = 0;
  private swoop = 0;
  private readonly others = new Others();
  private readonly acting: Acting;
  private newsLeft = 0;
  private live: Live | null = null;
  walked = 0;

  constructor(stage: Stage, look: Look, cats: CatCard[], theme: Theme, start?: Door) {
    this.input = new Input(stage.renderer.domElement);
    this.extras = new Extras(theme);
    this.scene.fog = new THREE.Fog(theme.sky.glow, 70, 330);
    this.light = daylight(this.scene, stage.renderer, 13, theme);
    this.scene.add(makeLand(theme), makeWater(theme), garden(theme), this.extras.object, fences(), makeCottage(), makeVillage(), makeJetty(), makeLighthouse().object, this.submarine, this.dolphin.object, this.ride.object, this.flutter.object, this.sparks.object);
    this.brew = new THREE.Mesh(new THREE.CircleGeometry(0.43, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc46bff, emissive: 0xa03cff, emissiveIntensity: 0.6, roughness: 0.2 }));
    this.brew.position.copy(this.cauldron).y -= 0.1;
    this.scene.add(this.brew);
    this.submarine.position.set(SUB_SPOT.x, 0.1, SUB_SPOT.z);

    this.player = new Person(look);
    this.acting = new Acting(this.player);
    this.scene.add(this.player.object, this.others.object);
    if (start) {
      const { x, z, yaw, facing } = DOORS.find((d) => d.id === start)!.leave;
      this.at.set(x, 0, z);
      this.yaw = yaw;
      this.facing = facing;
    }
    this.at.y = ground(this.at.x, this.at.z);
    this.look.copy(this.at).setY(this.at.y + 1.1);

    LOOKS.filter((l) => l.id !== look.id).slice(0, FRIENDS.length).forEach((l, i) => {
      const { at: [x, z], turn, line } = FRIENDS[i]!;
      const person = new Person(l);
      const at = new THREE.Vector3(x, height(x, z), z);
      person.object.position.copy(at);
      person.object.rotation.y = turn;
      this.scene.add(person.object);
      this.friends.push({ person, at, line, turn, greeted: 0 });
    });
    const spots: [number, number][] = [[2.8, 3], [-6, 5.5], [5, 6.8], [8.3, 6.4], [-1.5, -3.8], [4.4, -8]];
    cats.slice(0, 8).forEach((card, i) => {
      const slot = i < 2 ? i : null;
      const [x, z] = slot === null ? spots[i - 2]! : [this.at.x - 0.8 + i * 1.6, this.at.z - 1];
      const one = new Stroller(card, x, z, slot);
      this.scene.add(one.cat.object);
      this.cats.push(one);
    });

    this.input.onDrag = (dx, dy) => {
      this.yaw -= dx * 0.006;
      this.pitch = clamp(this.pitch + dy * 0.004, 0.08, 1.05);
    };
    this.input.onTap = (x, y) => this.tap(x, y);
    this.input.onAction = () => this.act();
  }

  tour(): void {
    this.touring = 1;
    this.swoop = 1;
    this.input.enabled = false;
  }

  land(): void {
    this.touring = 0;
    this.input.enabled = true;
  }

  enter(door: Door): void {
    if (!this.input.enabled) return;
    this.input.enabled = false;
    this.onEnter?.(door);
  }

  get spot(): Place {
    return { x: this.at.x, z: this.at.z, turn: this.facing };
  }

  join(live: Live): Watcher {
    this.live = live;
    return {
      room: (all) => this.others.room(all),
      arrive: (player) => this.others.add(player),
      depart: (id) => this.others.remove(id),
      move: (id, spot) => this.others.move(id, spot),
      act: (id, act) => this.others.act(id, act),
      pet: (id, by) => {
        const mine = id === live.myId;
        this.stroke(mine ? this.cats[0] : this.others.here.get(id)?.stroller);
        const friend = live.players.get(by)?.name;
        if (mine && friend && this.cats[0]) this.tell(`${friend} petted ${this.cats[0].card.name}`);
      },
    };
  }

  part(): void {
    this.live = null;
    this.others.room([]);
  }

  express(act: string): void {
    this.walkTo = null;
    this.acting.start(act);
    this.live?.act(act);
    sound.play('pop');
  }

  private tell(news: string): void {
    this.newsLeft = 4;
    this.view.patch({ news });
  }

  act(): void {
    const { near } = this.view.get();
    if (near) this.enter(near);
    else this.pet(this.closest());
  }

  private closest(): Stroller | undefined {
    return [...this.cats, ...this.others.cats.map((c) => c.stroller)]
      .map((c) => ({ c, far: c.at.distanceTo(this.at) }))
      .filter(({ far }) => far < 1.5)
      .sort((a, b) => a.far - b.far)[0]?.c;
  }

  private pet(one: Stroller | undefined): void {
    if (!one || one.petted > 0) return;
    const visiting = this.others.cats.find((c) => c.stroller === one);
    if (visiting) this.live?.pet(visiting.id);
    this.stroke(one);
  }

  private stroke(one: Stroller | undefined): void {
    if (!one || one.petted > 0) return;
    one.pet();
    sound.play('meow');
    this.sparks.burst(one.at.clone().setY(one.at.y + 0.75), 9, [0xff5f9a, 0xff9ccb, 0xff7a6b], 'heart', 0.2, 0.9, 1.3, 0.7);
  }

  private tap(x: number, y: number): void {
    const spot = new THREE.Vector3();
    for (const one of [...this.cats, ...this.others.cats.map((c) => c.stroller)]) {
      spot.copy(one.at).setY(one.at.y + 0.35).project(this.camera);
      const near = Math.hypot(((spot.x + 1) / 2) * innerWidth - x, ((1 - spot.y) / 2) * innerHeight - y);
      if (spot.z < 1 && near < 42) return this.pet(one);
    }
    const ray = new THREE.Vector3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    for (let t = 0.5; t < 60; t += 0.12) {
      spot.copy(this.camera.position).addScaledVector(ray, t);
      if (spot.y > ground(spot.x, spot.z)) continue;
      const door = DOORS.find((d) => d.at.distanceTo(new THREE.Vector3(spot.x, d.at.y, spot.z)) < 3.4 && !canStand(spot.x, spot.z));
      this.walkTo = door ? new THREE.Vector2(door.at.x, door.at.z) : new THREE.Vector2(spot.x, spot.z);
      this.stuck = 0;
      if (canStand(spot.x, spot.z)) this.sparks.burst(spot.setY(ground(spot.x, spot.z) + 0.1), 8, [0xffffff, 0xffe066], 'star', 0.22, 0.8, 0.5, 0);
      return;
    }
  }

  private move(dt: number): void {
    const axis = this.input.axis();
    const pushing = Math.hypot(axis.x, axis.y);
    let [wx, wz] = [0, 0];
    if (pushing > 0.12) {
      this.walkTo = null;
      const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
      wx = axis.x * c - axis.y * s;
      wz = -axis.x * s - axis.y * c;
      this.yaw -= axis.x * dt * 0.75;
    } else if (this.walkTo) {
      const [dx, dz] = [this.walkTo.x - this.at.x, this.walkTo.y - this.at.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.18 || this.stuck > 0.5) this.walkTo = null;
      else [wx, wz] = [(dx / far) * Math.min(1, far + 0.3), (dz / far) * Math.min(1, far + 0.3)];
    }
    const wish = Math.min(1, Math.hypot(wx, wz));
    this.speed = damp(this.speed, wish * 4.3, 10, dt);
    if (wish > 0.05) this.facing = dampAngle(this.facing, Math.atan2(wx, wz), 11, dt);
    const hop = this.speed * dt;
    const before = this.at.clone();
    if (hop > 0.0005) {
      for (const swing of [0, 0.5, -0.5, 1, -1, 1.35, -1.35]) {
        const [x, z] = [this.at.x + Math.sin(this.facing + swing) * hop * Math.cos(swing * 0.8), this.at.z + Math.cos(this.facing + swing) * hop * Math.cos(swing * 0.8)];
        const crowd = this.friends.some((f) => Math.hypot(f.at.x - x, f.at.z - z) < 0.6 && Math.hypot(f.at.x - x, f.at.z - z) < Math.hypot(f.at.x - this.at.x, f.at.z - this.at.z));
        if (!canStand(x, z) || crowd) continue;
        this.at.x = x;
        this.at.z = z;
        break;
      }
    }
    const moved = Math.hypot(this.at.x - before.x, this.at.z - before.z) / Math.max(dt, 0.001);
    this.stuck = wish > 0.05 && moved < 0.4 ? this.stuck + dt : 0;
    this.at.y = damp(this.at.y, ground(this.at.x, this.at.z), 16, dt);
    if (!this.acting.update(dt, moved > 0.35)) this.player.play(moved > 2.4 ? 'jog' : moved > 0.35 ? 'walk' : 'idle', 0.18);
    this.player.object.position.copy(this.at);
    this.player.object.rotation.y = this.facing;
    this.player.update(dt * (moved > 2.4 ? moved / 3.6 : moved > 0.35 ? clamp(moved / 1.5, 0.6, 1.7) : 1));
    this.stepIn -= moved * dt;
    this.walked += moved * dt;
    if (this.stepIn < 0) {
      this.stepIn = 1.15;
      if (moved > 0.5) sound.play('step');
    }
  }

  private follow(dt: number, time: number): void {
    const target = new THREE.Vector3(this.at.x, this.at.y + 1.12, this.at.z);
    this.look.lerp(target, 1 - Math.exp(-9 * dt));
    const ray = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const wide = this.camera.aspect < 1 ? 8.6 : 6.6;
    let clear = wide;
    for (let t = 1; t <= wide; t += 0.3) {
      const [x, y, z] = [this.look.x + ray.x * t, this.look.y + ray.y * t, this.look.z + ray.z * t];
      if (y < height(x, z) + 0.25 || (y < height(x, z) + 6 && HOUSES.some((h) => insideBox(h, x, z, 0.5)))) {
        clear = Math.max(2.2, t - 0.4);
        break;
      }
    }
    this.far = clear < this.far ? damp(this.far, clear, 18, dt) : damp(this.far, clear, 3, dt);
    this.camera.position.copy(this.look).addScaledVector(ray, this.far);
    this.camera.position.y = Math.max(this.camera.position.y, 0.35);
    this.camera.lookAt(this.look);
    if (!this.touring && this.swoop < 0.001) return;
    this.swoop = this.touring ? 1 : Math.max(0, this.swoop - dt / 1.7);
    const t = smoothstep(0, 1, this.swoop);
    const turn = 0.5 + Math.sin(time * 0.05) * 0.35;
    const [eye, way] = [this.camera.position.clone(), this.camera.quaternion.clone()];
    this.camera.position.set(Math.sin(turn) * 25, 9.5, 4 + Math.cos(turn) * 25);
    this.camera.lookAt(0, 2.6, 3);
    this.camera.position.lerp(eye, 1 - t);
    this.camera.quaternion.slerp(way, 1 - t);
  }

  private notice(): void {
    const near = DOORS.find((d) => Math.hypot(d.at.x - this.at.x, d.at.z - this.at.z) < d.reach)?.id ?? null;
    const friend = this.friends.find((f) => f.at.distanceTo(this.at) < 2.3);
    const pal = near ? undefined : this.closest();
    const visiting = this.others.cats.find((c) => c.stroller === pal);
    const owner = (visiting && this.live?.players.get(visiting.id)?.name) ?? null;
    const old = this.view.get();
    const talk = friend ? { name: friend.person.look.name, line: friend.line } : null;
    const cat = pal?.card.id ?? null;
    if (old.near !== near || old.cat !== cat || old.owner !== owner || old.talk?.name !== talk?.name) this.view.patch({ near, talk, cat, owner });
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.move(dt);
    this.follow(dt, time);
    for (const f of this.friends) {
      const close = f.at.distanceTo(this.at) < 4.2;
      const turn = close ? Math.atan2(this.at.x - f.at.x, this.at.z - f.at.z) : f.turn;
      f.person.object.rotation.y = dampAngle(f.person.object.rotation.y, turn, 4, dt);
      f.greeted -= dt;
      if (close && f.greeted < -9) f.greeted = 1.9;
      f.person.play(f.greeted > 0 ? 'wave' : close && f.at.distanceTo(this.at) < 2.3 ? 'talk' : 'idle');
      f.person.update(dt);
    }
    for (const one of this.cats) one.update(dt, this.at, this.facing);
    this.others.update(dt, this.camera);
    this.live?.at(this.spot);
    if (this.newsLeft > 0 && (this.newsLeft -= dt) <= 0) this.view.patch({ news: null });
    this.submarine.position.y = 0.12 + Math.sin(time * 1.1) * 0.06;
    this.submarine.rotation.set(Math.sin(time * 0.8) * 0.02, Math.PI * 0.03, Math.sin(time * 0.9) * 0.03);
    this.ride.object.position.set(RIDE.x, -0.6 + Math.sin(time * 1.3) * 0.07, RIDE.z);
    this.ride.object.rotation.set(-0.16 + Math.sin(time * 1.3 + 1) * 0.05, -2.3, 0, 'YXZ');
    this.ride.update(dt, 0.5);
    this.flutter.update(time);
    this.dolphinLeap(dt);

    this.puff -= dt;
    if (this.puff < 0) {
      this.puff = 0.16;
      const at = this.cauldron.clone();
      at.x += range(Math.random, -0.25, 0.25);
      at.z += range(Math.random, -0.25, 0.25);
      this.sparks.add({ at, going: [0.1, 0.55, 0.05], color: Math.random() < 0.5 ? 0xe2b0ff : 0xffb8e4, size: 0.4, life: 1.9, shape: 'puff', grow: 1.3 });
      if (Math.random() < 0.5) this.sparks.add({ at, going: [0, 0.7, 0], color: 0xf3c8ff, size: 0.12, life: 1.1, shape: 'bubble' });
    }
    this.extras.update(dt, time, this.at);
    this.sparks.update(dt);
    this.light.sun.position.set(this.at.x + 8, this.at.y + 14, this.at.z + 11);
    this.light.sun.target.position.copy(this.at);
    this.notice();
    DOORS.forEach((door, i) => {
      const sign = this.signs[i]!;
      const spot = door.sign.clone();
      const far = spot.distanceTo(this.camera.position);
      spot.project(this.camera);
      sign.x = ((spot.x + 1) / 2) * innerWidth;
      sign.y = ((1 - spot.y) / 2) * innerHeight;
      const ahead = spot.z < 1;
      const inView = ahead && Math.abs(spot.x) < 0.9 && spot.y < 0.84 && spot.y > -0.9;
      sign.shown = this.view.get().near !== door.id && (inView ? far > 4 : true);
      sign.edge = inView ? null : (ahead ? spot.x : -spot.x) < 0 ? 'left' : 'right';
      if (sign.edge) {
        sign.x = sign.edge === 'left' ? 0 : innerWidth;
        sign.y = innerHeight * (0.4 + i * 0.1);
      }
    });
  }

  private dolphinLeap(dt: number): void {
    this.leap += dt / 1.9;
    const t = this.leap % 6;
    const { object } = this.dolphin;
    object.visible = t < 1;
    if (t < 1) {
      const lap = Math.floor(this.leap / 6);
      const [cx, cz] = [[21, 34], [2, 38], [28, 26]][lap % 3]!;
      const reach = 7.5 * (t - 0.5);
      object.position.set(cx! + reach, 2.4 * (1 - (2 * t - 1) ** 2) - 0.7, cz! + reach * 0.25);
      object.rotation.set((2 * t - 1) * 0.95, Math.PI / 2 - 0.25, 0, 'YXZ');
      this.dolphin.update(dt, 1.4);
      const splash = (at: number): boolean => t >= at && t - dt / 1.9 < at;
      if (splash(0.16) || splash(0.84)) {
        this.sparks.burst(object.position.clone().setY(0.1), 26, [0xffffff, 0xc8f6ff], 'dot', 0.24, 3, 0.9, -7);
        if (object.position.distanceTo(this.at) < 24) sound.play('splash');
      }
    }
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.input.dispose();
    this.extras.dispose();
    this.acting.stop();
    this.others.dispose();
    this.player.dispose();
    for (const f of this.friends) f.person.dispose();
    for (const c of this.cats) c.cat.dispose();
    this.dolphin.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
