import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { shared } from '../engine/shared';
import { LOOKS, type Bloom, type Look } from './looks';
import type { Print, PrintName } from './wear';

export type Move =
  | 'idle' | 'talk' | 'walk' | 'jog' | 'run' | 'sit' | 'sit-talk' | 'dance' | 'disco' | 'robot' | 'hop' | 'interact' | 'pick-up' | 'jump-start' | 'jump'
  | 'wave' | 'cheer' | 'think' | 'jump-land' | 'swim' | 'float' | 'fix' | 'drive' | 'push' | 'cast-idle' | 'cast';

const BLOOMS: Record<Bloom, [number, number, number]> = {
  cream: [94, 88, 92], violet: [307, 90, 92], pink: [207, 206, 74], red: [87, 306, 90], yellow: [330, 312, 82],
};
const LEFT_OFF = /Head_Hood|Acc_Pauldron/;
const SKIN_BASE = new THREE.Color().setHSL(27 / 360, 0.37, 0.52, THREE.SRGBColorSpace);

const bodies = new Map<Look['body'], GLTF>();
const pictures = new Map<string, THREE.Texture>();

export async function loadPeople(renderer: THREE.WebGLRenderer): Promise<void> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const textures = new THREE.TextureLoader();
  const names = new Set(LOOKS.flatMap((l) => ['skin-girl', 'skin-boy', 'dye-tunic', 'dye-ranger', 'flowers', `eye-${l.eyes}`]));
  const sharpness = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  await Promise.all([
    ...(['girl', 'boy'] as const).map(async (id) => bodies.set(id, await loader.loadAsync(`${import.meta.env.BASE_URL}art/${id}.glb`))),
    ...[...names].map(async (name) => {
      const picture = await textures.loadAsync(`${import.meta.env.BASE_URL}art/${name}.webp`);
      picture.flipY = false;
      if (!name.startsWith('dye')) picture.colorSpace = THREE.SRGBColorSpace;
      picture.anisotropy = sharpness;
      pictures.set(name, picture);
    }),
  ]);
}

const PRINTS: Record<PrintName, string> = {
  spots: 'ink = 1.0 - smoothstep(0.27, 0.31, length(tile(at / 0.052)));',
  stripes: 'ink = smoothstep(0.46, 0.5, abs(fract(at.y / 0.062) - 0.5) * 2.0);',
  check: 'vec2 c = step(0.5, fract(at / 0.075)); ink = (c.x + c.y) * 0.45;',
  stars: 'vec2 p = tile(at / 0.078); float turn = atan(p.x, p.y); float arm = abs(mod(turn + 0.6283, 1.2566) - 0.6283); ink = 1.0 - smoothstep(0.0, 0.03, length(p) * (cos(arm) + 0.95 * sin(arm)) - 0.27);',
  hearts: 'vec2 p = tile(at / 0.075) * 2.7; p.y -= 0.12; float r = dot(p, p) - 0.5; ink = smoothstep(0.03, -0.03, r * r * r - p.x * p.x * p.y * p.y * p.y);',
  rainbow: 'float band = fract(at.y / 0.42) * 6.0; dyed *= 0.32 + 0.68 * (0.5 + 0.5 * cos(6.2832 * (floor(band) / 6.0 + vec3(0.0, 0.67, 0.34))));',
  glitter: 'vec2 g = floor(at / 0.0075); float h = fract(sin(dot(g, vec2(127.1, 311.7))) * 43758.5453); ink = step(0.72, h) * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 2.4 + h * 90.0), 6.0));',
};

function dye(material: THREE.MeshStandardMaterial, cloth: number, trim: number, print: Print | undefined, unit: number): void {
  const uniforms = {
    uCloth: { value: new THREE.Color(cloth) }, uTrim: { value: new THREE.Color(trim) }, uMetal: { value: new THREE.Color(0xfff0c4) },
    uInk: { value: new THREE.Color(print?.color ?? 0xffffff) }, uUnit: { value: unit }, uTime: shared.uTime,
  };
  material.metalness = 0.35;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (print) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest;\nvarying vec3 vFacing;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;\nvFacing = abs(normal);');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uCloth; uniform vec3 uTrim; uniform vec3 uMetal; uniform vec3 uInk; uniform float uUnit; uniform float uTime;
        ${print ? 'varying vec3 vRest; varying vec3 vFacing;' : ''}
        vec2 tile(vec2 p) { p.x += 0.5 * mod(floor(p.y), 2.0); return fract(p) - 0.5; }`)
      .replace(
        '#include <map_fragment>',
        `vec3 dyeMap = texture2D(map, vMapUv).rgb;
        float weave = smoothstep(0.25, 0.75, dyeMap.g);
        vec3 dyed = uCloth;
        ${print ? `vec3 rest = vRest * uUnit;
        vec2 at = vFacing.y > vFacing.x && vFacing.y > vFacing.z ? rest.xz : vFacing.x > vFacing.z ? rest.zy : rest.xy;
        float ink = 0.0;
        ${PRINTS[print.name]}
        dyed = mix(dyed, uInk, ink);` : ''}
        dyed = mix(mix(uTrim, dyed, weave), uMetal, dyeMap.b);
        float fold = dyeMap.r * 2.0;
        diffuseColor.rgb = dyed * mix(fold, 1.0, 0.25);`,
      );
  };
  material.customProgramCacheKey = () => `dye-${print?.name ?? 'plain'}`;
}

function style(material: THREE.MeshStandardMaterial, tips: number | undefined, tucked: boolean): void {
  const uniforms = { uTips: { value: new THREE.Color(tips ?? 0xffffff).multiplyScalar(2.2) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHang;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHang = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHang;\nuniform vec3 uTips;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${tips === undefined ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv).rgb * uTips, 1.0 - smoothstep(-0.75, -0.1, vHang.y));'}
        ${tucked ? 'if (vHang.z < 0.32) discard;' : ''}`);
  };
  material.customProgramCacheKey = () => `hair-${tips !== undefined}-${tucked}`;
}

