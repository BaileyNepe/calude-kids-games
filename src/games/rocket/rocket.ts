import * as THREE from 'three';
import { makeMeadow } from '../../art/meadow';
import { makePad, makeRocket } from '../../art/rocket';
import { ball, box, paint, solid, tube } from '../../art/shape';
import { Cell } from '../../engine/cell';
import { damp, range } from '../../engine/math';
import { sound } from '../../engine/sound';
import { writing } from '../../engine/writing';
import { Workshop, type Kit } from '../workshop';
import { HALF_DAY, judgeLaunch, makeLaunch, ROCKET_LEVELS, turn, type Launch } from './launches';

export const LAUNCHES = 5;
const SIZE = 0.82;
const PIVOT = 1.15;
const ARC = 3.05;
const TANK = 3;

function makeTank(): { object: THREE.Group; fill: THREE.Mesh; marks: THREE.Group } {
  const object = new THREE.Group();
  const [metal, glass, juice] = [paint(0x8f88b8, { metalness: 0.2, roughness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false }), paint(0xff9a3a, { emissive: 0xff6a1a, emissiveIntensity: 0.35, roughness: 0.3 })];
  const fill = solid(tube(0.4, 1).translate(0, 0.5, 0), juice, 0, 0.35, 0);
  const shell = new THREE.Mesh(tube(0.47, TANK), glass);
  shell.position.y = 0.35 + TANK / 2;
  shell.renderOrder = 2;
  const marks = new THREE.Group();
  object.add(solid(tube(0.62, 0.35), metal, 0, 0.17, 0), solid(tube(0.58, 0.2), metal, 0, TANK + 0.45, 0), solid(ball(0.2), metal, 0, TANK + 0.6, 0), fill, shell, marks);
  const pipe = solid(tube(0.08, 1.9), metal, -1.1, 0.24, 0.1);
  pipe.rotation.z = Math.PI / 2;
  object.add(pipe);
  return { object, fill, marks };
}

function clockFace(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const pen = canvas.getContext('2d')!;
  pen.translate(512, 512);
  pen.fillStyle = '#ffffff';
  pen.fillRect(-512, -512, 1024, 1024);
  pen.strokeStyle = '#2b2350';
  pen.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    pen.save();
    pen.rotate((i / 60) * Math.PI * 2);
    pen.lineWidth = i % 5 ? 7 : 15;
    pen.beginPath();
    pen.moveTo(0, -470);
    pen.lineTo(0, i % 5 ? -448 : -428);
    pen.stroke();
    pen.restore();
  }
  pen.fillStyle = '#2b2350';
  pen.font = "138px 'Londrina Solid', sans-serif";
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  for (let h = 1; h <= 12; h++) pen.fillText(`${h}`, Math.sin((h / 6) * Math.PI) * 345, -Math.cos((h / 6) * Math.PI) * 345 + 8);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function makeClock(): { object: THREE.Group; hour: THREE.Group; minute: THREE.Group } {
  const object = new THREE.Group();
  const [violet, metal] = [paint(0x8a6fd8, { roughness: 0.4 }), paint(0x8f88b8, { metalness: 0.2, roughness: 0.5 })];
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.38, 64), new THREE.MeshBasicMaterial({ map: clockFace(), fog: false }));
  face.position.z = 0.1;
  const rim = solid(new THREE.TorusGeometry(1.42, 0.12, 16, 64), violet);
  const back = solid(new THREE.CylinderGeometry(1.42, 1.42, 0.16, 48).rotateX(Math.PI / 2), violet);
  const hand = (long: number, wide: number, color: number, z: number): THREE.Group => {
    const group = new THREE.Group();
    const bar = new THREE.Mesh(box(wide, long, 0.03).translate(0, long / 2 - 0.12, 0), new THREE.MeshBasicMaterial({ color, fog: false }));
    group.add(bar);
    group.position.z = z;
    return group;
  };
  const [hour, minute] = [hand(0.78, 0.15, 0xff5470, 0.15), hand(1.16, 0.085, 0x4a6fff, 0.19)];
  const dial = new THREE.Group();
  dial.position.y = 2.5;
  dial.add(back, face, rim, hour, minute, solid(ball(0.11), 0x2b2350, 0, 0, 0.2));
  object.add(dial, solid(tube(0.1, 1.2), metal, 0, 0.6, 0), solid(tube(0.6, 0.16), metal, 0, 0.08, 0));
  return { object, hour, minute };
}

