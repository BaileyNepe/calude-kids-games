import * as THREE from 'three';
import { Cat } from '../../art/cat';
import { Fish, PAINTS } from '../../art/fish';
import { breeze, plant } from '../../art/nature';
import type { Look } from '../../art/looks';
import { Person } from '../../art/people';
import { Cell } from '../../engine/cell';
import { Input } from '../../engine/input';
import { frame } from '../../engine/frame';
import { daylight } from '../../engine/light';
import { clamp, damp, makeRng, range, type Rng } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { sound } from '../../engine/sound';
import { disposeScene, type Stage, type World } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import { topicsOn } from '../../maths/learner';
import type { Choice, Question } from '../../maths/types';
import type { Cat as CatCard } from '../../save/cats';
import { askAbout, nextTopic } from '../../save/ask';
import type { SaveBox } from '../../save/save';
import type { Theme } from '../../island/themes';
import { START, type Match, type Winner } from '../../live/match';
import type { Mark } from '../../live/protocol';
import { Partner } from '../partner';
import { FIRST_ROW, gateCoins, GATES, gatesFor, LANES, makeRun, nearest, raceWinner, ROW_GAP, steer, type Lane } from './rules';
import { Sea } from './sea';

const WIDE = 3.7;
const CRUISE = 14;
const LEAP = 7.4;
const FALL = 16;
const LEG = 98;
const STALLED = 0.9;
const APART = 2.6;
const COUNT = 3.6;
const LATE = 6;
const STALE = 0.35;
const PATIENCE = 45;
const TINTS = [0xff6fa8, 0xffc21f, 0x25c2b9] as const;

export type Phase = 'ready' | 'run' | 'ask' | 'leap' | 'card' | 'learn' | 'finale' | 'wait' | 'done';

export interface DashView {
  phase: Phase;
  passed: number;
  question: Question | null;
  open: Lane[];
  labels: string[];
  lane: Lane;
  misses: number;
  hinted: boolean;
  message: string;
  right: boolean | null;
  coins: number;
  clean: number;
}

interface Gate {
  object: THREE.Group;
  lane: Lane;
  choice: Choice | null;
  sign: THREE.Sprite;
  pop: number;
}

interface Hurdle {
  object: THREE.Object3D;
  lanes: readonly Lane[];
  low: number;
  z: number;
  met: boolean;
}

interface Star {
  object: THREE.Mesh;
  lane: Lane;
}

interface Rival {
  partner: Partner;
  dolphin: Fish;
  ride: THREE.Group;
  at: number;
  mark: Mark;
  rate: number;
  age: number;
}

const over = (phase: Phase): boolean => phase === 'finale' || phase === 'wait' || phase === 'done';

const laneX = (lane: number): number => (lane - 1) * WIDE;