const wardrobe = new Map<string, THREE.MeshStandardMaterial>();

function dyed(recipe: unknown[], original: THREE.MeshStandardMaterial, paint: (material: THREE.MeshStandardMaterial) => void): THREE.MeshStandardMaterial {
  const key = JSON.stringify([original.vertexColors, ...recipe]);
  const known = wardrobe.get(key);
  if (known) return known;
  const material = original.clone();
  material.userData.shared = true;
  paint(material);
  wardrobe.set(key, material);
  return material;
}

const YOUNG: Record<Look['body'], { size: number; head: number; chest: number; shoulders: number; hands: number; feet: number }> = {
  girl: { size: 0.87, head: 1.24, chest: 0.95, shoulders: 0.93, hands: 1.02, feet: 0.98 },
  boy: { size: 0.87, head: 1.23, chest: 0.86, shoulders: 0.88, hands: 1.02, feet: 0.96 },
};

function makeYoung(root: THREE.Object3D, body: Look['body']): void {
  const shape = YOUNG[body];
  const bone = (name: string): THREE.Object3D => {
    const found = root.getObjectByName(name);
    if (!found) throw new Error(`Missing bone ${name}`);
    return found;
  };
  bone('spine_02').scale.multiplyScalar(shape.chest);
  bone('neck_01').scale.multiplyScalar(1 / shape.chest);
  bone('Head').scale.multiplyScalar(shape.head);
  for (const side of ['l', 'r']) {
    bone(`upperarm_${side}`).position.multiplyScalar(shape.shoulders);
    bone(`hand_${side}`).scale.multiplyScalar(shape.hands / shape.chest);
    bone(`foot_${side}`).scale.multiplyScalar(shape.feet);
  }
}

export class Person {
  readonly object = new THREE.Group();
  readonly look: Look;
  private readonly mixer: THREE.AnimationMixer;
  private readonly clips: Map<string, THREE.AnimationClip>;
  private readonly head: THREE.Object3D;
  private playing: THREE.AnimationAction | null = null;
  private current: Move | null = null;
  private readonly turn = new THREE.Vector2();
  private readonly headTurn = new THREE.Quaternion();
  readonly gaze = new THREE.Vector2();

