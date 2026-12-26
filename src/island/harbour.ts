import * as THREE from 'three';
import { Fish, PAINTS } from '../art/fish';
import type { Look } from '../art/looks';
import { makeSubmarine } from '../art/submarine';
import { daylight } from '../engine/light';
import { clamp, damp, dampAngle, range, smoothstep } from '../engine/math';
import { sound } from '../engine/sound';
import type { Stage } from '../engine/stage';
import type { Cat as CatCard } from '../save/cats';
import type { GameName } from '../save/save';
import { cauldronSpot, makeHouses, makeJetty, makeLighthouse, stand } from './buildings';
import { entries, subSpot, type Door } from './doors';
import { Extras } from './extras';
import { Local } from './folk';
import { makePond } from './grounds';
import { Hunt } from './hunt';
import { residents, tipsFor, type Post } from './islanders';
import { insideBox, landFor, LIGHTHOUSE_SIZE, PLOT_SIZES, type Land } from './land';
import { Plots } from './plots';
import { makeBridges, makeButterflies, makeFences, makeGround, makePlants } from './scenery';
import { folkSpots, hidingPlaces } from './spots';
import { Stroller } from './stroller';
import type { Theme } from './themes';
import { Walk } from './walk';
import { makeWater } from './water';

const CHEST = 1.12;
const LEVEL = 0.14;
const ANGLE = 0.95;
const HOUSE_TALL = 6;
const FOLLOWING = 2;
const ROAMING = 6;

export interface Trip {
  look: Look;
  cats: CatCard[];
  theme: Theme;
  place: number;
  games: readonly GameName[];
  luck: number;
  found: readonly string[];
  from?: Door | undefined;
}

function leaps(land: Land): THREE.Vector2[] {
  const { start } = land;
  const spots: { at: THREE.Vector2; far: number }[] = [];
  for (let x = -60; x <= 60; x += 4) for (let z = -60; z <= 60; z += 4) {
    if ([-5, 0, 5].every((k) => land.shoreline(x + k, z + k * 0.25) < -6)) spots.push({ at: new THREE.Vector2(x, z), far: Math.hypot(x - start.x, z - start.z) });
  }
  const chosen: THREE.Vector2[] = [];
  for (const { at } of spots.sort((a, b) => a.far - b.far)) if (chosen.length < 3 && chosen.every((c) => c.distanceTo(at) > 14)) chosen.push(at);
  return chosen;
}

function roamingSpots({ floor, start }: Land, count: number): [number, number][] {
  const spots: [number, number][] = [];
  for (let tries = 0; spots.length < count && tries < 600; tries++) {
    const [turn, out] = [tries * 2.4, 4 + (tries % 40) * 0.25];
    const [x, z] = [start.x + Math.sin(turn) * out, start.z + Math.cos(turn) * out];
    if (floor.roam(x, z) && spots.every(([a, b]) => Math.hypot(a - x, b - z) > 3)) spots.push([x, z]);
  }
  return spots;
}

const MOST_LIFT = 0.66;
const [RISE, STEEPEST] = [0.3, 1.25];

export class Harbour extends Walk {
  private readonly light;
  private readonly extras: Extras;
  private readonly plants: THREE.Group;
  private readonly plots: Plots;
  private readonly flutter;
  private readonly hunt: Hunt;
  private readonly submarine: THREE.Object3D | null = null;
  private readonly ride: Fish | null = null;
  private readonly cauldron: THREE.Vector3 | null = null;
  private readonly dolphin = new Fish('dolphin', PAINTS.dolphin[0]!, 2);
  private readonly leaps: THREE.Vector2[];
  protected readonly zooms = [0.45, 2.4] as const;
  private pitch = 0.2;
  private far = 6.4;
  private lift = 0;
  private aside = 0;
  private side = 0;
  private puff = 0;
  private leap = 3;
  private touring = 0;
  private swoop = 0;
  private readonly games: readonly GameName[];
  private readonly isle: Land;

