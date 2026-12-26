import * as THREE from 'three';
import { Cat } from '../../art/cat';
import { assemble, type Placement } from '../../art/places';
import { Cell } from '../../engine/cell';
import { frame, isShort } from '../../engine/frame';
import { damp, range } from '../../engine/math';
import { Particles } from '../../engine/particles';
import { shared } from '../../engine/shared';
import { sound } from '../../engine/sound';
import { disposeScene, type World } from '../../engine/stage';
import { erase, writing } from '../../engine/writing';
import { topicsOn } from '../../maths/learner';
import { add, num, rat, sub, type Rat } from '../../maths/rational';
import type { Question } from '../../maths/types';
import type { Cat as CatCard } from '../../save/cats';
import { askAbout, nextTopic } from '../../save/ask';
import type { SaveBox } from '../../save/save';
import { gameLevel, openIn, type GameLevels } from '../levels';
import { BREW, judgeLineUp, judgeMix, judgePour, makeLineUp, makeMix, makePour, SHADES, STEP_LEVELS, type Line, type Mix, type Pour, type Recipe } from './recipes';

export type PotionPhase = 'work' | 'cheer' | 'finale' | 'done';

export const EFFECTS = [
  { id: 'big', name: 'Giant Potion', line: 'is enormous!' },
  { id: 'tiny', name: 'Teeny Potion', line: 'fits in a teacup!' },
  { id: 'float', name: 'Floating Potion', line: 'is floating!' },
  { id: 'rainbow', name: 'Rainbow Potion', line: 'is every colour at once!' },
  { id: 'spin', name: 'Dancing Potion', line: 'cannot stop dancing!' },
] as const;

export interface PotionView {
  phase: PotionPhase;
  step: number;
  recipe: Recipe | null;
  question: Question | null;
  poured: Rat;
  pours: Rat[];
  drops: number[];
  misses: number;
  hinted: boolean;
  message: string;
  right: boolean | null;
  coins: number;
  clean: number;
  effect: (typeof EFFECTS)[number];
}

const JAR = { x: 0, y: -1.15, r: 1.02, h: 3.3 };
const POT = { x: 3.75, y: -1.35 };
const CAT_AT = { x: -3.9, y: -1.15 };
const LAYOUT = { wide: { cat: 1, pot: POT.x, size: 1 }, narrow: { cat: 0.66, pot: 2.85, size: 0.6 } };
const VIEW = { w: 10.6, h: 8.3 };

function backdrop(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vAt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 brick = vAt * vec2(0.95, 1.9);
        float row = floor(brick.y);
        brick.x += 0.5 * mod(row, 2.0);
        vec2 f = fract(brick);
        float line = max(smoothstep(0.04, 0.0, min(f.x, 1.0 - f.x)), smoothstep(0.07, 0.0, min(f.y, 1.0 - f.y)));
        float tone = hash(floor(brick));
        vec3 wall = mix(vec3(0.96, 0.80, 0.94), vec3(0.82, 0.76, 0.99), smoothstep(-4.0, 5.0, vAt.y + vAt.x * 0.25));
        wall += (tone - 0.5) * 0.045;
        wall = mix(wall, wall * vec3(0.90, 0.86, 0.94), line * 0.7);
        float glow = smoothstep(7.0, 0.0, length(vAt - vec2(-0.3, 1.6)));
        wall += vec3(0.10, 0.07, 0.03) * glow;
        gl_FragColor = vec4(wall, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), material);
  wall.position.z = -2.6;
  return wall;
}

