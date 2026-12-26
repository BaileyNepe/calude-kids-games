import * as THREE from 'three';
import { Cat } from '../../art/cat';
import { LOOKS, type Look } from '../../art/looks';
import { makeMeadow } from '../../art/meadow';
import { breeze } from '../../art/nature';
import { Person } from '../../art/people';
import { assemble } from '../../art/places';
import { Cell } from '../../engine/cell';
import { frame, isShort } from '../../engine/frame';
import { daylight } from '../../engine/light';
import { damp, dampAngle, range } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { sound } from '../../engine/sound';
import { disposeScene, type Stage } from '../../engine/stage';
import type { Theme } from '../../island/themes';
import type { Cat as CatCard } from '../../save/cats';
import type { SaveBox } from '../../save/save';
import { Rounds } from '../rounds';
import { judgeOrder, makeOrder, MARKET_LEVELS, MOST_ON_TRAY, type Good, type Order, type Tray } from './orders';
import { Pieces } from './pieces';

export const CUSTOMERS = 6;
const TOP = 0.95;
const TRAY = { w: 4.4, d: 1.52, row: 0.44, at: 0.42, y: TOP + 0.05 };
const FIVES = { wide: 10, gap: 0.4, middle: 0.14 };
const CASH = { wide: 8, gap: 0.53, middle: 0 };
const FAR = 7;

interface Dropped {
  object: THREE.Group;
  x: number;
  z: number;
  y: number;
  speed: number;
}

function counter(): THREE.Group {
  const group = new THREE.Group();
  const [wood, pale, cloth, white] = [0xf2c194, 0xffe2c2, 0xff8fbf, 0xffffff].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
  };
  box(9, 0.1, 2.1, 0, TOP - 0.05, 0.4, wood!);
  box(8.6, TOP - 0.1, 1.7, 0, (TOP - 0.1) / 2, 0.35, pale!);
  for (let i = 0; i < 15; i++) box(0.6, 0.34, 0.03, (i - 7) * 0.6, TOP - 0.22, 1.47, i % 2 ? white! : cloth!);
  const { w, d } = TRAY;
  box(w, 0.04, d, 0, TOP + 0.02, TRAY.at, white!);
  for (const side of [-1, 1]) {
    box(w + 0.08, 0.1, 0.06, 0, TOP + 0.05, TRAY.at + (side * d) / 2, cloth!);
    box(0.06, 0.1, d + 0.08, (side * w) / 2, TOP + 0.05, TRAY.at, cloth!);
  }
  group.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return group;
}

export class Market extends Rounds<Order> {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
  readonly tray = new Cell<Tray>([]);
  private readonly light;
  private readonly sparks = new Particles(420);
  private readonly pieces = new Pieces();
  private readonly on: Dropped[] = [];
  private readonly guests: Look[];
  private readonly buddy: Cat;
  private guest: Person | null = null;
  private walked: { person: Person; to: number }[] = [];
  private party = 0;
  private tall = false;

  constructor(stage: Stage, save: SaveBox, look: Look, buddy: CatCard, theme: Theme) {
    super(save, CUSTOMERS, MARKET_LEVELS, makeOrder, 2);
    this.scene.fog = new THREE.Fog(theme.sky.low, 24, 90);
    this.light = daylight(this.scene, stage.renderer, 7, theme);
    this.guests = LOOKS.filter((l) => l.id !== look.id).sort(() => Math.random() - 0.5);
    this.scene.add(
      makeMeadow(theme, 5.4, 9),
      counter(),
      assemble([
        { name: 'FarmCrate_Apple', x: -3.05, y: TOP, z: 0.35, size: 0.95, turn: 0.12 },
        { name: 'FarmCrate_Carrot', x: 3.25, y: TOP, z: 0.55, size: 0.95, turn: -0.12 },
        { name: 'Barrel_Apples', x: -5.2, z: 0.2 },
        { name: 'Barrel', x: 5.2, z: 0.2 },
      ]),
      this.sparks.object,
    );
    this.buddy = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.buddy.object.position.set(2.62, TOP, -0.2);
    this.buddy.object.rotation.y = -0.35;
    this.buddy.play('sit');
    this.scene.add(this.buddy.object);
    this.begin(0);
  }

  protected show(): void {
    this.sweep();
    if (this.guest) this.walked.push({ person: this.guest, to: -FAR });
    this.guest = new Person(this.guests[this.view.get().round % this.guests.length]!);
    this.guest.object.position.set(FAR, 0, -1.35);
    this.guest.play('walk', 0);
    this.scene.add(this.guest.object);
    this.buddy.play('sit');
  }

  private spot(i: number): { x: number; z: number } {
    const { wide, gap, middle } = this.view.get().puzzle?.kind === 'coins' ? CASH : FIVES;
    const across = (i % wide) + 0.5 - wide / 2;
    return { x: across * gap + (Math.sign(across) * middle) / 2, z: TRAY.at + (Math.floor(i / wide) - 1) * TRAY.row };
  }

