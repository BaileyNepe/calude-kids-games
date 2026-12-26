import * as THREE from 'three';
import { Cat } from '../../art/cat';
import { breeze } from '../../art/nature';
import { makeChest } from '../../art/places';
import { makeSubmarine } from '../../art/submarine';
import { Cell } from '../../engine/cell';
import { Input } from '../../engine/input';
import { frame, isShort } from '../../engine/frame';
import { daylight } from '../../engine/light';
import { clamp, damp, makeRng, range } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { sound } from '../../engine/sound';
import { disposeScene, type Stage, type World } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import { topicsOn } from '../../maths/learner';
import type { Question } from '../../maths/types';
import type { Cat as CatCard } from '../../save/cats';
import { themeFor } from '../../island/themes';
import { askAbout, nextTopic } from '../../save/ask';
import type { SaveBox } from '../../save/save';
import { gameLevel, openIn } from '../levels';
import { DEPTH_LEVELS, glowMission, judge, makeMission, markFor, type DepthSkill, type Mission } from './missions';
import { DEEP, Reef, rockAt } from './reef';

export const FINDS = 6;
const LOCKED = [1, 3, 5];
const ORBIT = 7.7;
const ROPE_SIDE = 4.7;

export type Phase = 'arrive' | 'seek' | 'search' | 'locked' | 'open' | 'done';

export interface DiveView {
  phase: Phase;
  found: number;
  glow: boolean;
  order: string;
  hint: string;
  steps: string[];
  misses: number;
  hinted: boolean;
  message: string;
  right: boolean | null;
  question: Question | null;
  coins: number;
  clean: number;
  rounds: number;
}

interface Pearl {
  mesh: THREE.Mesh;
  turn: number;
  y: number;
}