function skyWindow(): THREE.Group {
  const group = new THREE.Group();
  const view = new THREE.Mesh(
    new THREE.CircleGeometry(1.12, 48),
    new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime },
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vAt; uniform float uTime;
        float puff(vec2 p, vec2 c, float r) { return smoothstep(r, r * 0.9, length((p - c) * vec2(1.0, 1.35))); }
        void main() {
          vec3 color = mix(vec3(0.78, 0.95, 1.0), vec3(0.28, 0.70, 1.0), smoothstep(-0.7, 1.1, vAt.y));
          float x = mod(uTime * 0.05, 3.6) - 1.8;
          float cloud = max(max(puff(vAt, vec2(x, 0.35), 0.24), puff(vAt, vec2(x + 0.26, 0.29), 0.19)), puff(vAt, vec2(x - 0.25, 0.28), 0.17));
          color = mix(color, vec3(1.0), cloud);
          float sea = step(vAt.y, -0.35 + 0.02 * sin(vAt.x * 9.0 + uTime));
          color = mix(color, mix(vec3(0.15, 0.62, 0.86), vec3(0.42, 0.9, 0.9), smoothstep(-1.1, -0.35, vAt.y)), sea);
          float hill = step(vAt.y, -0.62 + 0.16 * sin(vAt.x * 2.4 + 0.8));
          color = mix(color, vec3(0.55, 0.86, 0.32), hill);
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const wood = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.13, 14, 60), wood);
  const upright = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.25, 0.08), wood);
  const across = upright.clone();
  across.rotation.z = Math.PI / 2;
  group.add(view, ring, upright, across);
  group.position.set(0, 2.05, -2.3);
  return group;
}

function room(): THREE.Group {
  const counter: Placement[] = [];
  for (let i = -5; i <= 5; i++) counter.push({ name: 'Floor_WoodLight', x: i * 2, y: -1.17, z: 0, dye: { wood: 0xffe2cf } });
  const books = { x: 0, y: 0, z: 0 };
  const group = assemble([
    ...counter,
    { name: 'Shelf_Arch', x: -3.55, y: 1.35, z: -2.3, size: 1.55 },
    { name: 'Potion_1', x: -4.05, y: 1.42, z: -2, size: 2.6 },
    { name: 'Potion_2', x: -3.5, y: 1.42, z: -2, size: 2.1 },
    { name: 'Potion_4', x: -3, y: 1.42, z: -2, size: 2.4 },
    { name: 'BookGroup_Small_1', x: -3.9, y: 0.45, z: -2, size: 1.7, ...{ dye: { paint: 0xffffff } } },
    { name: 'SmallBottles_1', x: -3.15, y: 0.45, z: -2, size: 2.6 },
    { name: 'Shelf_Small_Bottles', x: 3.5, y: 2.05, z: -2.3, size: 1.75 },
    { name: 'Shelf_Simple', x: 3.5, y: 1.05, z: -2.3, size: 1.55 },
    { name: 'BookGroup_Medium_1', x: 3.55, y: 1.21, z: -1.95, size: 1.35 },
    { name: 'CandleStick_Triple', x: -5.35, y: -1.15, z: -0.9, size: 2, dye: { metal: 0xffd98a } },
    { name: 'Book_Stack_2', x: -5.5, y: -1.15, z: 0.3, size: 2.2 },
    { name: 'Book_Stack_1', x: 5.55, y: -1.15, z: -0.3, size: 2.2, turn: 0.4 },
    { name: 'Candle_1', x: 5.5, y: -0.7, z: -0.3, size: 2.6 },
    { name: 'Prop_Vine9', x: -4.5, y: 3.9, z: -2, size: 0.95 },
    { name: 'Prop_Vine9', x: 4.5, y: 3.9, z: -2, size: 0.95 },
    { ...books, name: 'Vase_4', x: -6.4, y: -1.15, z: -0.4, size: 2.2, dye: { paint: 0xffb7d6 } },
  ]);
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 7),
    new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vAt; void main() { vAt = vec2(position.x, 3.5 - position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vAt;
        void main() {
          float plank = abs(fract(vAt.x / 1.5) - 0.5) * 1.5;
          vec3 color = mix(vec3(1.0, 0.66, 0.77), vec3(1.0, 0.72, 0.81), smoothstep(0.0, 3.5, vAt.y));
          color = mix(color, vec3(0.95, 0.56, 0.70), smoothstep(0.035, 0.015, 0.75 - plank));
          vec2 lace = vec2((fract(vAt.x / 0.75) - 0.5) * 0.75, vAt.y);
          float edge = length(vec2(lace.x, max(0.0, lace.y - 0.3)));
          float shade = smoothstep(0.42, 0.34, length(vec2(lace.x, max(0.0, lace.y - 0.36))));
          color = mix(color, color * 0.88, shade);
          float cloth = smoothstep(0.375, 0.36, edge);
          vec3 lacy = mix(vec3(1.0), vec3(1.0, 0.72, 0.81), smoothstep(0.075, 0.06, length(lace - vec2(0.0, 0.44))));
          lacy = mix(lacy, vec3(0.80, 0.72, 0.98), smoothstep(0.03, 0.02, abs(lace.y - 0.2)));
          gl_FragColor = vec4(mix(color, lacy, cloth), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  front.position.set(0, -4.8, 1.02);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(24, 0.2, 0.36), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }));
  lip.position.set(0, -1.26, 0.96);
  group.add(front, lip);
  return group;
}