  constructor(stage: Stage, { look, cats, theme, place, games, luck, found, from }: Trip) {
    const land = landFor(place);
    const doors = entries(land, games);
    super(stage, look, land.floor, doors, doors.find((d) => d.id === from)?.leave ?? land.start);
    this.isle = land;
    this.games = games;
    const folk = folkSpots(land, doors);
    const hidden = hidingPlaces(land, doors, folk, place, luck);
    this.hunt = new Hunt(land, hidden, theme, found);
    const arrivals = [land.start, ...doors.map((d) => d.leave)];
    this.extras = new Extras(theme, land, { hidden, arrivals });
    this.plants = makePlants(theme, land, hidden, arrivals);
    this.plots = new Plots(theme, land);
    this.flutter = makeButterflies(land);
    this.leaps = leaps(land);
    this.scene.fog = new THREE.Fog(theme.sky.glow, 70, 330);
    this.light = daylight(this.scene, stage.renderer, 13, theme);
    const tower = stand(makeLighthouse().object, land, land.lighthouse);
    this.scene.add(makeGround(theme, land), makeWater(theme, land), this.plants, this.extras.object, makeFences(land), makeBridges(land), makeHouses(land), this.plots.object, makePond(theme, land), makeJetty(land), tower, this.dolphin.object, this.flutter.object, this.hunt.object);
    if (games.includes('potion')) {
      this.cauldron = cauldronSpot(land);
      const brew = new THREE.Mesh(new THREE.CircleGeometry(0.43, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc46bff, emissive: 0xa03cff, emissiveIntensity: 0.6, roughness: 0.2 }));
      brew.position.copy(this.cauldron).y -= 0.1;
      this.scene.add(brew);
    }
    if (games.includes('dive')) {
      const { x, z } = subSpot(land);
      this.submarine = makeSubmarine(1.5);
      this.submarine.position.set(x, 0.1, z);
      this.scene.add(this.submarine);
    }
    if (land.plan.ride) {
      this.ride = new Fish('dolphin', PAINTS.dolphin[1]!, 2);
      this.scene.add(this.ride.object);
    }
    for (const { islander, look: theirs } of residents(look.id)) {
      const spot = folk[islander.id];
      this.addLocal(new Local(islander, theirs, spot, land.floor.height(spot.x, spot.z)));
    }
    const spots = roamingSpots(land, ROAMING);
    cats.slice(0, FOLLOWING + spots.length).forEach((card, i) => {
      const slot = i < FOLLOWING ? i : null;
      const [x, z] = slot === null ? spots[i - FOLLOWING]! : this.floor.stand(this.at.x - 0.8 + i * 1.6, this.at.z - 1) ? [this.at.x - 0.8 + i * 1.6, this.at.z - 1] : [this.at.x, this.at.z];
      this.addCat(new Stroller(card, this.floor, x, z, slot));
    });
  }

  override tips(post: Post): string[] {
    const clue = this.hunt.clue(this.isle, post);
    return [...(clue ? [clue] : []), ...tipsFor(post, this.games)];
  }

  protected override searching(): { cover: string; open: () => void } | null {
    const one = this.hunt.near(this.at);
    return one && {
      cover: one.cover,
      open: () => {
        this.hunt.open(one, this.sparks);
        this.show(one.find.id);
      },
    };
  }

  override keepFound(): void {
    super.keepFound();
    this.hunt.put();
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
      if (this.blocked(from.x + ray.x * t, from.y + ray.y * t, from.z + ray.z * t)) return Math.max(2.2, t - 0.4);
    }
    return wide;
  }

  private get slope(): number {
    return this.partner ? this.pitch : Math.min(STEEPEST, this.pitch + Math.max(0, this.zoom - 1) * RISE);
  }

  private over(wide: number): number {
    for (let lift = 0; lift < MOST_LIFT; lift += 0.06) {
      const ray = this.ray(this.yaw, this.slope + lift);
      let free = true;
      for (let t = 1; free && t <= wide; t += 0.6) free = this.look.y + ray.y * t > this.isle.height(this.look.x + ray.x * t, this.look.z + ray.z * t) + 0.4;
      if (free) return lift;
    }
    return MOST_LIFT;
  }

  private blocked(x: number, y: number, z: number): boolean {
    const land = this.isle;
    const { crag } = land.plan;
    const ground = land.height(x, z);
    const up = y - ground;
    return up < 0.25
      || (up < HOUSE_TALL && land.houses.some((h) => insideBox(h, x, z, 0.5)))
      || land.plots.some((p) => up < PLOT_SIZES[p.id].tall + 0.4 && insideBox(p, x, z, 0.5))
      || land.stalls.some((s) => up < PLOT_SIZES.market.tall + 0.4 && insideBox(s, x, z, 0.5))
      || (up < HOUSE_TALL && Math.hypot(x - land.lighthouse.x, z - land.lighthouse.z) < LIGHTHOUSE_SIZE)
      || (crag !== undefined && y < crag.tall * (1.12 - Math.hypot(x - crag.x, z - crag.z) / crag.r));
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
    const wide = partner ? this.standOff : (this.camera.aspect < 1 ? 8.6 : 6.6) * this.zoom;
    this.lift = damp(this.lift, this.over(wide), 4, dt);
    const ray = this.ray(this.yaw, this.slope + this.lift);
    const clear = this.clearance(this.look, ray, wide);
    const widening = !partner && this.zoomed - this.zoom > 0.01;
    this.far = clear < this.far ? damp(this.far, clear, partner ? 5 : 18, dt) : damp(this.far, clear, widening ? 14 : 3, dt);
    this.camera.position.copy(this.look).addScaledVector(ray, this.far);
    this.camera.position.y = Math.max(this.camera.position.y, 0.35);
    this.camera.lookAt(this.look);
    if (!this.touring && this.swoop < 0.001) return;
    this.swoop = this.touring ? 1 : Math.max(0, this.swoop - dt / 1.7);
    const t = smoothstep(0, 1, this.swoop);
    const turn = 0.5 + Math.sin(time * 0.05) * 0.35;
    const [eye, way] = [this.camera.position.clone(), this.camera.quaternion.clone()];
    const { start } = this.isle;
    const [x, z] = [start.x + Math.sin(turn + start.yaw) * 25, start.z + Math.cos(turn + start.yaw) * 25];
    this.camera.position.set(x, Math.max(9.5, this.isle.height(x, z) + 7), z);
    this.camera.lookAt(start.x, this.isle.height(start.x, start.z) + 1.8, start.z);
    this.camera.position.lerp(eye, 1 - t);
    this.camera.quaternion.slerp(way, 1 - t);
  }

  override update(dt: number, time: number): void {
    super.update(dt, time);
    this.plots.update(dt, time);
    this.hunt.update(dt, time, this.at, this.sparks);
    if (this.submarine) {
      this.submarine.position.y = 0.12 + Math.sin(time * 1.1) * 0.06;
      this.submarine.rotation.set(Math.sin(time * 0.8) * 0.02, this.isle.jetty.turn + Math.PI * 0.03, Math.sin(time * 0.9) * 0.03);
    }
    const { ride: beach } = this.isle.plan;
    if (this.ride && beach) {
      const [x, z] = beach.swim;
      this.ride.object.position.set(x, -0.6 + Math.sin(time * 1.3) * 0.07, z);
      this.ride.object.rotation.set(-0.16 + Math.sin(time * 1.3 + 1) * 0.05, Math.atan2(beach.x - x, beach.z - z), 0, 'YXZ');
      this.ride.update(dt, 0.5);
    }
    this.flutter.update(time);
    this.dolphinLeap(dt);

    this.simmer(dt);
    this.extras.update(dt, time, this.at);
    for (const tile of this.plants.children) if (tile.userData.near) tile.visible = this.swoop > 0 || this.camera.position.distanceTo(tile.userData.near as THREE.Vector3) < 32;
    this.light.sun.position.set(this.at.x + 8, this.at.y + 14, this.at.z + 11);
    this.light.sun.target.position.copy(this.at);
  }

  private simmer(dt: number): void {
    if (!this.cauldron || (this.puff -= dt) > 0) return;
    this.puff = 0.16;
    const at = this.cauldron.clone();
    at.x += range(Math.random, -0.25, 0.25);
    at.z += range(Math.random, -0.25, 0.25);
    this.sparks.add({ at, going: [0.1, 0.55, 0.05], color: Math.random() < 0.5 ? 0xe2b0ff : 0xffb8e4, size: 0.4, life: 1.9, shape: 'puff', grow: 1.3 });
    if (Math.random() < 0.5) this.sparks.add({ at, going: [0, 0.7, 0], color: 0xf3c8ff, size: 0.12, life: 1.1, shape: 'bubble' });
  }

  private dolphinLeap(dt: number): void {
    if (!this.leaps.length) return;
    this.leap += dt / 1.9;
    const t = this.leap % 6;
    const { object } = this.dolphin;
    object.visible = t < 1;
    if (t < 1) {
      const { x, y: z } = this.leaps[Math.floor(this.leap / 6) % this.leaps.length]!;
      const reach = 7.5 * (t - 0.5);
      object.position.set(x + reach, 2.4 * (1 - (2 * t - 1) ** 2) - 0.7, z + reach * 0.25);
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
    this.ride?.dispose();
    this.hunt.dispose();
    this.light.dispose();
    super.dispose();
  }
}