  constructor(look: Look) {
    this.look = look;
    const source = bodies.get(look.body);
    if (!source) throw new Error('loadPeople has to finish first');
    const model = clone(source.scene);
    const wanted = (name: string): boolean => {
      if (['head', 'eyes', 'brows'].includes(name)) return true;
      if (name === look.hair) return true;
      if (name === 'Ranger:Head_Hood') return look.hood !== undefined;
      const cut = /Legs|Feet/.test(name) ? (look.legsCut ?? look.outfit) : look.outfit;
      return name.startsWith(`${cut}:`) && !LEFT_OFF.test(name);
    };
    const spare: THREE.Object3D[] = [];
    model.traverse((object) => {
      if (!(object instanceof THREE.SkinnedMesh)) return;
      const part = [object, object.parent!].map((o) => String(o.userData.name ?? o.name)).find((n) => /^(head|eyes|brows|Hair_|Peasant|Ranger)/.test(n)) ?? '';
      if (!wanted(part)) {
        spare.push(object);
        return;
      }
      object.material = this.dress(object.material as THREE.MeshStandardMaterial, part, new THREE.Vector3().setFromMatrixScale(object.skeleton.boneInverses[0]!).x);
      object.castShadow = object.receiveShadow = true;
      object.frustumCulled = false;
    });
    for (const object of spare) object.removeFromParent();
    makeYoung(model, look.body);
    this.object.add(model);
    this.object.scale.setScalar(YOUNG[look.body].size);
    this.head = model.getObjectByName('Head')!;
    if (look.crown) this.wearCrown(look.crown);
    else if (look.bloom && !look.hood) this.flower(look.bloom, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.25, 0.75, 0.2)).setPosition(look.hair === 'Hair_Buns' ? 0.086 : 0.094, 0.166, 0.052));
    this.mixer = new THREE.AnimationMixer(model);
    this.clips = new Map(source.animations.map((c) => [c.name, c]));
    this.play('idle');
    this.mixer.update(LOOKS.findIndex((l) => l.id === look.id) * 0.71);
    this.headTurn.copy(this.head.quaternion);
  }

  private dress(original: THREE.MeshStandardMaterial, part: string, unit: number): THREE.MeshStandardMaterial {
    const { look } = this;
    if (/Superhero|Regular/.test(original.name)) {
      return dyed([original.name, look.skin], original, (material) => {
        material.map = pictures.get(original.name.includes('Female') ? 'skin-girl' : 'skin-boy')!;
        const tone = new THREE.Color(look.skin);
        material.color.setRGB(tone.r / SKIN_BASE.r, tone.g / SKIN_BASE.g, tone.b / SKIN_BASE.b);
        material.roughness = 0.75;
        material.roughnessMap = null;
      });
    }
    if (/Eye/.test(original.name)) {
      return dyed([original.name, look.eyes], original, (material) => {
        material.map = pictures.get(`eye-${look.eyes}`)!;
        material.color.setScalar(1.35);
        material.roughness = 0.2;
      });
    }
    if (/Hair/.test(original.name)) {
      const loose = part.startsWith('Hair');
      const tips = loose ? look.hairTips : undefined;
      const tucked = loose && look.hood !== undefined;
      return dyed([original.name, look.hairColor, tips, tucked], original, (material) => {
        material.color.set(look.hairColor).multiplyScalar(2.2);
        material.side = THREE.DoubleSide;
        material.roughness = 0.55;
        if (tips !== undefined || tucked) style(material, tips, tucked);
      });
    }
    const [cloth, trim, print] = /Legs/.test(part) ? [look.legs, look.legs, look.legsPrint] : /Feet/.test(part) ? [look.bootTrim ?? look.trim, look.boots, look.bootsPrint] : /Hood/.test(part) && look.hood ? [look.hood.color, look.hood.trim, undefined] : [look.top, look.trim, look.topPrint];
    return dyed([part, original.name, cloth, trim, print, unit], original, (material) => {
      material.map = pictures.get(part.startsWith('Peasant') ? 'dye-tunic' : 'dye-ranger')!;
      dye(material, cloth, trim, print, unit);
    });
  }

  private wearCrown(blooms: Bloom[]): void {
    const count = 15;
    for (let i = 0; i < count; i++) {
      const turn = (i / count) * Math.PI * 2;
      const place = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.45, turn, i * 0.9, 'YXZ'));
      this.flower(blooms[i % blooms.length]!, place.setPosition(Math.sin(turn) * 0.103, 0.186 + Math.cos(turn) * 0.012, 0.004 + Math.cos(turn) * 0.118));
    }
  }

  private flower(bloom: Bloom, spot: THREE.Matrix4): void {
    const skinned = this.object.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh;
    const at = skinned.skeleton.bones.indexOf(this.head as THREE.Bone);
    const upright = new THREE.Matrix4().extractRotation(skinned.skeleton.boneInverses[at]!);
    const [cx, cy, r] = BLOOMS[bloom];
    const size = 0.039;
    const geometry = new THREE.CircleGeometry(size, 20);
    const place = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < place.count; i++) {
      const x = place.getX(i) / size;
      const y = place.getY(i) / size;
      uv.setXY(i, (cx + x * r) / 400, (cy - y * r) / 400);
      place.setZ(i, 0.012 * (x * x + y * y));
    }
    geometry.computeVertexNormals();
    const petals = dyed(['petals'], new THREE.MeshStandardMaterial({ alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }), (material) => (material.map = pictures.get('flowers')!));
    const flower = new THREE.Mesh(geometry, petals);
    flower.applyMatrix4(spot.premultiply(upright));
    flower.castShadow = true;
    this.head.add(flower);
  }

  play(move: Move, fade = 0.25, once = false): void {
    if (this.current === move) return;
    const clip = this.clips.get(move);
    if (!clip) throw new Error(`Missing move ${move}`);
    const next = this.mixer.clipAction(clip).reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.play();
    if (this.playing) next.crossFadeFrom(this.playing, fade, false);
    this.playing = next;
    this.current = move;
  }

  update(dt: number): void {
    this.head.quaternion.copy(this.headTurn);
    this.mixer.update(dt);
    this.headTurn.copy(this.head.quaternion);
    this.turn.lerp(this.gaze, 1 - Math.exp(-6 * dt));
    this.head.rotateY(this.turn.x);
    this.head.rotateX(this.turn.y);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.object.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      else if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.object.removeFromParent();
  }
}
