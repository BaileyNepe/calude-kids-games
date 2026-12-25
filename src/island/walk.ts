import * as THREE from 'three';
import type { Look } from '../art/looks';
import { breeze } from '../art/nature';
import { Person } from '../art/people';
import { Cell } from '../engine/cell';
import { Input } from '../engine/input';
import { clamp, damp, dampAngle } from '../engine/math';
import { Particles } from '../engine/particles';
import { sound } from '../engine/sound';
import { disposeScene, type Stage, type World } from '../engine/stage';
import type { Live, Watcher } from '../live/live';
import type { Spot as Place } from '../live/protocol';
import type { GameName } from '../save/save';
import { Acting } from './acting';
import type { Floor, House } from './land';
import { Others } from './others';
import type { Stroller } from './stroller';

export type Door = GameName | House | 'shop' | 'album' | 'out';

export interface Way {
  id: Door;
  at: THREE.Vector3;
  sign: THREE.Vector3;
  reach: number;
  within?: number;
  touch?: THREE.Sphere;
}

export interface Talk {
  name: string;
  line: string;
}

export interface WalkView {
  near: Door | null;
  talk: Talk | null;
  cat: string | null;
  owner: string | null;
  news: string | null;
}

export interface Start {
  x: number;
  z: number;
  yaw: number;
  facing: number;
}

export abstract class Walk implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 900);
  readonly view = new Cell<WalkView>({ near: null, talk: null, cat: null, owner: null, news: null });
  readonly input: Input;
  readonly signs: { id: Door; x: number; y: number; shown: boolean; edge: 'left' | 'right' | null }[];
  onEnter: ((door: Door) => void) | null = null;
  walked = 0;
  protected readonly player: Person;
  protected readonly at = new THREE.Vector3();
  protected readonly cats: Stroller[] = [];
  protected readonly sparks = new Particles(260);
  protected readonly look = new THREE.Vector3();
  protected yaw: number;
  protected steer = 0.75;
  protected grab = 3.4;
  protected pinned = 0.4;
  private facing: number;
  private speed = 0;
  private walkTo: THREE.Vector2 | null = null;
  private stuck = 0;
  private stepIn = 0;
  private newsLeft = 0;
  private live: Live | null = null;
  private readonly others: Others;
  private readonly acting: Acting;

  constructor(
    stage: Stage,
    look: Look,
    protected readonly floor: Floor,
    private readonly ways: readonly Way[],
    { x, z, yaw, facing }: Start,
  ) {
    this.input = new Input(stage.renderer.domElement);
    this.signs = ways.map(({ id }) => ({ id, x: 0, y: 0, shown: false, edge: null }));
    this.others = new Others(floor);
    this.player = new Person(look);
    this.acting = new Acting(this.player);
    this.scene.add(this.player.object, this.others.object, this.sparks.object);
    this.at.set(x, floor.height(x, z), z);
    this.yaw = yaw;
    this.facing = facing;
    this.look.copy(this.at).setY(this.at.y + 1.1);
    this.input.onDrag = (dx, dy) => this.turn(dx, dy);
    this.input.onTap = (tx, ty) => this.tap(tx, ty);
    this.input.onAction = () => this.act();
  }

  protected abstract turn(dx: number, dy: number): void;
  protected abstract follow(dt: number, time: number): void;

  protected crowded(_x: number, _z: number): boolean {
    return false;
  }

  protected talk(): Talk | null {
    return null;
  }

  protected addCat(cat: Stroller): void {
    this.cats.push(cat);
    this.scene.add(cat.cat.object);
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
      const pressed = this.ways.find(({ touch }) => touch?.containsPoint(spot));
      if (pressed) {
        this.walkTo = new THREE.Vector2(pressed.at.x, pressed.at.z);
        this.stuck = 0;
        return;
      }
      if (spot.y > this.floor.height(spot.x, spot.z)) continue;
      const open = this.floor.stand(spot.x, spot.z);
      const door = open ? undefined : this.nearest(spot, () => this.grab);
      this.walkTo = door ? new THREE.Vector2(door.at.x, door.at.z) : new THREE.Vector2(spot.x, spot.z);
      this.stuck = 0;
      if (open) this.sparks.burst(spot.setY(this.floor.height(spot.x, spot.z) + 0.1), 8, [0xffffff, 0xffe066], 'star', 0.22, 0.8, 0.5, 0);
      return;
    }
  }

  private nearest(from: THREE.Vector3, reach: (way: Way) => number): Way | undefined {
    return this.ways
      .map((way) => ({ way, far: Math.hypot(way.at.x - from.x, way.at.z - from.z) }))
      .filter(({ way, far }) => far < reach(way))
      .sort((a, b) => a.far - b.far)[0]?.way;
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
      this.yaw -= axis.x * dt * this.steer;
    } else if (this.walkTo) {
      const [dx, dz] = [this.walkTo.x - this.at.x, this.walkTo.y - this.at.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.18 || this.stuck > 0.25) this.walkTo = null;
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
        if (!this.floor.stand(x, z) || this.crowded(x, z)) continue;
        this.at.x = x;
        this.at.z = z;
        break;
      }
    }
    const moved = Math.hypot(this.at.x - before.x, this.at.z - before.z) / Math.max(dt, 0.001);
    this.stuck = wish > 0.05 && moved < 0.4 ? this.stuck + dt : 0;
    this.at.y = damp(this.at.y, this.floor.height(this.at.x, this.at.z), 16, dt);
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

  private notice(): void {
    const near = this.nearest(this.at, (way) => way.reach)?.id ?? null;
    const pal = near ? undefined : this.closest();
    const visiting = this.others.cats.find((c) => c.stroller === pal);
    const owner = (visiting && this.live?.players.get(visiting.id)?.name) ?? null;
    const old = this.view.get();
    const talk = this.talk();
    const cat = pal?.card.id ?? null;
    if (old.near !== near || old.cat !== cat || old.owner !== owner || old.talk?.name !== talk?.name) this.view.patch({ near, talk, cat, owner });
  }

  private pinSigns(): void {
    this.ways.forEach((way, i) => {
      const sign = this.signs[i]!;
      const spot = way.sign.clone();
      const far = spot.distanceTo(this.camera.position);
      spot.project(this.camera);
      sign.x = ((spot.x + 1) / 2) * innerWidth;
      sign.y = ((1 - spot.y) / 2) * innerHeight;
      const ahead = spot.z < 1;
      const inView = ahead && Math.abs(spot.x) < 0.9 && spot.y < 0.84 && spot.y > -0.9;
      const close = way.within === undefined || way.at.distanceTo(this.at) < way.within;
      sign.shown = this.view.get().near !== way.id && close && (inView ? far > 4 : way.within === undefined);
      sign.edge = inView ? null : (ahead ? spot.x : -spot.x) < 0 ? 'left' : 'right';
      if (sign.edge) {
        sign.x = sign.edge === 'left' ? 0 : innerWidth;
        sign.y = innerHeight * (this.pinned + i * 0.1);
      }
    });
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.move(dt);
    this.follow(dt, time);
    for (const one of this.cats) one.update(dt, this.at, this.facing);
    this.others.update(dt, this.camera);
    this.live?.at(this.spot);
    if (this.newsLeft > 0 && (this.newsLeft -= dt) <= 0) this.view.patch({ news: null });
    this.sparks.update(dt);
    this.notice();
    this.pinSigns();
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.input.dispose();
    this.acting.stop();
    this.others.dispose();
    this.player.dispose();
    for (const c of this.cats) c.cat.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