export class Dive implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 1, 0.1, 300);
  readonly input: Input;
  readonly view = new Cell<DiveView>({ phase: 'arrive', found: 0, glow: false, order: '', hint: '', steps: [], misses: 0, hinted: false, message: '', right: null, question: null, coins: 0, clean: 0, rounds: 0 });
  onDone: ((coins: number, clean: number, rounds: number) => void) | null = null;
  private readonly light;
  private readonly reef = new Reef();
  private readonly submarine = makeSubmarine(1.12);
  private readonly cat: Cat;
  private readonly bubble: THREE.Mesh;
  private readonly sparks = new Particles(420);
  private readonly pearls: Pearl[] = [];
  private readonly rope = new THREE.Group();
  private readonly tags: { sprite: THREE.Sprite; y: number }[] = [];
  private readonly pointer: THREE.Mesh;
  private readonly answer: THREE.Mesh;
  private readonly lamp: THREE.Mesh;
  private chest: { object: THREE.Object3D; lid: THREE.Object3D; out: number; turn: number; y: number; open: number; shut: number } | null = null;
  private mission!: Mission;
  private turn = 0;
  private spin = 0;
  private y = 3.2;
  private rise = 0;
  private held = 0;
  private glide: { from: number; to: number; t: number } | null = null;
  private wait: { left: number; then: () => void } | null = null;
  private bank = 0;
  private side = 1;
  private bubbleIn = 0;
  private lastSkill: string | undefined;
  private readonly look = new THREE.Vector3(0, 1.5, 0);
  private snapTo: number | null = null;
  private glow = false;

  constructor(
    stage: Stage,
    private readonly save: SaveBox,
    buddy: CatCard,
  ) {
    this.input = new Input(stage.renderer.domElement);
    this.light = daylight(this.scene, stage.renderer, 13, themeFor(1));
    this.scene.children.filter((c) => c instanceof THREE.Mesh).forEach((sky) => (sky.visible = false));
    this.light.sun.position.set(6, 20, 16);
    this.scene.environmentIntensity = 1.05;
    this.scene.fog = new THREE.FogExp2(0x4fc8e8, 0.021);
    this.scene.background = new THREE.Color();

    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.cat.object.scale.setScalar(1.35);
    this.cat.play('sit');
    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.72, 32, 20),
      new THREE.MeshStandardMaterial({ color: 0xdffbff, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, envMapIntensity: 2.2, depthWrite: false }),
    );
    this.bubble.renderOrder = 4;

    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, DEEP, 8), new THREE.MeshStandardMaterial({ color: 0xfff6dd, roughness: 0.7, emissive: 0x6b5f40 }));
    line.position.y = -DEEP / 2;
    const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff6f7d, roughness: 0.4 }));
    buoy.position.y = 0.55;
    this.pointer = new THREE.Mesh(new THREE.BoxGeometry(1, 0.045, 0.045), new THREE.MeshBasicMaterial({ color: 0xfff27a, fog: false, transparent: true, opacity: 0.9 }));
    this.answer = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 12, 32), new THREE.MeshBasicMaterial({ color: 0x7dffb0, fog: false }));
    this.answer.visible = false;
    this.rope.add(line, buoy, this.answer);

    const beam = new THREE.ConeGeometry(0.9, 3.4, 28, 1, true).translate(0, -1.7, 0).rotateZ(Math.PI / 2);
    this.lamp = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ color: 0xfff3a8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));

    const rng = makeRng(Date.now() % 10000);
    const shell = new THREE.SphereGeometry(0.17, 18, 14);
    shell.userData.shared = true;
    const sheen = new THREE.MeshStandardMaterial({ color: 0xfff4fb, roughness: 0.12, metalness: 0.15, emissive: 0xffb8dc, emissiveIntensity: 0.35 });
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(shell, sheen);
      this.pearls.push({ mesh, turn: (i / 18) * Math.PI * 2 + 0.6 + range(rng, -0.1, 0.1), y: -range(rng, 1, DEEP - 1) });
      this.scene.add(mesh);
    }
    this.scene.add(this.reef.object, this.submarine, this.cat.object, this.bubble, this.rope, this.pointer, this.lamp, this.sparks.object);
    this.input.onAction = () => this.search();
    this.nextMission(true);
  }

  private toY(depth: number): number {
    return (depth / this.mission.floor) * -DEEP;
  }

  private get depth(): number {
    return (this.y / -DEEP) * this.mission.floor;
  }

  private nextMission(first = false): void {
    const { learner } = this.save.get();
    const open = openIn(learner, DEPTH_LEVELS);
    this.glow = open.length === 0;
    if (this.glow) this.mission = glowMission(Math.random);
    else {
      const skill = nextTopic(this.save.get(), open, this.lastSkill) as DepthSkill;
      this.lastSkill = skill;
      this.mission = makeMission(skill, gameLevel(learner, DEPTH_LEVELS, skill, Math.random), Math.random);
    }
    this.drawRope();
    this.showAnswer(this.glow);
    if (this.chest) this.chest.shut = 1;
    this.glide = { from: this.y, to: this.toY(this.mission.start), t: 0 };
    this.input.enabled = false;
    const { order, hint, steps } = this.mission;
    this.view.patch({ phase: 'arrive', glow: this.glow, order, hint, steps, misses: 0, hinted: false, message: '', right: null, question: null });
    if (first) sound.play('splash');
  }

  private drawRope(): void {
    for (const tag of this.tags) erase(tag.sprite);
    this.tags.length = 0;
    for (const old of this.rope.children.filter((c) => c.userData.tick)) {
      old.removeFromParent();
      (old as THREE.InstancedMesh).dispose();
      (old as THREE.InstancedMesh).geometry.dispose();
    }
    const { labels, tick, floor } = this.mission;
    for (const label of labels) {
      const sprite = writing(markFor(this.mission, label), 0.78, { fill: '#2b2350', border: '#ffffff', font: 'plain' });
      const y = this.toY(label);
      sprite.position.set(0, y, 0);
      sprite.center.set(1, 0.5);
      sprite.renderOrder = 6;
      sprite.material.depthTest = false;
      this.rope.add(sprite);
      this.tags.push({ sprite, y });
    }
    const marks: { y: number; wide: number }[] = labels.map((l) => ({ y: this.toY(l), wide: 0.62 }));
    if (tick) {
      const count = Math.round(-floor / tick);
      const middle = count % 5 === 0 || count > 24 ? 5 : 0;
      for (let i = 1; i < count; i++) if (!labels.some((l) => Math.abs(l + i * tick) < 1e-6)) marks.push({ y: this.toY(-i * tick), wide: middle && i % middle === 0 ? 0.42 : 0.24 });
    }
    const shape = new THREE.BoxGeometry(1, 0.05, 0.05).translate(0.5, 0, 0);
    const ticks = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), marks.length);
    ticks.userData.tick = true;
    ticks.frustumCulled = false;
    const place = new THREE.Matrix4();
    marks.forEach((m, i) => ticks.setMatrixAt(i, place.makeScale(m.wide, 1, 1).setPosition(0, m.y, 0)));
    this.rope.add(ticks);
  }

  private showAnswer(on: boolean): void {
    this.answer.visible = on;
    this.answer.position.set(0, this.toY(this.mission.target), 0);
  }

  hint(): void {
    this.view.patch({ hinted: true });
  }

  search(): void {
    if (this.view.get().phase !== 'seek') return;
    this.settle();
    this.input.enabled = false;
    this.rise = 0;
    this.view.patch({ phase: 'search', message: '', right: null });
    sound.play('claw');
    this.wait = { left: 0.85, then: () => this.reveal() };
  }

  private reveal(): void {
    const old = this.view.get();
    const verdict = judge(this.mission, this.depth);
    const clean = old.misses === 0;
    if (clean && !this.glow) this.save.answer(this.mission.skill, verdict.correct, old.hinted);
    if (old.misses === 1 && verdict.correct && !this.glow) this.save.mend();
    const at = rockAt(this.turn + 0.62, this.y, 0.2);
    if (!verdict.correct) {
      sound.play('wrong');
      this.sparks.burst(at, 14, [0xffffff, 0xbfefff], 'bubble', 0.3, 1.2, 1.3, 1.6);
      const misses = old.misses + 1;
      if (misses >= 2) this.showAnswer(true);
      this.input.enabled = true;
      this.view.patch({ phase: 'seek', message: verdict.message, right: false, misses });
      return;
    }
    sound.play('right');
    this.answer.visible = false;
    this.sparks.burst(at, 40, [0xffd23e, 0xff8fc4, 0xffffff, 0x7ff0e0], 'star', 0.45, 3.2, 1.2, -0.8);
    const { object, lid } = makeChest();
    object.scale.setScalar(1.35);
    this.scene.add(object);
    this.dropChest();
    this.chest = { object, lid, out: 0, turn: this.turn + 0.55, y: this.y - 0.55, open: 0, shut: 0 };
    const locked = this.isLocked(old.found);
    this.view.patch({ message: locked ? `${verdict.message} But it is locked.` : verdict.message, right: true, clean: old.clean + (clean && !old.hinted && !this.glow ? 1 : 0), rounds: old.rounds + (this.glow ? 0 : 1) });
    this.wait = { left: 1.1, then: () => (locked ? this.lock() : this.open()) };
  }

  private isLocked(find: number): boolean {
    return this.glow || LOCKED.includes(find);
  }

  private lock(): void {
    const { learner } = this.save.get();
    const open = topicsOn(learner);
    const puzzles = open.length > 1 ? open.filter((id) => id !== 'estimate') : open;
    this.view.patch({ phase: 'locked', question: askAbout(this.save.get(), nextTopic(this.save.get(), puzzles, this.lastSkill)) });
  }

  unlocked(clean: boolean): void {
    this.view.patch({ question: null, clean: this.view.get().clean + (clean ? 1 : 0), rounds: this.view.get().rounds + 1 });
    this.open();
  }

  private open(): void {
    const { found, coins, misses, hinted } = this.view.get();
    const prize = this.isLocked(found) ? 20 : misses === 0 && !hinted ? 15 : 10;
    sound.play('chest');
    if (this.chest) {
      this.chest.open = 1;
      const at = this.chest.object.position.clone();
      at.y += 0.6;
      this.sparks.burst(at, 46, [0xffd23e, 0xffb52e, 0xfff0a0], 'dot', 0.28, 3.4, 1.5, -2.5);
      this.sparks.burst(at, 20, [0xff8fc4, 0x8ff0e4, 0xffffff], 'star', 0.5, 2.6, 1.4, 0.4);
    }
    this.cat.play('call');
    this.view.patch({ phase: 'open', found: found + 1, coins: coins + prize, message: `${prize} coins!`, right: true });
    this.wait = {
      left: 2.3,
      then: () => {
        if (found + 1 < FINDS) return this.nextMission();
        this.view.patch({ phase: 'done', message: '' });
        this.glide = { from: this.y, to: 2.6, t: 0 };
        sound.play('win');
        this.wait = { left: 1.9, then: () => this.onDone?.(this.view.get().coins, this.view.get().clean, this.view.get().rounds) };
      },
    };
  }

  private dropChest(): void {
    this.chest?.object.removeFromParent();
    this.chest = null;
  }

  private settle(): void {
    const { tick } = this.mission;
    if (!tick) return;
    const count = this.depth / tick;
    const to = Math.abs(this.rise) > 0.05 && this.snapTo === null ? (this.rise < 0 ? Math.floor(count + 0.02) : Math.ceil(count - 0.02)) : Math.round(count);
    this.y = clamp(this.toY(to * tick), -DEEP, 0);
    this.snapTo = null;
    this.rise = 0;
  }

  private steer(dt: number): void {
    const axis = this.input.axis();
    const strength = Math.abs(axis.y) > 0.12 ? axis.y : 0;
    const { tick, floor } = this.mission;
    const step = tick ? (tick / -floor) * DEEP : 0.35;
    if (strength) {
      if (this.held === 0 && this.snapTo !== null) this.y = this.snapTo;
      this.held += dt;
      this.snapTo = null;
      const ramp = clamp((this.held - 0.22) / 1.1, 0, 1);
      this.rise = strength * (step * 3.2 * (1 - ramp) + Math.max(4.4, step * 3.2) * ramp);
      this.y = clamp(this.y + this.rise * dt, -DEEP, 0);
    } else {
      if (this.held > 0 && tick) {
        const count = this.depth / tick;
        this.snapTo = clamp(this.toY((this.rise < 0 ? Math.ceil(-count - 0.008) : Math.floor(-count + 0.008)) * -tick), -DEEP, 0);
      }
      this.held = 0;
      if (this.snapTo !== null) {
        this.y = damp(this.y, this.snapTo, 16, dt);
        if (Math.abs(this.y - this.snapTo) < 0.004) {
          this.y = this.snapTo;
          this.snapTo = null;
          this.rise = 0;
        }
      } else this.rise = damp(this.rise, 0, 8, dt);
    }
    this.spin = damp(this.spin, axis.x * 0.62, 4, dt);
    if (Math.abs(axis.x) > 0.2) this.side = Math.sign(axis.x);
    this.turn += this.spin * dt;
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time * 0.7;
    if (this.glide) {
      this.glide.t = Math.min(1, this.glide.t + dt / 1.5);
      const t = this.glide.t;
      this.y = this.glide.from + (this.glide.to - this.glide.from) * t * t * (3 - 2 * t);
      this.spin = damp(this.spin, this.view.get().phase === 'arrive' ? 0.42 * (1 - t) : 0, 3, dt);
      this.turn += this.spin * dt;
      if (t === 1) {
        this.glide = null;
        if (this.view.get().phase === 'arrive') {
          this.input.enabled = true;
          this.view.patch({ phase: 'seek' });
        }
      }
    } else if (this.view.get().phase === 'seek') this.steer(dt);
    else this.spin = damp(this.spin, 0, 6, dt);
    if (this.wait && (this.wait.left -= dt) <= 0) {
      const { then } = this.wait;
      this.wait = null;
      then();
    }
    this.pose(dt, time);
    this.reef.update(dt, time);
    this.gather(time);
    this.sparks.update(dt);
  }

  private pose(dt: number, time: number): void {
    const { turn } = this;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const at = new THREE.Vector3(s * ORBIT, this.y + Math.sin(time * 1.4) * 0.025, c * ORBIT);
    this.bank = damp(this.bank, this.side, 5, dt);
    this.submarine.position.copy(at);
    this.submarine.rotation.set(clamp(-this.rise * 0.05, -0.3, 0.3) * 1, turn + Math.PI / 2 - (1 - this.bank) * (Math.PI / 2), -this.spin * 0.12, 'YXZ');

    const phase = this.view.get().phase;
    const right = new THREE.Vector3(c, 0, -s);
    const catAt = at.clone().addScaledVector(right, -this.bank * 1.75).add(new THREE.Vector3(0, 0.62 + Math.sin(time * 1.1) * 0.08, 0));
    this.bubble.position.lerp(catAt, 1 - Math.exp(-(phase === 'arrive' ? 9 : 5) * dt));
    this.cat.object.position.copy(this.bubble.position).y -= 0.5;
    this.cat.object.rotation.y = turn + 0.25;
    this.cat.update(dt);

    const wide = this.camera.aspect;
    const side = wide < 0.85 ? 2.7 : ROPE_SIDE;
    const ropeAt = at.clone().setY(0).addScaledVector(right, -side);
    this.rope.position.copy(ropeAt);
    this.rope.rotation.y = turn;
    const length = side - 1.2;
    this.pointer.visible = phase === 'seek' || phase === 'search';
    this.pointer.scale.x = length;
    this.pointer.position.copy(at).setY(this.y).addScaledVector(right, -side + length / 2);
    this.pointer.rotation.y = turn;
    this.answer.rotation.z = time * 2;
    this.answer.scale.setScalar(1 + Math.sin(time * 5) * 0.15);

    const shining = phase === 'search' ? 1 : 0;
    const lampMaterial = this.lamp.material as THREE.MeshBasicMaterial;
    lampMaterial.opacity = damp(lampMaterial.opacity, shining * 0.2, 9, dt);
    this.lamp.position.copy(at).addScaledVector(right, 0.7);
    this.lamp.rotation.set(0, turn + 0.75, Math.sin(time * 6) * 0.05, 'YXZ');

    if (this.chest) {
      const chest = this.chest;
      chest.out = damp(chest.out, chest.shut ? -1.4 : 1, chest.shut ? 2.5 : 4, dt);
      const spot = rockAt(chest.turn, chest.y, chest.out * 1.35 - 0.6);
      chest.object.position.copy(spot);
      chest.object.rotation.set(0.12, chest.turn, Math.sin(time * 2) * 0.03, 'YXZ');
      chest.lid.rotation.x = damp(chest.lid.rotation.x, chest.open ? -1.7 : 0, 6, dt);
      if (chest.shut && chest.out < -1.2) this.dropChest();
    }

    this.bubbleIn -= dt;
    if (this.bubbleIn < 0) {
      this.bubbleIn = Math.abs(this.rise) > 0.4 || Math.abs(this.spin) > 0.1 ? 0.06 : 0.3;
      const from = at.clone().addScaledVector(right, -this.bank * 1.15);
      this.sparks.add({ at: from, going: [range(Math.random, -0.2, 0.2), 0.8, range(Math.random, -0.2, 0.2)], color: 0xeafcff, size: range(Math.random, 0.08, 0.24), life: 1.7, shape: 'bubble', drag: 0.2 });
    }

    const back = wide < 0.85 ? 16.5 : wide < 1.2 ? 14.4 : 13.4;
    const lookY = clamp(this.y * 0.8 - 1.98, -DEEP + 2, 1.4);
    this.look.lerp(new THREE.Vector3(s * ORBIT, lookY, c * ORBIT), 1 - Math.exp(-5 * dt));
    const slide = wide < 0.85 ? -0.4 : -0.9;
    const eye = this.look.clone().add(new THREE.Vector3(s * back, 1.2, c * back)).addScaledVector(right, slide);
    this.camera.position.copy(eye);
    this.camera.lookAt(this.look.clone().addScaledVector(right, slide));
    this.light.sun.position.copy(this.look).add(new THREE.Vector3(s * 12 + c * 7, 15, c * 12 - s * 7));
    this.light.sun.target.position.copy(this.look);

    const sunk = clamp(-this.look.y / DEEP, 0, 1);
    const water = (this.scene.background as THREE.Color).set(0x6fe0ee).lerp(new THREE.Color(0x2b6fd6), sunk);
    (this.scene.fog as THREE.FogExp2).color.copy(water);
    this.light.sun.intensity = 2.9 - sunk * 0.9;
  }

  private gather(time: number): void {
    const sub = this.submarine.position;
    for (const pearl of this.pearls) {
      if (!pearl.mesh.visible) continue;
      pearl.mesh.position.set(Math.sin(pearl.turn) * ORBIT, pearl.y + Math.sin(time * 1.6 + pearl.turn * 9) * 0.12, Math.cos(pearl.turn) * ORBIT);
      if (this.view.get().phase !== 'seek' || pearl.mesh.position.distanceTo(sub) > 0.95) continue;
      pearl.mesh.visible = false;
      sound.play('coin');
      this.sparks.burst(pearl.mesh.position, 12, [0xffffff, 0xffc4e4], 'star', 0.35, 1.6, 0.8, 0);
      this.view.patch({ coins: this.view.get().coins + 2 });
    }
  }

  resize(w: number, h: number): void {
    this.camera.aspect = w / h;
    frame(this.camera, w, h, -w * 0.06, -h * (isShort(w, h) ? 0.04 : 0.12));
  }

  dispose(): void {
    this.input.dispose();
    this.reef.dispose();
    this.cat.dispose();
    for (const tag of this.tags) erase(tag.sprite);
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
