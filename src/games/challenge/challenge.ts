import * as THREE from 'three';
import { Cat } from '../../art/cat';
import type { Look } from '../../art/looks';
import { breeze, plant, type Spot } from '../../art/nature';
import { Person } from '../../art/people';
import { Cell } from '../../engine/cell';
import { daylight } from '../../engine/light';
import { damp, makeRng, range } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { sound } from '../../engine/sound';
import { disposeScene, type Stage, type World } from '../../engine/stage';
import { makeLighthouse } from '../../island/buildings';
import type { Theme } from '../../island/themes';
import { makeWater } from '../../island/water';
import { CHALLENGE_LENGTH, challengeQuestion, passed, score, toPractise, type Mark } from '../../maths/challenge';
import { storyFor } from '../../maths/story';
import type { Question } from '../../maths/types';
import type { Cat as CatCard } from '../../save/cats';
import { islandFor } from '../../save/islands';
import type { SaveBox } from '../../save/save';

export interface ChallengeView {
  phase: 'ask' | 'light' | 'done';
  marks: Mark[];
  question: Question;
  won: boolean;
}

const LIT = 0xffd95e;
const UNLIT = 0x55549c;
const DUSK = { sky: { top: 0x2f2d7c, low: 0x9a6fd8, glow: 0xffb99a, cloud: 0xcfa4ea, shade: 0x7360c4, stars: 1 }, sun: { color: 0xd9d2ff, strength: 1.5 }, sea: { shallow: 0x8fc4f0, middle: 0x4f74d0, deep: 0x37429f } };
const TOP = 8.55;

const towerWidth = (y: number): number => (y < 3 ? 1.55 - ((y - 0.55) / 2.45) * 0.17 : y < 5.6 ? 1.38 - ((y - 3) / 2.6) * 0.16 : 1.22 - ((y - 5.6) / 2) * 0.1);

