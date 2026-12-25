import * as THREE from 'three';
import { Fish, PAINTS } from '../art/fish';
import { plant, type Spot } from '../art/nature';
import type { Look } from '../art/looks';
import { makeSubmarine } from '../art/submarine';
import { daylight } from '../engine/light';
import { clamp, damp, dampAngle, fbm, makeRng, range, smoothstep } from '../engine/math';
import { sound } from '../engine/sound';
import type { Stage } from '../engine/stage';
import type { Cat as CatCard } from '../save/cats';
import { cauldronSpot, makeCottage, makeJetty, makeLighthouse, makeVillage } from './buildings';
import { makePatch, makePond } from './grounds';
import { built, COTTAGE, height, GARDEN, HOUSES, inland, insideBox, ISLAND, JETTY, LIGHTHOUSE, onJetty, outside, pathNear, POND, STALLS, SUB_SPOT } from './land';
import { Extras } from './extras';
import { Local } from './folk';
import { residents } from './islanders';
import { Stroller } from './stroller';
import type { Theme } from './themes';
import { Walk, type Door, type Start, type Way } from './walk';
import { makeWater } from './water';

const STALL = STALLS[0]!;
export const RIDE = { x: 4.3, z: 19.1 };
const POTION = outside(HOUSES[0]!, -2.95, 3.5);
const MARKET = outside(STALL, 0, 1.6);
const PLOT = outside(GARDEN, 0, GARDEN.d / 2 + 1.1);
const SHORE = outside(POND, 0, POND.r + 1.5);
const LAMP = outside(LIGHTHOUSE, 0, 2.7);
const DOORS: (Way & { leave: Start })[] = [
  { id: 'dive', at: new THREE.Vector3(JETTY.x, JETTY.top, 20.6), sign: new THREE.Vector3(SUB_SPOT.x, 2.35, SUB_SPOT.z), reach: 2.6, leave: { x: JETTY.x, z: 19, yaw: 0, facing: Math.PI } },
  { id: 'potion', at: new THREE.Vector3(POTION.x, 0, POTION.z), sign: new THREE.Vector3(POTION.x, height(POTION.x, POTION.z) + 2.1, POTION.z), reach: 1.6, leave: { ...outside(HOUSES[0]!, -2.6, 4.4), yaw: COTTAGE.turn, facing: COTTAGE.turn } },
  { id: 'dash', at: new THREE.Vector3(0.9, 0, 16.4), sign: new THREE.Vector3(RIDE.x, 2.1, RIDE.z), reach: 2.6, leave: { x: 0.2, z: 14.6, yaw: 0.5, facing: Math.PI + 0.5 } },
  { id: 'garden', at: new THREE.Vector3(PLOT.x, 0, PLOT.z), sign: new THREE.Vector3(GARDEN.x, height(GARDEN.x, GARDEN.z) + 2.4, GARDEN.z), reach: 2.3, leave: { ...outside(GARDEN, 0, GARDEN.d / 2 + 1.8), yaw: GARDEN.turn, facing: GARDEN.turn } },
  { id: 'stones', at: new THREE.Vector3(SHORE.x, 0, SHORE.z), sign: new THREE.Vector3(POND.x, 1.9, POND.z), reach: 1.7, leave: { ...outside(POND, 0, POND.r + 2.1), yaw: POND.turn, facing: POND.turn } },
  { id: 'market', at: new THREE.Vector3(MARKET.x, 0, MARKET.z), sign: new THREE.Vector3(STALL.x, height(STALL.x, STALL.z) + 3, STALL.z), reach: 1.7, leave: { ...outside(STALL, 0, 2.1), yaw: STALL.turn, facing: STALL.turn } },
  { id: 'lighthouse', at: new THREE.Vector3(LAMP.x, 0, LAMP.z), sign: new THREE.Vector3(LIGHTHOUSE.x, height(LIGHTHOUSE.x, LIGHTHOUSE.z) + 5, LIGHTHOUSE.z), reach: 1.5, leave: { ...outside(LIGHTHOUSE, 0, 3.4), yaw: LIGHTHOUSE.turn, facing: LIGHTHOUSE.turn } },
  ...HOUSES.map((house) => {
    const front = house.d / 2 - 0.3;
    const step = outside(house, -1, front + 0.9);
    const lintel = outside(house, -1, front + 0.2);
    return {
      id: house.id, reach: 1.25, within: 9,
      at: new THREE.Vector3(step.x, 0, step.z),
      sign: new THREE.Vector3(lintel.x, height(house.x, house.z) + 3, lintel.z),
      leave: { ...outside(house, -1, front + 1.7), yaw: house.turn, facing: house.turn },
    };
  }),
];
const CHEST = 1.12;
const LEVEL = 0.14;
const ANGLE = 0.95;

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
      const [x, z] = [range(rng, -36, 25), range(rng, -29, 26)];
      if (ok(x, z)) spots.push({ x, y: height(x, z) - 0.02, z, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! });
    }
    return spots;
  };
  const at = (x: number, z: number, turn: number, size: number, tint: number): Spot => ({ x, y: height(x, z) - 0.05, z, turn, size, tint });
  const patch = (x: number, z: number): boolean => free(x, z, 0.6, 0.9) && fbm(x * 0.3 + 9, z * 0.3) > 0.47;
  const edge = (x: number, z: number): boolean => free(x, z, 0.3, 0.95) && (pathNear(x, z) < 1.9 || HOUSES.some((h) => insideBox(h, x, z, 1.3)));
  const forest = (x: number, z: number): boolean => free(x, z, 2.4, 3) && inland(x, z) > 6.5 && (z < -13 || x < -27);
  const tiles = (name: string, spots: Spot[]): void => {
    const shares = new Map<number, Spot[]>();
    for (const spot of spots) {
      const tile = Math.floor((spot.x + 40.5) / 13.5) * 10 + Math.floor((spot.z + 40.5) / 13.5);
      shares.set(tile, [...(shares.get(tile) ?? []), spot]);
    }
    for (const share of shares.values()) {
      const tile = plant(name, share, false);
      tile.userData.near = new THREE.Vector3(share.reduce((sum, s) => sum + s.x, 0) / share.length, 0, share.reduce((sum, s) => sum + s.z, 0) / share.length);
      group.add(tile);
    }
  };
  tiles('Grass_Common_Short', scatter(3000, [0.13, 0.24], greens, (x, z) => free(x, z, 0.1, 0.95)));
  tiles('Grass_Wispy_Short', scatter(380, [0.15, 0.25], greens, (x, z) => free(x, z, 0.1, 1)));
  tiles('Flower_4_Group', scatter(42, [0.15, 0.23], [0], patch));
  tiles('Flower_3_Group', scatter(155, [0.18, 0.27], [0], patch));
  tiles('Flower_4_Single', scatter(65, [0.15, 0.22], [0], edge));
  tiles('Flower_3_Single', scatter(195, [0.18, 0.27], [0], edge));
  group.add(
    plant('Fern_1', scatter(26, [0.5, 0.8], greens, (x, z) => free(x, z, 0.5, 2) && z < -8), false),
    plant('Mushroom_Common', scatter(12, [0.5, 0.9], [0xff5f7f, 0xffa03a, 0xb77bff], (x, z) => free(x, z, 0.6, 1.6) && z < -6), false),
    plant('Bush_Common_Flowers', scatter(26, [0.55, 0.95], greens, (x, z) => free(x, z, 0.9, 2))),
    plant('Bush_Common', scatter(22, [0.55, 1], bushes, (x, z) => free(x, z, 0.9, 2.2))),
    plant('TwistedTree_1', [at(-13.8, 4.8, 0.4, 0.42, pick(blossom, 0)), at(6.4, -9.4, 2, 0.4, pick(blossom, 1)), at(-3.5, -7.6, 1, 0.38, pick(blossom, 2))]),
    plant('TwistedTree_3', [at(17.6, 0.8, 1.2, 0.36, pick(blossom, 2)), at(-14.4, -8.5, 3, 0.46, pick(blossom, 3)), at(-27.4, 3, 1.7, 0.44, pick(blossom, 1))]),
    plant(pines ? 'Pine_1' : 'CommonTree_3', scatter(pines ? 20 : 12, [0.7, 1.05], leaves, forest)),
    plant(pines ? 'Pine_3' : 'CommonTree_1', scatter(pines ? 14 : 8, [0.7, 1], leaves, forest)),
    plant('Rock_Medium_1', [at(23.4, 7.6, 0, 0.9, 0), at(22.4, 1.6, 2, 0.7, 0), at(-1.6, 21, 1, 0.8, 0), at(-33.6, 7, 4, 1.1, 0), at(-24.6, 13.2, 1, 0.45, 0)]),
    plant('Rock_Medium_3', [at(23.6, 3.6, 1, 0.8, 0), at(-33, -3, 2, 0.9, 0), at(-16.5, 20.6, 0.4, 0.8, 0), at(-19.2, 13, 3, 0.4, 0)]),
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

export class Harbour extends Walk {
  private readonly light;
  private readonly extras: Extras;
  private readonly plants: THREE.Group;
  private pitch = 0.2;
  private far = 6.4;
  private aside = 0;
  private side = 0;
  private readonly submarine = makeSubmarine(1.5);
  private readonly dolphin = new Fish('dolphin', PAINTS.dolphin[0]!, 2);
  private readonly ride = new Fish('dolphin', PAINTS.dolphin[1]!, 2);
  private readonly flutter = butterflies();
  private readonly cauldron = cauldronSpot();
  private puff = 0;
  private leap = 3;
  private touring = 0;
  private swoop = 0;

  constructor(stage: Stage, look: Look, cats: CatCard[], theme: Theme, start?: Door) {
    super(stage, look, ISLAND, DOORS, DOORS.find((d) => d.id === start)?.leave ?? { x: 0, z: 5.4, yaw: -0.35, facing: Math.PI * 0.12 });
    this.extras = new Extras(theme);
    this.plants = garden(theme);
    this.scene.fog = new THREE.Fog(theme.sky.glow, 70, 330);
    this.light = daylight(this.scene, stage.renderer, 13, theme);
    this.scene.add(makeLand(theme), makeWater(theme), this.plants, this.extras.object, fences(), makeCottage(), makeVillage(), makePatch(theme), makePond(theme), makeJetty(), makeLighthouse().object, this.submarine, this.dolphin.object, this.ride.object, this.flutter.object);
    const brew = new THREE.Mesh(new THREE.CircleGeometry(0.43, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc46bff, emissive: 0xa03cff, emissiveIntensity: 0.6, roughness: 0.2 }));
    brew.position.copy(this.cauldron).y -= 0.1;
    this.scene.add(brew);
    this.submarine.position.set(SUB_SPOT.x, 0.1, SUB_SPOT.z);

    for (const { islander, look: theirs } of residents(look.id)) this.addLocal(new Local(islander, theirs, height(...islander.at)));
    const spots: [number, number][] = [[2.8, 3], [-6, 5.5], [5, 6.8], [8.3, 6.4], [-1.5, -3.8], [4.4, -8]];
    cats.slice(0, 8).forEach((card, i) => {
      const slot = i < 2 ? i : null;
      const [x, z] = slot === null ? spots[i - 2]! : [this.at.x - 0.8 + i * 1.6, this.at.z - 1];
      this.addCat(new Stroller(card, ISLAND, x, z, slot));
    });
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

  protected turn(dx: number, dy: number): void {
    this.yaw -= dx * 0.006;
    this.pitch = clamp(this.pitch + dy * 0.004, 0.08, 1.05);
  }

  override talk(one?: Local): void {
    super.talk(one);
    if (!this.partner) return;
    const { at } = this.partner;
    const behind = Math.atan2(this.at.x - at.x, this.at.z - at.z);
    const middle = this.at.clone().add(at).multiplyScalar(0.5);
    middle.y += CHEST;
    const turnTo = (yaw: number): number => Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)));
    const room = (yaw: number): number => this.clearance(middle, this.ray(yaw, LEVEL), this.standOff);
    this.side = [behind - ANGLE, behind + ANGLE].sort((a, b) => room(b) - room(a) || turnTo(a) - turnTo(b))[0]!;
  }

  private get standOff(): number {
    return this.camera.aspect < 1 ? 6 : this.teaching ? 5 : 4.2;
  }

  private ray(yaw: number, pitch: number): THREE.Vector3 {
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  private clearance(from: THREE.Vector3, ray: THREE.Vector3, wide: number): number {
    for (let t = 1; t <= wide; t += 0.3) {
      const [x, y, z] = [from.x + ray.x * t, from.y + ray.y * t, from.z + ray.z * t];
      if (y < height(x, z) + 0.25 || (y < height(x, z) + 6 && HOUSES.some((h) => insideBox(h, x, z, 0.5))) || (y < height(x, z) + 3.4 && STALLS.some((s) => insideBox(s, x, z, 0.5)))) return Math.max(2.2, t - 0.4);
    }
    return wide;
  }

  private stepAside(dt: number): void {
    const was = this.aside;
    const goal = this.partner ? (this.teaching ? 0.29 : 0.2) : 0;
    this.aside = Math.abs(was - goal) < 0.001 ? goal : damp(was, goal, 5, dt);
    if (this.aside === was) return;
    if (!this.aside) return this.camera.clearViewOffset();
    const [w, h] = [innerWidth, innerHeight];
    const upright = w < h && w <= 920;
    this.camera.setViewOffset(w, h, upright ? 0 : w * this.aside, upright ? h * 1.3 * this.aside : 0, w, h);
  }

  protected follow(dt: number, time: number): void {
    const { partner } = this;
    const target = this.at.clone();
    if (partner) {
      target.lerp(partner.at, 0.5);
      this.yaw = dampAngle(this.yaw, this.side, 4, dt);
      this.pitch = damp(this.pitch, LEVEL, 4, dt);
    }
    target.y += CHEST;
    this.look.lerp(target, 1 - Math.exp((partner ? -5 : -9) * dt));
    this.stepAside(dt);
    const ray = this.ray(this.yaw, this.pitch);
    const clear = this.clearance(this.look, ray, partner ? this.standOff : this.camera.aspect < 1 ? 8.6 : 6.6);
    this.far = clear < this.far ? damp(this.far, clear, partner ? 5 : 18, dt) : damp(this.far, clear, 3, dt);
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

  override update(dt: number, time: number): void {
    super.update(dt, time);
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
    for (const tile of this.plants.children) if (tile.userData.near) tile.visible = this.swoop > 0 || this.camera.position.distanceTo(tile.userData.near as THREE.Vector3) < 32;
    this.light.sun.position.set(this.at.x + 8, this.at.y + 14, this.at.z + 11);
    this.light.sun.target.position.copy(this.at);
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

  override dispose(): void {
    this.extras.dispose();
    this.dolphin.dispose();
    this.ride.dispose();
    this.light.dispose();
    super.dispose();
  }
}
