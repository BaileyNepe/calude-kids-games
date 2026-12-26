import * as THREE from 'three';
import { Cat } from '../art/cat';
import type { Look } from '../art/looks';
import { breeze } from '../art/nature';
import { Person } from '../art/people';
import { Cell } from '../engine/cell';
import { frame, isShort } from '../engine/frame';
import { daylight, type Daylight } from '../engine/light';
import { range } from '../engine/math';
import { Particles, type Shape } from '../engine/particles';
import { disposeScene, type Stage } from '../engine/stage';
import type { Theme } from '../island/themes';
import type { Match } from '../live/match';
import type { Level } from '../maths/types';
import type { Cat as CatCard } from '../save/cats';
import type { SaveBox } from '../save/save';
import type { GameLevels } from './levels';
import { Rounds, type Puzzle } from './rounds';

export interface Kit {
  stage: Stage;
  save: SaveBox;
  look: Look;
  buddy: CatCard;
  theme: Theme;
  match?: Match | undefined;
}

interface Game<P extends Puzzle> {
  rounds: number;
  levels: GameLevels<P['skill']>;
  make: (skill: P['skill'], level: Level, rng: () => number) => P;
  pause?: number;
  reach?: number;
  fov?: number;
}

export interface Shot {
  at: THREE.Vector3;
  wide: number;
  high: number;
  lean: number;
  turn?: number;
}

const CONFETTI = [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff];
export const PASTELS = [0xff9cc2, 0x8fd3ff, 0xffd76a, 0xa7e08a, 0xc6a5ff] as const;

export abstract class Workshop<P extends Puzzle> extends Rounds<P> {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly busy = new Cell(false);
  protected readonly light: Daylight;
  protected readonly sparks = new Particles(520);
  protected readonly person: Person;
  protected readonly cat: Cat;
  protected tall = false;
  protected short = false;
  protected readonly heart = new THREE.Vector3(0, 2, 0);
  private readonly timers: { left: number; then: () => void }[] = [];
  protected party = 0;

  constructor({ stage, save, look, buddy, theme }: Kit, { rounds, levels, make, pause, reach = 9, fov = 36 }: Game<P>) {
    super(save, rounds, levels, make, pause);
    this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 500);
    this.scene.fog = new THREE.Fog(theme.sky.glow, 30, 110);
    this.light = daylight(this.scene, stage.renderer, reach, theme);
    this.person = new Person(look);
    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.scene.add(this.person.object, this.cat.object, this.sparks.object);
  }

  protected abstract act(dt: number, time: number): void;
  protected abstract aim(): void;

  protected later(seconds: number, then: () => void): void {
    this.timers.push({ left: seconds, then });
  }

  protected get working(): boolean {
    return this.view.get().phase === 'work' && this.view.get().puzzle !== null && !this.busy.get();
  }

  protected quiet(): void {
    if (this.view.get().message) this.view.patch({ message: '', right: null });
  }

  protected burst(at: THREE.Vector3, count: number, colors: number[], shape: Shape, size = 0.3): void {
    this.sparks.burst(at, count, colors, shape, size, 2.8, 1.2, -2);
  }

  protected celebrate(last: boolean): void {
    this.person.play('cheer');
    this.cat.play('call');
    if (last) this.party = 4;
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.tick(dt);
    for (const timer of [...this.timers]) {
      timer.left -= dt;
      if (timer.left > 0) continue;
      this.timers.splice(this.timers.indexOf(timer), 1);
      timer.then();
    }
    this.act(dt, time);
    this.person.update(dt);
    this.cat.update(dt);
    if (this.party > 0) {
      this.party -= dt;
      const { x, y, z } = this.heart;
      for (let i = 0; i < 3; i++) this.sparks.add({ at: new THREE.Vector3(x + range(Math.random, -4, 4), y + range(Math.random, 1.5, 3.5), z + range(Math.random, -2, 2)), going: [range(Math.random, -0.6, 0.6), -0.8, 0], pull: -0.6, drag: 0.4, color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)]!, size: 0.18, life: 3, shape: 'paper' });
    }
    this.sparks.update(dt);
  }

  protected shoot({ at, wide, high, lean, turn = 0 }: Shot): void {
    const { camera } = this;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const [across, down] = this.short ? [0.54, 0.7] : this.tall ? [0.94, 0.5] : [0.9, 0.52];
    const far = Math.max(wide / (2 * half * camera.aspect * across), high / (2 * half * down));
    camera.position.set(at.x + Math.sin(turn) * Math.cos(lean) * far, at.y + Math.sin(lean) * far, at.z + Math.cos(turn) * Math.cos(lean) * far);
    camera.lookAt(at);
  }

  protected spotOn(at: THREE.Vector3): { x: number; y: number } {
    const { x, y } = at.clone().project(this.camera);
    return { x: ((x + 1) / 2) * innerWidth, y: ((1 - y) / 2) * innerHeight };
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.tall = this.camera.aspect < 0.85;
    this.short = isShort(w, h);
    this.aim();
    frame(this.camera, w, h, 0, h * (this.short ? 0.07 : -0.045));
  }

  dispose(): void {
    this.person.dispose();
    this.cat.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