export class Challenge implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 900);
  readonly view: Cell<ChallengeView>;
  private readonly light;
  private readonly sparks = new Particles(420);
  private readonly bulbs: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; glow: number; lit: boolean }[] = [];
  private readonly lamp: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly beams = new THREE.Group();
  private readonly person: Person;
  private readonly cat: Cat;
  private shine = 0;
  private party = 0;
  private wait: { left: number; then: () => void } | null = null;
  private wide = 1;

  constructor(
    stage: Stage,
    private readonly save: SaveBox,
    look: Look,
    buddy: CatCard,
    theme: Theme,
  ) {
    const dusk: Theme = { ...theme, ...DUSK };
    this.view = new Cell<ChallengeView>({ phase: 'ask', marks: [], question: this.ask([]), won: false });
    this.scene.fog = new THREE.Fog(DUSK.sky.low, 60, 300);
    this.light = daylight(this.scene, stage.renderer, 9, dusk);
    this.scene.environmentIntensity = 0.55;

    const grass = new THREE.Mesh(new THREE.SphereGeometry(7.4, 60, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: theme.land.grass, roughness: 1 }));
    grass.scale.y = 0.11;
    grass.position.y = -0.62;
    const sand = new THREE.Mesh(new THREE.SphereGeometry(9.6, 60, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: theme.land.sand, roughness: 1 }));
    sand.scale.y = 0.09;
    sand.position.y = -0.86;
    grass.receiveShadow = sand.receiveShadow = true;
    const water = makeWater(dusk, 3);
    water.position.y = -0.55;

    const { object, lamp } = makeLighthouse();
    object.position.set(0, 0.02, 0);
    object.rotation.y = 0.35;
    this.lamp = lamp;

    const rng = makeRng(8);
    const ring = (count: number, near: number, far: number, size: [number, number], tints: number[]): Spot[] =>
      Array.from({ length: count }, () => {
        const [turn, out] = [rng() * 6.28, near + Math.sqrt(rng()) * (far - near)];
        return { x: Math.sin(turn) * out, y: -0.62 + 7.4 * 0.11 * Math.sqrt(Math.max(0, 1 - (out / 7.4) ** 2)) - 0.03, z: Math.cos(turn) * out, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! };
      });
    this.scene.add(
      sand, grass, water, object, this.beams, this.sparks.object,
      plant('Grass_Common_Short', ring(420, 2, 6.6, [0.13, 0.22], theme.tufts), false),
      plant('Flower_3_Group', ring(34, 2.2, 6, [0.17, 0.25], [0]), false),
      plant('Bush_Common_Flowers', [{ x: -3.4, y: 0, z: -2.2, turn: 1, size: 0.8, tint: theme.tufts[0]! }, { x: 3.5, y: -0.02, z: -1.8, turn: 3, size: 0.7, tint: theme.tufts[1 % theme.tufts.length]! }]),
      plant('Rock_Medium_1', [{ x: -7.6, y: -0.8, z: 2.4, turn: 0, size: 0.9 }, { x: 7.4, y: -0.8, z: -1, turn: 2, size: 1 }]),
      plant('Rock_Medium_3', [{ x: 6.4, y: -0.8, z: 4.4, turn: 1, size: 0.7 }]),
    );

    const shape = new THREE.SphereGeometry(0.21, 22, 16);
    for (let i = 0; i < CHALLENGE_LENGTH; i++) {
      const y = 2.35 + i * 0.52;
      const turn = 0.95 * Math.sin(i * 1.25 - 0.9);
      const out = towerWidth(y) + 0.08;
      const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: UNLIT, emissive: UNLIT, emissiveIntensity: 0.15, roughness: 0.3 }));
      mesh.position.set(Math.sin(turn) * out, y, Math.cos(turn) * out);
      this.bulbs.push({ mesh, glow: 0, lit: false });
      this.scene.add(mesh);
    }

    const cone = new THREE.ConeGeometry(2.6, 26, 32, 1, true).translate(0, -13, 0).rotateZ(Math.PI / 2);
    for (const side of [0, Math.PI]) {
      const beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xfff0ae, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      beam.rotation.y = side;
      this.beams.add(beam);
    }
    this.beams.position.y = TOP;

    this.person = new Person(look);
    this.person.object.position.set(1.9, 0.08, 2.9);
    this.person.object.rotation.y = -0.25;
    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.cat.object.position.set(-2.05, 0.05, 2.75);
    this.cat.object.rotation.y = 0.35;
    this.cat.play('sit');
    this.scene.add(this.person.object, this.cat.object);
  }

  private ask(marks: readonly Mark[]): Question {
    const { learner, level } = this.save.get();
    return challengeQuestion(learner, { topics: islandFor(level).topics, story: storyFor(level) }, marks, Date.now());
  }

  answered(correct: boolean): void {
    const { marks: old, question, phase } = this.view.get();
    if (phase !== 'ask') return;
    const marks = [...old, { skill: question.skill, correct }];
    if (correct) {
      const bulb = this.bulbs[score(marks) - 1]!;
      bulb.lit = true;
      this.sparks.burst(bulb.mesh.position, 18, [LIT, 0xffffff], 'star', 0.34, 2.2, 0.9, 0);
      this.person.play('cheer');
    } else this.person.play('think');
    if (marks.length < CHALLENGE_LENGTH) return this.view.patch({ marks, question: this.ask(marks) });
    const won = passed(marks);
    this.save.endChallenge(won, toPractise(marks));
    this.view.patch({ phase: 'light', marks, won });
    this.wait = {
      left: won ? 2.6 : 0.7,
      then: () => this.view.patch({ phase: 'done' }),
    };
    if (!won) return;
    this.shine = 1;
    this.party = 5;
    sound.play('chest');
    sound.play('win');
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    if (this.wait && (this.wait.left -= dt) <= 0) {
      const { then } = this.wait;
      this.wait = null;
      then();
    }
    this.bulbs.forEach((bulb, i) => {
      bulb.glow = damp(bulb.glow, bulb.lit ? 1 : 0, 6, dt);
      const { material } = bulb.mesh;
      material.color.set(UNLIT).lerp(new THREE.Color(LIT), bulb.glow);
      material.emissive.copy(material.color);
      material.emissiveIntensity = 0.15 + bulb.glow * (0.95 + Math.sin(time * 2.4 + i) * 0.12);
      bulb.mesh.scale.setScalar(1 + bulb.glow * 0.22);
    });
    this.lamp.material.emissiveIntensity = damp(this.lamp.material.emissiveIntensity, this.shine ? 1.4 : 0.12, 2.5, dt);
    this.lamp.material.color.set(UNLIT).lerp(new THREE.Color(0xfff0a8), Math.min(1, this.lamp.material.emissiveIntensity));
    this.beams.rotation.y = time * 0.55;
    for (const beam of this.beams.children) {
      const material = (beam as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material;
      material.opacity = damp(material.opacity, this.shine * 0.17, 1.6, dt);
    }
    if (this.party > 0) {
      this.party -= dt;
      for (let i = 0; i < 3; i++) this.sparks.add({ at: new THREE.Vector3(range(Math.random, -4, 4), range(Math.random, 6, 11), range(Math.random, 0, 3)), going: [range(Math.random, -0.6, 0.6), -0.8, 0], pull: -0.8, drag: 0.4, color: [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff][Math.floor(Math.random() * 5)]!, size: 0.2, life: 3.4, shape: Math.random() < 0.3 ? 'star' : 'paper' });
      this.person.play('cheer');
    }
    this.person.update(dt);
    this.cat.update(dt);
    this.sparks.update(dt);
    const tall = this.wide < 0.95;
    this.camera.position.set(0, tall ? 3.6 : 4.4, tall ? 27 : 22);
    this.camera.lookAt(0, tall ? 1.4 : 4.95, 0);
  }

  resize(w: number, h: number): void {
    this.wide = w / h;
    this.camera.aspect = this.wide;
    if (this.wide >= 0.95) this.camera.setViewOffset(w, h, w * 0.24, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.person.dispose();
    this.cat.dispose();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
