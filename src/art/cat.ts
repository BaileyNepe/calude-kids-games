import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { hashText, makeRng, range } from '../engine/math';
import { shared } from '../engine/shared';
import { FIND_SLOTS, findById, type Outfit } from '../save/finds';
import { makeTrinket, type Trinket } from './trinkets';

export interface CatCoat {
  body: number;
  accent?: number;
  pattern?: 'stripes' | 'patches' | 'none';
  crown?: boolean;
  wings?: boolean;
  sparkles?: boolean;
}

export type CatMove = 'idle' | 'idle_alt' | 'walk' | 'run' | 'jump' | 'eat' | 'sit' | 'sleep' | 'call';

const HELD: ReadonlySet<CatMove> = new Set(['jump', 'eat', 'call']);

let source: GLTF | null = null;
let paint: THREE.Texture;
let mask: THREE.Texture;

export async function loadCats(renderer: THREE.WebGLRenderer): Promise<void> {
  const textures = new THREE.TextureLoader();
  const base = `${import.meta.env.BASE_URL}art/`;
  [source, paint, mask] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}cat.glb`),
    textures.loadAsync(`${base}cat-paint.webp`),
    textures.loadAsync(`${base}cat-mask.webp`),
  ]);
  paint.colorSpace = THREE.SRGBColorSpace;
  for (const picture of [paint, mask]) {
    picture.flipY = false;
    picture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
}

function furMaterial(coat: CatCoat, seed: number): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map: paint, roughness: 0.85, side: THREE.DoubleSide });
  const accent = coat.accent ?? coat.body;
  const pale = new THREE.Color(coat.body).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  const cream = new THREE.Color().setHSL(pale.h, Math.min(pale.s, 0.6), 0.95, THREE.SRGBColorSpace);
  const uniforms = {
    uMask: { value: mask },
    uBody: { value: new THREE.Color(coat.body) },
    uAccent: { value: new THREE.Color(coat.pattern === 'none' ? coat.body : accent) },
    uCream: { value: cream },
    uPatches: { value: coat.pattern === 'patches' ? 1 : 0 },
    uSeed: { value: seed * 7.3 },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRest;
        uniform sampler2D uMask;
        uniform vec3 uBody; uniform vec3 uAccent; uniform vec3 uCream;
        uniform float uPatches; uniform float uSeed;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 painted = texture2D(map, vMapUv).rgb;
        vec3 parts = texture2D(uMask, vMapUv).rgb;
        float whole = max(parts.r + parts.g + parts.b, 0.001);
        parts /= whole;
        vec3 p = vRest * 9.0 + uSeed;
        float blob = sin(p.x * 1.1 + sin(p.y * 1.3) * 1.2) + sin(p.y * 1.2 + sin(p.z * 0.9) * 1.4) + sin(p.z * 1.05 + sin(p.x * 1.2));
        float patchy = smoothstep(0.55, 0.62, blob) * uPatches;
        float shadeBody = clamp(painted.r / 0.956, 0.0, 1.05);
        float shadeAccent = clamp(painted.r / 0.753, 0.0, 1.05);
        vec3 stripe = mix(uAccent * shadeAccent, mix(uBody, uAccent, patchy) * shadeBody, uPatches);
        vec3 coat = parts.r * mix(uBody, uAccent, patchy) * shadeBody + parts.g * stripe + parts.b * uCream * painted.r;
        diffuseColor.rgb = mix(painted, coat, smoothstep(0.35, 0.85, whole));`,
      );
  };
  material.customProgramCacheKey = () => 'cat';
  return material;
}

function crown(): THREE.Mesh {
  const [points, inner, outer] = [5, 0.062, 0.07];
  const shape = new THREE.CylinderGeometry(outer, inner, 0.07, 40, 1, true);
  const place = shape.getAttribute('position');
  for (let i = 0; i < place.count; i++) {
    if (place.getY(i) < 0) continue;
    const around = (Math.atan2(place.getZ(i), place.getX(i)) / (Math.PI * 2) + 1) * points;
    place.setY(i, 0.005 + 0.055 * Math.abs((around % 1) * 2 - 1));
  }
  shape.computeVertexNormals();
  return new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: 0xffd034, metalness: 0.55, roughness: 0.25, side: THREE.DoubleSide, emissive: 0x6b4300 }));
}

function wing(side: number): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.03, 0.14, 0.13, 0.22, 0.27, 0.2);
  shape.bezierCurveTo(0.29, 0.16, 0.26, 0.13, 0.23, 0.12);
  shape.bezierCurveTo(0.25, 0.09, 0.22, 0.06, 0.18, 0.06);
  shape.bezierCurveTo(0.19, 0.03, 0.15, 0, 0.11, 0.01);
  shape.bezierCurveTo(0.08, -0.03, 0.03, -0.03, 0, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 });
  if (side < 0) geometry.rotateY(Math.PI);
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0xb9d8ff, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
}