export class Dash implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(56, 1, 0.1, 900);
  readonly input: Input;
  readonly view = new Cell<DashView>({ phase: 'run', passed: 0, question: null, open: [...LANES], labels: [], lane: 1, misses: 0, hinted: false, message: '', right: null, coins: 0, clean: 0 });
  onDone: ((coins: number, clean: number) => void) | null = null;
  private readonly light;
  private readonly sea: Sea;
  private readonly dolphin = new Fish('dolphin', PAINTS.dolphin[1]!, 3.5);
  private readonly friends = [new Fish('dolphin', PAINTS.dolphin[0]!, 3, 0.4), new Fish('dolphin', PAINTS.dolphin[0]!, 2.7, 0.9)];
  private readonly rider: Person;
  private readonly cat: Cat;
  private readonly ride = new THREE.Group();
  private readonly sparks = new Particles(700);
  private gates: Gate[] = [];
  private hurdles: Hurdle[] = [];
  private stars: Star[] = [];
  private readonly starShape: THREE.ExtrudeGeometry;
  private readonly gold = new THREE.MeshStandardMaterial({ color: 0xffdf3d, emissive: 0xffc800, emissiveIntensity: 0.7, roughness: 0.4 });
  private z = 0;
  private gateZ = 0;
  private x = 0;
  private y = 0;
  private rise = 0;
  private speed = 0;
  private rush = 0;
  private tilt = 0;
  private wobble = 0;
  private lean = 0;
  private pushed = false;
  private wait: { left: number; then: () => void } | null = null;
  private asked = 0;
  private clock = 0;
  private lastSkill: string | undefined;
  private wake = 0;
  private show = 0;
  private legZ = 0;
  private along = 0;
  private mended = 0;
  private caught = 0;
  private count = COUNT;
  private late = LATE;
  private readonly course: Rng;
  private readonly rival: Rival | null;

  constructor(
    stage: Stage,
    private readonly save: SaveBox,
    look: Look,
    buddy: CatCard,
    theme: Theme,
    readonly match: Match | null = null,
  ) {
    this.course = match ? makeRng(match.seed) : Math.random;
    this.input = new Input(stage.renderer.domElement);
    this.scene.fog = new THREE.Fog(theme.sky.glow, 90, 215);
    this.light = daylight(this.scene, stage.renderer, 16, theme);
    this.sea = new Sea(theme);

    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const turn = (i / 10) * Math.PI * 2;
      const r = i % 2 ? 0.25 : 0.5;
      shape[i ? 'lineTo' : 'moveTo'](Math.sin(turn) * r, Math.cos(turn) * r);
    }
    this.starShape = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 }).translate(0, 0, -0.05);
    this.starShape.userData.shared = true;
    this.gold.userData.shared = true;

    this.rider = new Person(look);
    this.rider.play('drive', 0);
    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.cat.play('sit');
    this.mount(this.ride, this.dolphin, this.rider, this.cat);
    this.scene.add(this.sea.object, this.ride, this.sparks.object);
    this.rival = match && this.addRival(match);
    for (const friend of this.friends) {
      friend.object.visible = false;
      this.scene.add(friend.object);
    }
    this.input.onAction = () => this.leap();
    this.input.onTap = (x, y) => this.tap(x, y);
    this.newLeg();
    if (match) this.view.patch({ phase: 'ready', message: `Waiting for ${match.friend.name}` });
  }

  private mount(ride: THREE.Group, dolphin: Fish, rider: Person, cat: Cat): void {
    for (const { object } of [dolphin, rider, cat]) object.rotation.y = Math.PI;
    rider.object.position.set(0, 0.06, 0.1);
    cat.object.position.set(0, 0.36, -1.5);
    cat.object.scale.setScalar(0.85);
    ride.add(dolphin.object, rider.object, cat.object);
  }

  private addRival({ friend }: Match): Rival {
    const partner = new Partner(friend, 0.34);
    const rival: Rival = { partner, dolphin: new Fish('dolphin', PAINTS.dolphin[0]!, 3.5, 0.6), ride: new THREE.Group(), at: 0, mark: START, rate: 0, age: 0 };
    partner.person.play('drive', 0);
    partner.cat.play('sit');
    this.mount(rival.ride, rival.dolphin, partner.person, partner.cat);
    rival.ride.position.x = APART;
    rival.ride.visible = false;
    this.scene.add(rival.ride);
    return rival;
  }

  private newLeg(): void {
    const leg = this.view.get().passed;
    this.clear();
    const rows = makeRun(leg, this.course);
    this.legZ = this.z;
    rows.forEach((row, i) => {
      const z = this.z - FIRST_ROW - i * ROW_GAP - (leg === 0 ? 10 : 0);
      if (row.kind === 'bar') this.addBar(z);
      else for (const lane of row.lanes) this.addRock(lane, z);
      if (row.stars === null) return;
      for (let k = -1; k <= 1; k++) this.addStar(row.stars, z + k * 2.6, row.kind === 'bar' ? 2.2 - Math.abs(k) * 0.55 : 0.95);
    });
    this.gateZ = this.z - FIRST_ROW - rows.length * ROW_GAP - (leg === 0 ? 10 : 0) - 30;
    this.asked = this.gateZ + 34;
    this.view.patch({ phase: 'run', question: null, message: '', right: null, misses: 0, hinted: false, open: [...LANES], labels: [] });
  }

  private addRock(lane: Lane, z: number): void {
    const object = new THREE.Group();
    object.add(
      plant(Math.random() < 0.5 ? 'Rock_Medium_1' : 'Rock_Medium_3', [{ x: 0, y: -0.35, z: 0, turn: Math.random() * 6, size: 0.8 }]),
      plant('Flower_3_Group', [{ x: 0.3, y: 0.72, z: 0.1, turn: 1, size: 0.26 }], false),
    );
    object.position.set(laneX(lane), 0, z);
    this.scene.add(object);
    this.hurdles.push({ object, lanes: [lane], low: 1.7, z, met: false });
  }

  private addBar(z: number): void {
    const object = new THREE.Group();
    const wide = WIDE * 3 + 0.6;
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xff6fa8, roughness: 0.4 });
    const bits = 14;
    for (let i = 0; i < bits; i++) {
      const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, wide / bits, 16).rotateZ(Math.PI / 2), i % 2 ? white : pink);
      bit.position.set((i + 0.5) * (wide / bits) - wide / 2, 0.42, 0);
      bit.castShadow = true;
      object.add(bit);
    }
    for (const side of [-1, 1]) {
      const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffd23e, roughness: 0.4 }));
      buoy.position.set((side * wide) / 2, 0.25, 0);
      buoy.castShadow = true;
      object.add(buoy);
    }
    object.position.z = z;
    this.scene.add(object);
    this.hurdles.push({ object, lanes: LANES, low: 0.55, z, met: false });
  }

  private addStar(lane: Lane, z: number, y: number): void {
    const object = new THREE.Mesh(this.starShape, this.gold);
    object.position.set(laneX(lane), y, z);
    object.castShadow = true;
    this.scene.add(object);
    this.stars.push({ object, lane });
  }

  private addGate(lane: Lane, choice: Choice | null, delay: number): void {
    const object = new THREE.Group();
    const tint = TINTS[lane];
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.17, 16, 56), new THREE.MeshStandardMaterial({ color: tint, roughness: 0.35 }));
    ring.position.y = 1.35;
    ring.castShadow = true;
    object.add(ring);
    const pearl = new THREE.SphereGeometry(0.24, 18, 12);
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    for (let i = 0; i < 12; i++) {
      const turn = (i / 12) * Math.PI * 2;
      const bead = new THREE.Mesh(pearl, white);
      bead.position.set(Math.sin(turn) * 1.45, 1.35 + Math.cos(turn) * 1.45, 0);
      object.add(bead);
    }
    const sign = writing(choice ? choice.label.replace(/-/g, '−') : '?', 1.2, { color: '#2b2350', fill: '#ffffff', border: `#${tint.toString(16).padStart(6, '0')}`, font: 'plain' });
    if (sign.scale.x > WIDE - 0.3) sign.scale.multiplyScalar((WIDE - 0.3) / sign.scale.x);
    sign.position.set(0, 1.5, 0.2);
    sign.renderOrder = 6;
    object.add(sign);
    object.position.set(laneX(lane), 0, this.gateZ);
    object.scale.setScalar(0.001);
    this.scene.add(object);
    this.gates.push({ object, lane, choice, sign, pop: -delay });
  }

  private clear(): void {
    this.clearGates();
    for (const { object } of [...this.hurdles, ...this.stars]) object.removeFromParent();
    this.hurdles = [];
    this.stars = [];
  }

  private clearGates(): void {
    for (const gate of this.gates) {
      erase(gate.sign);
      gate.object.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
      gate.object.removeFromParent();
    }
    this.gates = [];
  }

  private ask(): void {
    const save = this.save.get();
    const skill = nextTopic(save, topicsOn(save.learner), this.lastSkill);
    this.lastSkill = skill;
    const question = askAbout(save, skill);
    const gates = gatesFor(question, Math.random);
    this.clock = 0;
    if (!gates) {
      this.addGate(1, null, 0);
      this.view.patch({ phase: 'card', question, open: [1], labels: [], lane: 1 });
      return;
    }
    gates.forEach((choice, i) => this.addGate(i as Lane, choice, i * 0.1));
    this.view.patch({ phase: 'ask', question, open: [...LANES], labels: gates.map((g) => g.label) });
  }

  private get hold(): number {
    return Math.max(9.5, (WIDE + 1.9) / (Math.tan(THREE.MathUtils.degToRad(28)) * this.camera.aspect) - 5.5);
  }

  steer(way: -1 | 1): void {
    const { phase, lane, open } = this.view.get();
    if (phase !== 'run' && phase !== 'ask') return;
    const to = steer(lane, way, open);
    if (to !== lane) sound.play('step');
    this.view.patch({ lane: to });
  }

  choose(lane: Lane): void {
    const { phase, open } = this.view.get();
    if (phase !== 'ask' || !open.includes(lane)) return;
    this.view.patch({ lane });
    this.leap();
  }

  leap(): void {
    const { phase } = this.view.get();
    if (phase === 'ask') {
      this.view.patch({ phase: 'leap' });
      sound.play('splash');
    } else if (phase === 'run' && this.y < 0.05 && this.rise <= 0) {
      this.rise = LEAP;
      sound.play('splash');
      this.splash(14);
    } else if (phase === 'learn') this.carryOn();
  }

  hint(): void {
    this.view.patch({ hinted: true });
  }

  private tap(x: number, y: number): void {
    const { phase } = this.view.get();
    if (phase === 'ask') {
      const spot = new THREE.Vector3();
      const hit = this.gates
        .filter((g) => g.choice && g.pop > 0.5)
        .map((g) => {
          spot.set(laneX(g.lane), 2, this.gateZ).project(this.camera);
          const edge = new THREE.Vector3(laneX(g.lane) + WIDE / 2, 2, this.gateZ).project(this.camera);
          const near = Math.abs(((spot.x + 1) / 2) * innerWidth - x) / (((edge.x - spot.x) / 2) * innerWidth);
          return { lane: g.lane, near, low: Math.abs(((1 - spot.y) / 2) * innerHeight - y) };
        })
        .find((g) => g.near < 1 && g.low < innerHeight * 0.28);
      if (hit) this.choose(hit.lane);
      return;
    }
    if (x < innerWidth * 0.36) this.steer(-1);
    else if (x > innerWidth * 0.64) this.steer(1);
    else this.leap();
  }

  private through(): void {
    const { lane, question, misses, hinted, coins, clean, open } = this.view.get();
    const gate = this.gates.find((g) => g.lane === lane)!;
    const correct = gate.choice === null || gate.choice.correct;
    if (gate.choice && misses === 0) this.save.answer(question!.skill, correct, hinted);
    if (gate.choice && misses === 1 && correct) this.save.mend();
    const at = new THREE.Vector3(this.x, 1.5, this.gateZ);
    gate.sign.visible = false;
    if (correct) {
      const earned = gateCoins({ misses, hinted, seconds: this.clock });
      const first = gate.choice !== null && misses === 0 && !hinted;
      if (gate.choice && !first) this.mended++;
      this.rush = 1.3;
      sound.play('right');
      this.sparks.burst(at, 60, [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff], 'star', 0.42, 7, 1.3, -4);
      this.view.patch({ phase: 'run', right: true, message: `${earned} coins!`, coins: coins + earned, clean: clean + (first ? 1 : 0) });
      this.next();
      return;
    }
    sound.play('wrong');
    this.wobble = 1;
    this.speed *= 0.3;
    this.sparks.burst(at, 34, [0xffffff, 0xc8f6ff], 'dot', 0.3, 5, 0.9, -8);
    const left = open.filter((l) => l !== lane);
    const kept = this.gates.filter((g) => g.lane !== lane && g.choice).map((g) => ({ lane: g.lane, choice: g.choice! }));
    this.clearGates();
    if (misses >= 1) {
      this.view.patch({ phase: 'learn', misses: 2, right: false, message: gate.choice!.why, open: [...LANES] });
      return;
    }
    this.gateZ = this.z - 36;
    kept.forEach(({ lane: l, choice }, i) => this.addGate(l, choice, i * 0.1));
    this.view.patch({ phase: 'ask', misses: misses + 1, right: false, message: gate.choice!.why, open: left, lane: nearest(lane, left) });
  }

  private next(): void {
    this.wait = {
      left: 0.75,
      then: () => {
        this.view.patch({ passed: this.view.get().passed + 1 });
        if (this.view.get().passed < GATES) this.newLeg();
        else this.finale();
      },
    };
  }

  answered(clean: boolean): void {
    const { coins } = this.view.get();
    const earned = gateCoins({ misses: clean ? 0 : 1, hinted: false, seconds: this.clock });
    if (!clean) this.mended++;
    this.view.patch({ phase: 'leap', question: null, coins: coins + earned, clean: this.view.get().clean + (clean ? 1 : 0), misses: 2 });
  }

  carryOn(): void {
    if (this.view.get().phase === 'wait') return this.end();
    if (this.view.get().phase !== 'learn') return;
    this.view.patch({ phase: 'run', question: null, message: '', right: null });
    this.next();
  }

  private finale(): void {
    this.clear();
    this.view.patch({ phase: 'finale', question: null, message: '', lane: 1 });
    this.show = 0;
    for (const friend of this.friends) friend.object.visible = true;
    sound.play('win');
    this.wait = { left: 4, then: () => (this.match?.waiting ? this.waitForFriend() : this.end()) };
  }

  private waitForFriend(): void {
    this.view.patch({ phase: 'wait' });
    this.wait = { left: PATIENCE, then: () => this.end() };
  }

  private end(): void {
    this.wait = null;
    this.view.patch({ phase: 'done' });
    this.onDone?.(this.view.get().coins, this.view.get().clean);
  }

  get won(): Winner {
    const { friend, first } = this.match?.view.get() ?? {};
    if (!friend?.over || !first) return null;
    const { clean } = this.view.get();
    return raceWinner({ clean, mended: this.mended, stars: this.caught, first: first === 'me' }, { ...friend, first: first === 'friend' });
  }

  private countIn(dt: number): void {
    const { friend, gone } = this.match!.view.get();
    if (!friend && !gone && (this.late -= dt) > 0) return;
    const before = Math.ceil(this.count);
    this.count -= dt;
    const left = Math.ceil(this.count);
    if (this.count <= 0) {
      sound.play('splash');
      this.view.patch({ phase: 'run', message: '' });
    } else if (left !== before || this.view.get().message.length > 1) {
      if (left <= 3) sound.play('step');
      this.view.patch({ message: left > 3 ? 'Ready?' : String(left) });
    }
  }

  private race(dt: number, time: number): void {
    const { match, rival } = this;
    if (!match || !rival) return;
    const { phase, passed, clean, right } = this.view.get();
    const leg = right && phase === 'run' ? 1 : clamp((this.legZ - this.z) / (this.legZ - this.gateZ), 0, STALLED);
    this.along = over(phase) ? GATES : Math.max(this.along, Math.min(passed + leg, GATES));
    match.tell({ at: this.along, x: this.x, y: this.y, n: passed, clean, mended: this.mended, stars: this.caught, over: over(phase) });
    const { friend, gone } = match.view.get();
    rival.age += dt;
    if (friend && friend !== rival.mark) {
      rival.rate = clamp((friend.at - rival.mark.at) / Math.max(rival.age, 0.05), 0, 0.3);
      rival.mark = friend;
      rival.age = 0;
    }
    const { mark } = rival;
    const rate = rival.age < STALE && !mark.over ? rival.rate : 0;
    rival.at = damp(rival.at + rate * dt, mark.at + rate * rival.age, 4, dt);
    const ahead = (rival.at - this.along) * LEG;
    const apart = APART + Math.max(0, -ahead) * 0.5;
    const beside = ahead > -10 && ahead < 4 && Math.abs(mark.x - this.x) < apart;
    const x = beside ? this.x + (this.x > 0.5 ? -apart : apart) : mark.x;
    const { position, rotation } = rival.ride;
    const drift = x - position.x;
    position.set(damp(position.x, x, 6, dt), damp(position.y, mark.y + Math.sin(time * 1.9 + 1) * 0.07 - 0.16, 12, dt), this.z - ahead);
    rotation.set(0, clamp(-drift * 0.2, -0.3, 0.3), clamp(-drift * 0.2, -0.3, 0.3));
    rival.ride.visible = friend !== null && ahead > -4.5 && (!gone || mark.over);
    rival.dolphin.update(dt, 1.4);
    rival.partner.person.play(mark.over ? 'cheer' : 'drive', 0.2);
    rival.partner.update(dt);
  }

  private splash(count: number): void {
    this.sparks.burst(new THREE.Vector3(this.x, 0.1, this.z + 0.6), count, [0xffffff, 0xd8fbff], 'dot', 0.26, 3.6, 0.8, -8);
  }

  private pace(): number {
    const { phase } = this.view.get();
    const far = this.z - this.gateZ;
    if (phase === 'ask' || phase === 'card') return clamp((far - this.hold) * 1.5, 0, CRUISE);
    if (phase === 'leap') return 21;
    if (phase === 'ready') return 0;
    if (phase === 'learn') return 2.5;
    if (over(phase)) return 11;
    return CRUISE + (this.rush > 0 ? 9 : 0) + this.view.get().passed * 0.35;
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.clock += dt;
    const now = this.view.get();
    const axis = this.input.axis();
    if (Math.abs(axis.x) > 0.5 && !this.pushed) this.steer(axis.x > 0 ? 1 : -1);
    if (axis.y > 0.5 && !this.pushed) this.leap();
    this.pushed = Math.abs(axis.x) > 0.35 || axis.y > 0.35;

    this.rush -= dt;
    this.wobble = Math.max(0, this.wobble - dt * 1.4);
    this.speed = damp(this.speed, this.pace(), now.phase === 'leap' ? 6 : 3.2, dt);
    const from = this.z;
    this.z -= this.speed * dt;
    const goal = laneX(now.lane);
    const side = goal - this.x;
    this.x = damp(this.x, goal, 7.5, dt);
    this.lean = damp(this.lean, clamp(side * 0.35, -0.5, 0.5), 8, dt);

    if (now.phase === 'leap') {
      const off = (this.z - this.gateZ) / 5.4;
      this.y = Math.max(0, 1.05 * (1 - off * off));
      this.rise = -off * 3;
      if (this.z <= this.gateZ) this.through();
    } else if (this.y > 0 || this.rise > 0) {
      this.rise -= FALL * dt;
      this.y += this.rise * dt;
      if (this.y <= 0) {
        this.y = this.rise = 0;
        this.splash(24);
        sound.play('splash');
      }
    }
    if (now.phase === 'run' && !this.wait && this.gates.length === 0 && this.z < this.asked) this.ask();
    if (now.phase === 'ready') this.countIn(dt);
    if (now.phase === 'wait' && !this.match?.waiting) this.end();
    this.meet(from);
    this.race(dt, time);

    if (this.wait) {
      this.wait.left -= dt;
      if (this.wait.left <= 0) {
        const { then } = this.wait;
        this.wait = null;
        then();
      }
    }

    const swell = Math.sin(time * 2.1) * 0.06 + Math.sin(time * 1.3) * 0.04;
    this.ride.position.set(this.x + Math.sin(time * 26) * this.wobble * 0.12, this.y + swell - 0.16, this.z);
    this.ride.rotation.set(clamp(this.rise * 0.055, -0.5, 0.45) + swell * 0.5, -this.lean * 0.6, -this.lean * 0.55 + Math.sin(time * 22) * this.wobble * 0.1, 'YXZ');
    this.dolphin.update(dt, 0.5 + this.speed * 0.09);
    this.rider.play(over(now.phase) || (now.right === true && this.rush > 0) ? 'cheer' : 'drive', 0.2);
    this.rider.update(dt);
    this.cat.update(dt);

    this.wake -= dt * this.speed;
    if (this.wake < 0 && this.y < 0.1) {
      this.wake = 0.5;
      for (const s of [-1, 1]) this.sparks.add({ at: new THREE.Vector3(this.x + s * 0.4, 0.06, this.z + 0.5), going: [s * range(Math.random, 0.7, 1.5), range(Math.random, 0.5, 1.3), 1.5], color: 0xffffff, size: 0.26, life: 0.75, shape: 'dot', pull: -3, grow: 0.6 });
    }
    for (const gate of this.gates) {
      gate.pop = Math.min(1, gate.pop + dt * 2.4);
      const p = Math.max(0.001, gate.pop);
      const chosen = gate.lane === now.lane && (now.phase === 'ask' || now.phase === 'leap');
      const size = p * (1 + Math.sin(p * Math.PI) * 0.2) * (chosen ? 1.08 : 0.95);
      gate.object.scale.setScalar(damp(gate.object.scale.x, size, 14, dt));
      gate.object.position.y = Math.sin(time * 1.8 + gate.lane) * 0.05 + (chosen ? Math.sin(time * 5) * 0.05 : 0);
    }
    for (const { object } of this.stars) object.rotation.y = time * 2.6 + object.position.z;
    if (over(now.phase)) this.party(dt, time);
    this.sparks.update(dt);
    this.sea.follow(this.z);
    this.look(dt);
    this.light.sun.position.set(this.x + 8, 15, this.z + 6);
    this.light.sun.target.position.set(0, 0, this.z - 5);
  }

  private meet(from: number): void {
    const reach = 0.75;
    this.stars = this.stars.filter(({ object, lane }) => {
      const passed = object.position.z <= from + reach && object.position.z >= this.z - reach;
      if (!passed || Math.abs(laneX(lane) - this.x) > 1.4 || Math.abs(object.position.y - this.y - 0.9) > 1.3) return true;
      this.sparks.burst(object.position, 8, [0xffd23e, 0xfff3a8], 'star', 0.32, 2.6, 0.6, 0);
      object.removeFromParent();
      sound.play('coin');
      this.caught++;
      this.view.patch({ coins: this.view.get().coins + 1 });
      return false;
    });
    for (const h of this.hurdles) {
      h.object.visible = h.z < this.z + 1.4;
      if (h.met || h.z > from + reach || h.z < this.z - reach) continue;
      if (this.y > h.low || !h.lanes.some((l) => Math.abs(laneX(l) - this.x) < 1.55)) continue;
      h.met = true;
      this.speed *= 0.25;
      this.wobble = 1;
      this.splash(30);
      sound.play('claw');
    }
  }

  private party(dt: number, time: number): void {
    this.show += dt;
    this.friends.forEach((friend, i) => {
      const t = ((this.show + i * 0.35) % 1.5) / 1.5;
      const side = i ? 1 : -1;
      friend.object.position.set(side * 3.6, 2.6 * (1 - (2 * t - 1) ** 2) - 0.8, this.z - 1.5 - 3 * (t - 0.5));
      friend.object.rotation.set((2 * t - 1) * 0.9, Math.PI, 0, 'YXZ');
      friend.update(dt, 1.4);
    });
    if (Math.sin(time * 40) < 0.2) return;
    const at = new THREE.Vector3(range(Math.random, -7, 7), range(Math.random, 5, 8), this.z - range(Math.random, 2, 10));
    this.sparks.add({ at, going: [range(Math.random, -0.8, 0.8), -1, -this.speed * 0.8], color: [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0][Math.floor(Math.random() * 4)]!, size: 0.22, life: 2.2, shape: 'paper', pull: -1.4 });
  }

  private look(dt: number): void {
    const tall = this.camera.aspect < 0.8;
    const back = tall ? 8.6 : 6.3;
    const up = tall ? 4.4 : 3.6;
    const x = damp(this.camera.position.x, this.x * 0.62, 6, dt);
    this.camera.position.set(x, up + this.y * 0.35, this.z + back);
    const { phase, misses, hinted } = this.view.get();
    this.tilt = damp(this.tilt, phase === 'ask' && !tall && (misses > 0 || hinted) ? 0.95 : 0, 3, dt);
    this.camera.lookAt(x * 0.92, (tall ? 2 : 1.95) + this.tilt, this.z - 9);
    const fov = 56 + clamp(this.speed - CRUISE, 0, 10) * 0.9;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, fov, 4, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    frame(this.camera, w, h);
  }

  dispose(): void {
    this.input.dispose();
    this.clearGates();
    this.rider.dispose();
    this.cat.dispose();
    this.dolphin.dispose();
    for (const friend of this.friends) friend.dispose();
    this.rival?.partner.dispose();
    this.rival?.dolphin.dispose();
    this.starShape.dispose();
    this.gold.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