  add(kind: Good | number): void {
    const { phase, puzzle } = this.view.get();
    const tray = this.tray.get();
    if (phase !== 'work' || !puzzle || tray.length >= MOST_ON_TRAY) return;
    const object = this.pieces.one(kind);
    const { x, z } = this.spot(tray.length);
    if (typeof kind !== 'number') object.rotation.y = range(Math.random, -0.25, 0.25);
    object.position.set(x, TRAY.y + 1.1, z);
    this.scene.add(object);
    this.on.push({ object, x, z, y: 1.1, speed: 0 });
    this.tray.set([...tray, kind]);
    this.quiet();
    sound.play(typeof kind === 'number' ? 'coin' : 'pop');
  }

  undo(): void {
    if (this.view.get().phase !== 'work' || !this.on.length) return;
    this.on.pop()!.object.removeFromParent();
    this.tray.set(this.tray.get().slice(0, -1));
    this.quiet();
    sound.play('tap');
  }

  empty(): void {
    if (this.view.get().phase !== 'work') return;
    this.sweep();
    this.quiet();
    sound.play('tap');
  }

  check(): void {
    const { puzzle } = this.view.get();
    if (puzzle && this.tray.get().length) this.settle(judgeOrder(puzzle, this.tray.get()));
  }

  private quiet(): void {
    this.view.patch({ message: '', right: null });
  }

  private sweep(): void {
    for (const { object } of this.on) object.removeFromParent();
    this.on.length = 0;
    this.tray.set([]);
  }

  protected celebrate(last: boolean): void {
    this.guest?.play('cheer');
    this.buddy.play('call');
    this.sparks.burst(new THREE.Vector3(0, 1.9, -1), 28, [0xffd23e, 0xff8fc4, 0xffffff], 'heart', 0.3, 2.6, 1.3, -1.6);
    if (last) this.party = 4;
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.tick(dt);
    if (this.guest) {
      const { object } = this.guest;
      const before = object.position.x;
      object.position.x = Math.max(0, before - dt * 4.2);
      const there = object.position.x === 0;
      if (there && before > 0) this.guest.play('wave');
      object.rotation.y = dampAngle(object.rotation.y, there ? 0 : -Math.PI / 2, there ? 8 : 40, dt);
      this.guest.update(dt);
    }
    this.walked = this.walked.filter(({ person, to }) => {
      if (person.object.position.x === 0) person.play('walk');
      person.object.position.x -= dt * 4.2;
      person.object.position.z = damp(person.object.position.z, -1.9, 4, dt);
      person.object.rotation.y = dampAngle(person.object.rotation.y, -Math.PI / 2, 10, dt);
      person.update(dt);
      if (person.object.position.x > to) return true;
      person.object.removeFromParent();
      person.dispose();
      return false;
    });
    this.buddy.update(dt);
    for (const piece of this.on) {
      if (piece.y === 0 && piece.speed === 0) continue;
      piece.speed -= 16 * dt;
      piece.y += piece.speed * dt;
      if (piece.y <= 0) {
        piece.y = 0;
        piece.speed = piece.speed < -1.6 ? -piece.speed * 0.28 : 0;
      }
      piece.object.position.y = TRAY.y + piece.y;
    }
    if (this.party > 0) {
      this.party -= dt;
      for (let i = 0; i < 3; i++) this.sparks.add({ at: new THREE.Vector3(range(Math.random, -4, 4), range(Math.random, 3, 5), range(Math.random, -2, 1)), going: [range(Math.random, -0.6, 0.6), -0.8, 0], pull: -0.6, drag: 0.4, color: [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff][Math.floor(Math.random() * 5)]!, size: 0.18, life: 3, shape: 'paper' });
    }
    this.sparks.update(dt);
  }

  resize(w: number, h: number): void {
    const { camera } = this;
    camera.aspect = w / h;
    this.tall = camera.aspect < 0.85;
    const short = isShort(w, h);
    const wide = short ? 9.4 : this.tall ? 4.7 : 6.6;
    const far = Math.max(this.tall ? 8 : 7.4, wide / (2 * Math.tan(THREE.MathUtils.degToRad(18)) * camera.aspect));
    const lean = this.tall ? 0.52 : 0.38;
    const eye = short ? 1.05 : this.tall ? 1.8 : 1.7;
    camera.position.set(0, eye + Math.sin(lean) * far, Math.cos(lean) * far);
    camera.lookAt(0, eye, 0);
    frame(camera, w, h);
  }

  dispose(): void {
    this.guest?.dispose();
    this.walked.forEach(({ person }) => person.dispose());
    this.buddy.dispose();
    this.pieces.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