export class Potion implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-5, 5, 4, -4, 0.1, 60);
  readonly view: Cell<PotionView>;
  onDone: ((coins: number, clean: number) => void) | null = null;
  private readonly light: THREE.DirectionalLight;
  private readonly cat: Cat;
  private readonly sparks = new Particles(360);
  private readonly jar = new THREE.Group();
  private readonly liquid: THREE.Mesh;
  private readonly brew: THREE.Mesh;
  private readonly stream: THREE.Mesh;
  private readonly swatch: THREE.Mesh;
  private readonly marks: THREE.Object3D[] = [];
  private readonly soup = new THREE.Color(0x8fe0ff);
  private readonly jarColor = new THREE.Color(0xffffff);
  private level = 0;
  private flow = 0;
  private wait: { left: number; then: () => void } | null = null;
  private bubbleIn = 0;
  private lastSkill: string | undefined;
  private finale = 0;
  private flask: THREE.Group | null = null;
  private readonly pot: THREE.Group;
  private potX = POT.x;
  private catX = CAT_AT.x;

  constructor(
    private readonly save: SaveBox,
    readonly buddy: CatCard,
  ) {
    const effect = EFFECTS[Math.floor(Math.random() * EFFECTS.length)]!;
    this.view = new Cell<PotionView>({ phase: 'work', step: 0, recipe: null, question: null, poured: rat(0), pours: [], drops: [], misses: 0, hinted: false, message: '', right: null, coins: 0, clean: 0, effect });
    this.scene.background = new THREE.Color(0xe9d3fb);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xffd9ec, 2.3));
    this.light = new THREE.DirectionalLight(0xfff0dc, 2.1);
    this.light.position.set(-4, 8, 10);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(1024, 1024);
    Object.assign(this.light.shadow.camera, { left: -8, right: 8, top: 6, bottom: -6, near: 1, far: 30 });
    this.light.shadow.normalBias = 0.03;
    this.light.shadow.radius = 5;
    this.scene.add(this.light, backdrop(), skyWindow(), room(), this.sparks.object);

    this.cat = new Cat(buddy.look, buddy.id, buddy.outfit);
    this.cat.object.position.set(CAT_AT.x, CAT_AT.y, 0.2);
    this.cat.object.scale.setScalar(3);
    this.cat.object.rotation.y = 0.45;
    this.cat.play('sit');
    this.scene.add(this.cat.object);

    const pot = assemble([{ name: 'Cauldron', size: 2.35, dye: { metal: 0x9a86d8 } }]);
    pot.position.set(POT.x, POT.y + 0.18, 0);
    this.brew = new THREE.Mesh(new THREE.SphereGeometry(0.93, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: this.soup, emissive: this.soup, emissiveIntensity: 0.35, roughness: 0.25 }));
    this.brew.position.set(POT.x, POT.y + 1.82, 0);
    this.brew.scale.y = 0.16;
    this.pot = new THREE.Group();
    pot.position.sub(new THREE.Vector3(POT.x, POT.y, 0));
    this.brew.position.sub(new THREE.Vector3(POT.x, POT.y, 0));
    this.pot.add(pot, this.brew);
    this.pot.position.set(POT.x, POT.y, 0);
    this.scene.add(this.pot);

    const glass = new THREE.MeshBasicMaterial({ color: 0xc4ecff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.BackSide });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(JAR.r, JAR.r, JAR.h + 0.25, 48, 1, true), glass);
    tube.position.y = (JAR.h + 0.25) / 2;
    tube.renderOrder = 3;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(JAR.r, 0.06, 12, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 }));
    rim.position.y = JAR.h + 0.25;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(JAR.r * 1.12, JAR.r * 1.2, 0.16, 48), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 }));
    base.position.y = 0.06;
    const shineShape = new THREE.PlaneGeometry(0.13, JAR.h * 0.8);
    const shine = new THREE.Mesh(shineShape, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false }));
    shine.position.set(-0.66, JAR.h * 0.5, JAR.r);
    shine.renderOrder = 5;
    this.liquid = new THREE.Mesh(new THREE.CylinderGeometry(JAR.r * 0.95, JAR.r * 0.95, 1, 48).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.2 }));
    this.liquid.position.y = 0.14;
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 1, 14).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.2 }));
    this.stream.visible = false;
    this.swatch = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, emissive: 0xffffff, emissiveIntensity: 0.36 }));
    this.swatch.position.set(1.75, 0.5, 0.2);
    const goal = writing('Goal', 0.46, { color: '#2b2350', edge: '#ffffff' });
    goal.position.set(0, 0.62, 0.2);
    this.swatch.add(goal);
    const glassEdge = new THREE.MeshBasicMaterial({ color: 0x8fc3ee });
    for (const side of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.075, JAR.h + 0.25), glassEdge);
      edge.position.set(side * JAR.r, (JAR.h + 0.25) / 2, JAR.r);
      edge.renderOrder = 4;
      this.jar.add(edge);
    }
    const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, JAR.r * 2.12, 6, 12).rotateZ(Math.PI / 2), glassEdge);
    lip.position.set(0, JAR.h + 0.25, JAR.r);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, JAR.r * 2.12, 6, 12).rotateZ(Math.PI / 2), glassEdge);
    foot.position.set(0, 0.075, JAR.r * 1.4);
    this.jar.add(lip, foot);
    this.jar.add(this.liquid, tube, rim, base, shine, this.stream, this.swatch);
    this.jar.position.set(JAR.x, JAR.y, 0);
    this.scene.add(this.jar);
    this.camera.position.set(0, 0, 20);
    this.begin(0);
  }

  private begin(step: number): void {
    const kind = BREW[step]!;
    const { learner } = this.save.get();
    const blank = { phase: 'work' as const, step, poured: rat(0), pours: [], misses: 0, hinted: false, message: '', right: null };
    this.level = 0;
    this.flow = 0;
    for (const mark of this.marks) mark instanceof THREE.Sprite ? erase(mark) : mark.removeFromParent();
    this.marks.length = 0;
    const spells = topicsOn(learner, ['detective', 'sentences', 'expressions', 'equations', 'inequalities', 'quadratics', 'sequences', 'operations']);
    const levels: GameLevels = kind === 'spell' ? {} : STEP_LEVELS[kind];
    const open = openIn(learner, levels);
    if (kind === 'spell' || !open.length) {
      const skill = nextTopic(this.save.get(), kind === 'spell' && spells.length ? spells : topicsOn(learner), this.lastSkill);
      this.lastSkill = skill;
      this.view.patch({ ...blank, recipe: null, drops: [], question: askAbout(this.save.get(), skill) });
      this.jar.visible = false;
      return;
    }
    const skill = nextTopic(this.save.get(), open, this.lastSkill);
    this.lastSkill = skill;
    const level = gameLevel(learner, levels, skill, Math.random);
    const recipe = kind === 'pour' ? makePour(skill as Pour['skill'], level, Math.random) : kind === 'mix' ? makeMix(skill as Mix['skill'], level, Math.random) : makeLineUp(skill as Line['skill'], level, Math.random);
    this.jar.visible = recipe.kind !== 'line-up';
    this.swatch.visible = recipe.kind === 'mix';
    if (recipe.kind === 'pour') {
      this.jarColor.set(SHADES[recipe.shade]);
      for (const { at, label } of recipe.marks) this.mark(num(at) / num(recipe.holds), label);
    }
    if (recipe.kind === 'mix') (this.swatch.material as THREE.MeshStandardMaterial).color.copy(this.blend(recipe.answer, recipe.shades.map((s) => SHADES[s])));
    const drops = recipe.kind === 'mix' ? recipe.fixed.map((n) => n ?? 0) : [];
    if (recipe.kind === 'mix' && drops.some(Boolean)) this.jarColor.copy(this.blend(drops, recipe.shades.map((s) => SHADES[s])));
    (this.liquid.material as THREE.MeshStandardMaterial).color.copy(this.jarColor);
    this.view.patch({ ...blank, recipe, question: null, drops });
  }

  private mark(share: number, label: string): void {
    const wide = label ? 0.42 : 0.22;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(wide, 0.045), new THREE.MeshBasicMaterial({ color: 0x2b2350, depthTest: false }));
    line.position.set(JAR.r - wide / 2 - 0.01, 0.14 + share * JAR.h, JAR.r);
    line.renderOrder = 6;
    this.marks.push(line);
    this.jar.add(line);
    if (!label) return;
    const text = writing(label, 0.42, { color: '#2b2350', edge: '#ffffff', font: 'plain' });
    text.center.set(0, 0.5);
    text.position.set(JAR.r + 0.12, 0.14 + share * JAR.h, JAR.r);
    this.marks.push(text);
    this.jar.add(text);
  }

  private blend(drops: number[], colors: number[]): THREE.Color {
    const total = drops.reduce((a, b) => a + b, 0) || 1;
    const out = new THREE.Color(0, 0, 0);
    const one = new THREE.Color();
    drops.forEach((n, i) => {
      one.set(colors[i]!);
      out.r += (one.r * n) / total;
      out.g += (one.g * n) / total;
      out.b += (one.b * n) / total;
    });
    return out;
  }

  pour(size: Rat): void {
    const { recipe, poured, pours, phase } = this.view.get();
    if (recipe?.kind !== 'pour' || phase !== 'work') return;
    const next = add(poured, size);
    if (num(next) > num(recipe.holds) * 1.0001) {
      sound.play('wrong');
      this.view.patch({ message: 'That will not fit in the jar.', right: false });
      return;
    }
    sound.play('pour');
    this.flow = 0.55;
    this.view.patch({ poured: next, pours: [...pours, size], message: '', right: null });
  }

  undo(): void {
    const { pours, poured, phase } = this.view.get();
    const last = pours.at(-1);
    if (!last || phase !== 'work') return;
    sound.play('pop');
    this.view.patch({ pours: pours.slice(0, -1), poured: sub(poured, last), message: '', right: null });
  }

  empty(): void {
    if (this.view.get().phase !== 'work') return;
    sound.play('splash');
    this.view.patch({ pours: [], poured: rat(0), message: '', right: null });
  }

  drip(at: number, count: number): void {
    const { recipe, drops, phase } = this.view.get();
    if (recipe?.kind !== 'mix' || phase !== 'work' || recipe.fixed[at] !== null) return;
    const next = drops.map((n, i) => (i === at ? Math.max(0, Math.min(99, Math.round(count) || 0)) : n));
    if (next[at]! > drops[at]!) {
      sound.play('bubble');
      this.jarColor.copy(this.blend(next, recipe.shades.map((s) => SHADES[s])));
      this.sparks.add({ at: new THREE.Vector3(JAR.x + range(Math.random, -0.4, 0.4), JAR.y + JAR.h + 0.6, 1.2), going: [0, -1, 0], pull: -9, color: SHADES[recipe.shades[at]!], size: 0.3, life: 0.6, shape: 'dot' });
    }
    this.view.patch({ drops: next, message: '', right: null });
  }

  hint(): void {
    this.view.patch({ hinted: true });
  }

  check(order: number[] = []): void {
    const now = this.view.get();
    const { recipe } = now;
    if (!recipe || now.phase !== 'work') return;
    const verdict = recipe.kind === 'pour' ? judgePour(recipe, now.poured) : recipe.kind === 'mix' ? judgeMix(recipe, now.drops) : judgeLineUp(recipe, order);
    if (now.misses === 0) this.save.answer(recipe.skill, verdict.correct, now.hinted);
    if (now.misses === 1 && verdict.correct) this.save.mend();
    if (!verdict.correct) {
      sound.play('wrong');
      this.view.patch({ misses: now.misses + 1, message: verdict.message, right: false });
      return;
    }
    this.cheer(now.misses === 0 && !now.hinted, verdict.message);
  }

  spellDone(clean: boolean): void {
    this.cheer(clean, this.view.get().step + 1 < BREW.length ? 'The pot is fizzing!' : 'The spell works!');
  }

  private cheer(clean: boolean, message: string): void {
    const now = this.view.get();
    const { recipe, step } = now;
    sound.play('right');
    this.cat.play('call');
    this.view.patch({ phase: 'cheer', message, right: true, question: null, coins: now.coins + (clean ? 15 : 10), clean: now.clean + (clean ? 1 : 0) });
    const tint = recipe?.kind === 'line-up' ? SHADES[recipe.items[0]!.shade] : recipe ? this.jarColor.getHex() : 0xb48bf0;
    this.soup.lerp(new THREE.Color(tint), 0.65);
    const top = new THREE.Vector3(this.potX, this.over(2), 1);
    this.sparks.burst(top, 34, [tint, 0xffffff, 0xffe066], 'star', 0.5, 3.4, 1.3, -2);
    this.sparks.burst(top, 12, [0xffffff, tint], 'bubble', 0.36, 1.6, 1.8, 1.4);
    if (recipe?.kind !== 'line-up' && recipe) this.view.patch({ poured: rat(0), pours: [], drops: now.drops.map(() => 0) });
    this.wait = { left: 1.7, then: () => (step + 1 < BREW.length ? this.begin(step + 1) : this.end()) };
  }

  private end(): void {
    this.view.patch({ phase: 'finale', recipe: null, message: '' });
    this.jar.visible = false;
    sound.play('chest');
    this.flask = assemble([{ name: 'Potion_2', size: 8 }]);
    this.flask.position.set(this.potX, this.over(1.6), 1);
    this.scene.add(this.flask);
    this.finale = 0.001;
  }

  private act(dt: number, time: number): void {
    this.finale += dt;
    const t = this.finale;
    if (this.flask) {
      const go = THREE.MathUtils.smoothstep(t, 0.2, 1.7);
      this.flask.position.set(this.potX + (this.catX + 1.4 - this.potX) * go, this.over(1.6) + Math.sin(go * Math.PI) * 1.7 - go * 1.2, 1);
      this.flask.rotation.z = go * 1.1;
      if (t > 2.3) {
        const at = new THREE.Vector3(this.catX, CAT_AT.y + 1, 1.5);
        this.sparks.burst(at, 60, [0xff8fc4, 0xffd23e, 0x7ff0e0, 0xb48bf0], 'star', 0.6, 5, 1.6, -1);
        this.sparks.burst(at, 18, [0xf4d8ff, 0xffd8ec], 'puff', 1.4, 2.4, 1.2, 0);
        sound.play('win');
        this.flask.removeFromParent();
        this.flask = null;
        this.wait = { left: 4.6, then: () => {
          this.view.patch({ phase: 'done' });
          this.onDone?.(this.view.get().coins, this.view.get().clean);
        } };
      }
      return;
    }
    const { object } = this.cat;
    const grown = THREE.MathUtils.smoothstep(t, 2.3, 3.4);
    switch (this.view.get().effect.id) {
      case 'big':
        object.scale.setScalar(3 + grown * 3.6 + Math.sin(time * 6) * 0.05);
        object.position.x = this.catX + grown * 1.6;
        break;
      case 'tiny':
        object.scale.setScalar(3 - grown * 2.1);
        this.cat.play('run');
        object.rotation.y = time * 5;
        break;
      case 'float':
        object.position.y = CAT_AT.y + grown * (1.9 + Math.sin(time * 2) * 0.3);
        object.rotation.z = Math.sin(time * 1.4) * 0.35 * grown;
        break;
      case 'rainbow':
        object.traverse((o) => {
          if (o instanceof THREE.SkinnedMesh) (o.material as THREE.MeshStandardMaterial).color.setHSL((time * 0.4) % 1, 0.75, 0.72);
        });
        this.cat.play('idle');
        if (Math.random() < 0.4) this.sparks.add({ at: new THREE.Vector3(this.catX + range(Math.random, -1, 1), CAT_AT.y + range(Math.random, 0, 2), 1.5), going: [0, 0.8, 0], color: new THREE.Color().setHSL(Math.random(), 0.9, 0.65).getHex(), size: 0.4, life: 1, shape: 'star' });
        break;
      case 'spin':
        this.cat.play('run');
        object.rotation.y = 0.45 + Math.sin(time * 5) * 1.3;
        object.position.y = CAT_AT.y + Math.abs(Math.sin(time * 6)) * 0.5 * grown;
        break;
    }
  }

  update(dt: number, time: number): void {
    const now = this.view.get();
    if (this.wait && (this.wait.left -= dt) <= 0) {
      const { then } = this.wait;
      this.wait = null;
      then();
    }
    const { recipe } = now;
    const total = now.drops.reduce((a, b) => a + b, 0);
    const wish = recipe?.kind === 'pour' ? num(now.poured) / num(recipe.holds) : recipe?.kind === 'mix' ? Math.min(1, total / (recipe.holds * 1.12)) : 0;
    this.level = damp(this.level, wish, 6, dt);
    this.liquid.scale.y = Math.max(0.0001, this.level * JAR.h);
    this.liquid.visible = this.level > 0.002;
    const wet = this.liquid.material as THREE.MeshStandardMaterial;
    wet.color.lerp(this.jarColor, 1 - Math.exp(-8 * dt));
    wet.emissive.copy(wet.color);
    this.flow -= dt;
    this.stream.visible = this.flow > 0;
    if (this.flow > 0) {
      (this.stream.material as THREE.MeshStandardMaterial).color.copy(this.jarColor);
      (this.stream.material as THREE.MeshStandardMaterial).emissive.copy(this.jarColor);
      this.stream.position.y = JAR.h + 2.4;
      this.stream.scale.y = JAR.h + 2.4 - this.level * JAR.h;
      if (Math.random() < 0.6) this.sparks.add({ at: new THREE.Vector3(JAR.x + range(Math.random, -0.3, 0.3), JAR.y + 0.2 + this.level * JAR.h, 1.1), going: [range(Math.random, -0.8, 0.8), 1.4, 0], pull: -5, color: this.jarColor.getHex(), size: 0.16, life: 0.5, shape: 'dot' });
    }
    (this.swatch.material as THREE.MeshStandardMaterial).emissive.copy((this.swatch.material as THREE.MeshStandardMaterial).color);
    this.swatch.position.y = 0.55 + Math.sin(time * 1.8) * 0.06;
    const broth = this.brew.material as THREE.MeshStandardMaterial;
    broth.color.lerp(this.soup, 1 - Math.exp(-2 * dt));
    broth.emissive.copy(broth.color);
    this.brew.scale.y = 0.16 + Math.sin(time * 3) * 0.02;
    this.bubbleIn -= dt;
    if (this.bubbleIn < 0) {
      this.bubbleIn = now.phase === 'cheer' ? 0.05 : 0.2;
      const at = new THREE.Vector3(this.potX + range(Math.random, -0.75, 0.75) * this.pot.scale.x, this.over(1.95), 1);
      this.sparks.add({ at, going: [0, range(Math.random, 0.5, 1.2), 0], color: broth.color.clone().lerp(new THREE.Color(0xffffff), 0.4).getHex(), size: range(Math.random, 0.12, 0.34), life: 1.5, shape: 'bubble' });
      if (Math.random() < 0.4) this.sparks.add({ at, going: [0.1, 0.7, 0], color: broth.color.clone().lerp(new THREE.Color(0xffffff), 0.6).getHex(), size: 0.7, life: 2, shape: 'puff', grow: 1 });
    }
    if (now.phase === 'finale') this.act(dt, time);
    this.cat.update(dt);
    this.sparks.update(dt);
  }

  private over(rise: number): number {
    return POT.y + rise * this.pot.scale.y;
  }

  resize(w: number, h: number): void {
    const aspect = w / h;
    const narrow = aspect < 0.9;
    const width = narrow ? 7.4 : VIEW.w;
    const layout = narrow ? LAYOUT.narrow : LAYOUT.wide;
    this.potX = layout.pot;
    this.catX = CAT_AT.x * layout.cat;
    this.pot.position.x = this.potX;
    this.pot.scale.setScalar(layout.size);
    if (this.view.get().phase !== 'finale') this.cat.object.position.x = this.catX;
    const tall = Math.max(VIEW.h, width / aspect);
    this.camera.top = tall / 2;
    this.camera.bottom = -tall / 2;
    this.camera.left = (-tall * aspect) / 2;
    this.camera.right = (tall * aspect) / 2;
    this.jar.scale.setScalar(0.86);
    this.camera.position.y = narrow ? 0.7 : isShort(w, h) ? -0.55 : 0.45;
    frame(this.camera, w, h);
    shared.uViewHeight.value = h;
  }

  dispose(): void {
    this.cat.dispose();
    for (const mark of this.marks) if (mark instanceof THREE.Sprite) erase(mark);
    this.sparks.dispose();
    this.light.dispose();
    disposeScene(this.scene);
  }
}