function makeRamp(): { object: THREE.Group; arm: THREE.Group } {
  const object = new THREE.Group();
  const [metal, white, red] = [paint(0x8f88b8, { metalness: 0.2, roughness: 0.5 }), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.86, side: THREE.DoubleSide, fog: false }), paint(0xff5470)];
  const plate = new THREE.Mesh(new THREE.RingGeometry(ARC - 0.62, ARC, 72, 1, 0, Math.PI), white);
  object.add(plate);
  const ink = new THREE.MeshBasicMaterial({ color: 0x4a3f78, fog: false });
  for (let d = 0; d <= 180; d += 5) {
    const [long, a] = [d % 10 ? 0.12 : d % 30 ? 0.2 : 0.3, THREE.MathUtils.degToRad(d)];
    const mark = new THREE.Mesh(box(long, d % 30 ? 0.025 : 0.05, 0.01), ink);
    mark.position.set(Math.cos(a) * (ARC - long / 2), Math.sin(a) * (ARC - long / 2), 0.012);
    mark.rotation.z = a;
    object.add(mark);
    if (d % 30) continue;
    const label = writing(`${d}°`, 0.46, { color: '#2b2350', fill: '#ffffff', border: '#8a6fd8' });
    label.position.set(Math.cos(a) * (ARC + 0.42), Math.sin(a) * (ARC + 0.32) + (d % 180 ? 0 : 0.05), 0.05);
    object.add(label);
  }
  object.position.set(0, PIVOT, -0.75);
  const base = solid(new THREE.CylinderGeometry(0.3, 0.85, PIVOT + 0.1, 6), metal, 0, -PIVOT / 2, 0.45);
  const arm = new THREE.Group();
  arm.add(solid(box(0.16, 3, 0.1).translate(0, 1.4, 0), red, 0, 0, 0.12));
  object.add(base, arm, solid(ball(0.2), red, 0, 0, 0.75));
  return { object, arm };
}

export class Rocket extends Workshop<Launch> {
  readonly value = new Cell(0);
  private readonly ship = new THREE.Group();
  private readonly rocket = makeRocket();
  private readonly pad = makePad();
  private readonly tank = makeTank();
  private readonly clock = makeClock();
  private readonly ramp = makeRamp();
  private flight = -1;
  private cough = 0;
  private lean = Math.PI / 2;
  private hands = 0;
  private born = 0;

  constructor(kit: Kit) {
    super(kit, { rounds: LAUNCHES, levels: ROCKET_LEVELS, make: makeLaunch, reach: 8, pause: 2.7 });
    this.ship.add(this.rocket.object);
    this.rocket.object.scale.setScalar(SIZE);
    this.tank.object.position.set(2.75, 0, 0);
    this.clock.object.position.set(3.05, 0, 0);
    this.person.object.position.set(-3.1, 0, 1.3);
    this.person.object.rotation.y = 0.7;
    this.cat.object.position.set(-2.2, 0, 1.8);
    this.cat.object.rotation.y = 0.6;
    this.scene.add(makeMeadow(kit.theme, 5.6, 13), this.ship, this.pad, this.tank.object, this.clock.object, this.ramp.object);
    this.begin(0);
  }

  private get kind(): Launch['dial']['kind'] {
    return this.view.get().puzzle?.dial.kind ?? 'fuel';
  }

  protected show(launch: Launch | null): void {
    const { kind } = this;
    this.value.set(launch?.dial.start ?? 0);
    this.flight = -1;
    this.born = 0;
    this.hands = this.value.get();
    this.rocket.flame.visible = false;
    this.tank.object.visible = kind === 'fuel';
    this.clock.object.visible = kind === 'clock';
    this.ramp.object.visible = kind === 'tilt';
    this.pad.visible = kind !== 'tilt';
    this.lean = kind === 'tilt' ? 0 : Math.PI / 2;
    this.heart.set(0, 3, 0);
    this.person.object.position.x = kind === 'tilt' ? -4.35 : -3.1;
    this.cat.object.position.x = kind === 'tilt' ? -3.3 : -2.2;
    this.person.play('idle');
    this.cat.play('sit');
    if (kind === 'fuel') this.mark(launch?.dial.most ?? 10);
    this.aim();
  }