function sparkles(seed: number, color: number): THREE.Points {
  const rng = makeRng(seed);
  const [spots, phases] = [new Float32Array(42), new Float32Array(14)];
  for (let i = 0; i < 14; i++) {
    const turn = rng() * 6.28;
    const out = range(rng, 0.2, 0.36);
    spots.set([Math.cos(turn) * out, range(rng, 0.08, 0.66), Math.sin(turn) * out], i * 3);
    phases[i] = rng() * 6.28;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: shared.uTime, uViewHeight: shared.uViewHeight, uColor: { value: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.55) } },
    vertexShader: `
      attribute float phase; uniform float uTime; uniform float uViewHeight; varying float vGlow;
      void main() {
        vGlow = pow(max(0.0, sin(uTime * 2.2 + phase)), 3.0);
        vec4 at = modelViewMatrix * vec4(position + vec3(0.0, 0.03 * sin(uTime + phase), 0.0), 1.0);
        gl_Position = projectionMatrix * at;
        gl_PointSize = uViewHeight * 0.11 * vGlow * projectionMatrix[1][1] * 0.5 / max(gl_Position.w, 0.1);
      }`,
    fragmentShader: `
      varying float vGlow; uniform vec3 uColor;
      void main() {
        vec2 p = abs(gl_PointCoord * 2.0 - 1.0);
        float star = smoothstep(1.0, 0.0, pow(p.x, 0.5) + pow(p.y, 0.5));
        gl_FragColor = vec4(uColor, star * vGlow);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Points(geometry, material);
}

export class Cat {
  readonly object = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly wings: THREE.Mesh[] = [];
  private readonly rest = new Map<string, THREE.Matrix4>();
  private readonly model: THREE.Object3D;
  private readonly born: { slot: 'head' | 'back'; object: THREE.Object3D }[] = [];
  private worn: Trinket[] = [];
  private playing: THREE.AnimationAction | null = null;
  private current: CatMove | null = null;
  private after: CatMove = 'idle';

  constructor(coat: CatCoat, id = 'cat', outfit: Outfit = {}) {
    if (!source) throw new Error('loadCats has to finish first');
    const seed = hashText(id) % 997;
    const model = clone(source.scene);
    const material = furMaterial(coat, seed);
    let skin: THREE.SkinnedMesh | null = null;
    model.traverse((part) => {
      if (!(part instanceof THREE.SkinnedMesh)) return;
      part.material = material;
      part.geometry.userData.shared = true;
      part.castShadow = part.receiveShadow = true;
      part.frustumCulled = false;
      skin = part;
    });
    this.model = model;
    this.object.add(model);
    this.object.updateMatrixWorld(true);
    for (const bone of ['Head', 'Spine']) this.rest.set(bone, model.getObjectByName(bone)!.matrixWorld.clone().invert());
    if (coat.crown) this.wear('Head', this.own(crown(), 'head'), 0, 0.5, 0.05, -0.1);
    if (coat.wings) {
      for (const side of [1, -1]) {
        const one = wing(side);
        const holder = new THREE.Group();
        holder.add(one);
        this.wear('Spine', this.own(holder, 'back'), side * 0.05, 0.23, -0.06, -0.35);
        this.wings.push(one);
      }
    }
    this.dress(outfit);
    if (coat.sparkles) this.object.add(sparkles(seed, coat.accent ?? coat.body));
    if (!skin) throw new Error('The cat file has no body');
    this.mixer = new THREE.AnimationMixer(model);
    this.mixer.addEventListener('finished', () => this.play(this.after));
    this.play('idle');
    this.mixer.update((seed % 50) * 0.07);
  }

  private wear(bone: string, thing: THREE.Object3D, x: number, y: number, z: number, tilt = 0): void {
    const spot = new THREE.Matrix4().makeRotationX(tilt).setPosition(x, y, z);
    thing.applyMatrix4(spot.premultiply(this.rest.get(bone)!));
    thing.castShadow = true;
    this.model.getObjectByName(bone)!.add(thing);
  }

  private own<T extends THREE.Object3D>(object: T, slot: 'head' | 'back'): T {
    this.born.push({ slot, object });
    return object;
  }

  dress(outfit: Outfit): void {
    for (const { object } of this.worn) {
      object.removeFromParent();
      object.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      });
    }
    this.worn = FIND_SLOTS.flatMap((slot) => {
      const find = outfit[slot] && findById(outfit[slot]);
      return find ? [makeTrinket(find)] : [];
    });
    for (const { object, bone, at, tilt } of this.worn) this.wear(bone, object, ...at, tilt);
    for (const { slot, object } of this.born) object.visible = !outfit[slot];
  }

  play(move: CatMove, fade = 0.22): void {
    if (this.current === move) return;
    const clip = source!.animations.find((c) => c.name === move);
    if (!clip) throw new Error(`Missing cat move ${move}`);
    const once = HELD.has(move);
    if (!once) this.after = move;
    const next = this.mixer.clipAction(clip).reset();
    next.setLoop(once || move === 'sit' || move === 'sleep' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.play();
    if (this.playing) next.crossFadeFrom(this.playing, fade, false);
    this.playing = next;
    this.current = move;
  }

  get move(): CatMove | null {
    return this.current;
  }

  update(dt: number, speed = 1): void {
    this.mixer.update(dt * speed);
    const flap = 0.25 + 0.3 * Math.sin(shared.uTime.value * 5);
    this.wings.forEach((one, i) => (one.rotation.y = (i ? 1 : -1) * flap));
    for (const { flaps } of this.worn) flaps.forEach((one, i) => (one.rotation.y = (i ? 1 : -1) * flap));
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.object.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      else if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose();
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) (o.material as THREE.Material).dispose();
    });
    this.object.removeFromParent();
  }
}