  private mark(most: number): void {
    const { marks } = this.tank;
    marks.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    marks.clear();
    const by = most > 20 ? 10 : 1;
    const ink = paint(0x4a3f78);
    for (let n = by; n <= most; n += by) {
      const big = most > 20 || n % 5 === 0;
      marks.add(solid(box(big ? 0.34 : 0.2, big ? 0.035 : 0.022, 0.02), ink, 0, 0.35 + (n / most) * TANK, 0.475));
    }
  }

  turn(by: number): void {
    const { puzzle } = this.view.get();
    if (!puzzle || !this.working) return;
    const next = turn(puzzle.dial, this.value.get(), by);
    if (next === this.value.get()) return;
    if (this.kind === 'clock') this.hands += by;
    this.value.set(next);
    this.quiet();
    sound.play('tap');
  }

  launch(): void {
    const { puzzle } = this.view.get();
    if (!puzzle || !this.working) return;
    const verdict = judgeLaunch(puzzle, this.value.get());
    if (verdict.correct) this.lift();
    else this.cough = 0.7;
    this.settle(verdict);
  }

  private lift(): void {
    this.flight = 0;
    this.rocket.flame.visible = true;
    sound.play('launch');
  }

  protected override celebrate(last: boolean): void {
    super.celebrate(last);
    if (this.flight < 0) this.lift();
  }

  private smoke(count: number, colors: number[], speed: number): void {
    const { x, y, z } = this.ship.position;
    for (let i = 0; i < count; i++) this.sparks.add({ at: new THREE.Vector3(x + range(Math.random, -0.2, 0.2), y + 0.15, z + 0.1), going: [range(Math.random, -speed, speed), range(Math.random, 0, speed * 0.35), range(Math.random, 0, speed)], color: colors[Math.floor(Math.random() * colors.length)]!, size: range(Math.random, 0.5, 1.1), life: 1.3, shape: 'puff', drag: 1.8, grow: 1.2 });
  }

  protected act(dt: number, time: number): void {
    const { puzzle } = this.view.get();
    const value = this.value.get();
    const most = puzzle?.dial.most ?? 10;
    const { fill } = this.tank;
    fill.scale.y = damp(fill.scale.y, Math.max(0.02, (value / most) * TANK), 9, dt);
    fill.visible = fill.scale.y > 0.03;

    this.clock.minute.rotation.z = damp(this.clock.minute.rotation.z, (-this.hands / 60) * Math.PI * 2, 10, dt);
    this.clock.hour.rotation.z = damp(this.clock.hour.rotation.z, (-this.hands / HALF_DAY) * Math.PI * 2, 10, dt);

    if (this.kind === 'tilt') this.lean = damp(this.lean, THREE.MathUtils.degToRad(value), 9, dt);
    const way = this.lean;
    this.ramp.arm.rotation.z = way - Math.PI / 2;
    this.born = Math.min(1, this.born + dt / 0.5);
    const pop = this.born;
    this.ship.scale.setScalar(Math.max(0.01, pop * (1 + 0.35 * Math.sin(pop * Math.PI))));
    this.ship.rotation.z = way - Math.PI / 2;
    const base = this.kind === 'tilt' ? PIVOT : 0.22;
    let out = 0;
    if (this.flight >= 0) {
      this.flight += dt;
      const t = Math.max(0, this.flight - 0.55);
      out = 7.5 * t * t;
      if (out < 30) this.smoke(this.flight < 1.5 ? 3 : 1, [0xffffff, 0xf1ecff, 0xffe3c2], 2.6);
      this.rocket.flame.scale.set(1, 0.85 + 0.25 * Math.sin(time * 47), 1);
    }
    this.cough = Math.max(0, this.cough - dt);
    if (this.cough > 0.35) this.smoke(1, [0xb9b4d0, 0xd9d5ea], 1.1);
    const shake = this.flight >= 0 && this.flight < 0.55 ? 0.035 : this.cough * 0.06;
    this.ship.position.set(Math.cos(way) * out + Math.sin(time * 71) * shake, base + Math.sin(way) * out, 0);
    this.ship.visible = out < 60;
  }

  protected aim(): void {
    const tilt = this.kind === 'tilt';
    const lone = this.tall && !tilt;
    this.shoot(tilt ? { at: new THREE.Vector3(0, this.short ? 2.6 : this.tall ? 3.3 : 2.25, 0), wide: 8.4, high: this.short ? 5.7 : 5.1, lean: 0.1 } : { at: new THREE.Vector3(lone ? 1.1 : 0.5, 2.05, 0), wide: lone ? 6.4 : 9.4, high: 4.6, lean: 0.12 });
  }
}
