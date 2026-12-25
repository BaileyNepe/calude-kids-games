import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export type Species = 'dolphin' | 'whale' | 'shark' | 'ray' | 'reef' | 'tang' | 'clown';
export type Paint = Record<string, number>;

export const PAINTS: Record<Species, Paint[]> = {
  dolphin: [{ Top: 0x5fb4f5, Bottom: 0xffffff }, { Top: 0xff9ccb, Bottom: 0xfff0f6 }],
  whale: [{ Top: 0x6f7df2, Bottom: 0xffe6a8 }],
  shark: [{ Top: 0x35b6c9, Bottom: 0xffffff }],
  ray: [{ Top: 0x9a7bf0, Bottom: 0xffffff }, { Top: 0x2f8ff0, Bottom: 0xffffff }],
  reef: [{ Top: 0xff7a6b, Bottom: 0xfff2dc, Fins: 0xffcf4d }, { Top: 0xff8fc4, Bottom: 0xffffff, Fins: 0xb48bf0 }, { Top: 0x2fcfb4, Bottom: 0xf4ffe8, Fins: 0xffa24d }],
  tang: [{ Body: 0x2f6bff, Front: 0x7fd0ff, Fins: 0xffd84a }, { Body: 0xffc52e, Front: 0xffe88f, Fins: 0xff7fb0 }, { Body: 0xa86bf5, Front: 0xff9ccb, Fins: 0x5fe0d8 }],
  clown: [{ Body: 0xff7a2f, Stripes: 0xffffff, Outline: 0x3a2b4a }, { Body: 0xff5f9a, Stripes: 0xffffff, Outline: 0x5a2f6a }],
};

const models = new Map<string, THREE.Object3D>();
let swims: THREE.AnimationClip[] = [];

export async function loadFish(): Promise<void> {
  const file = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}art/fish.glb`);
  for (const child of file.scene.children) models.set(child.name, child);
  swims = file.animations;
}

export class Fish {
  readonly object: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly materials = new Map<string, THREE.MeshStandardMaterial>();

  constructor(species: Species, paint: Paint, size: number, start = 0) {
    const source = models.get(species);
    const swim = swims.find((clip) => clip.name === `${species}-swim`);
    if (!source || !swim) throw new Error(`No fish model called ${species}`);
    this.object = new THREE.Group();
    const model = clone(source);
    model.scale.multiplyScalar(size);
    this.object.add(model);
    model.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      part.material = this.color(part.material as THREE.MeshStandardMaterial, paint);
      part.castShadow = true;
      part.frustumCulled = false;
    });
    this.mixer = new THREE.AnimationMixer(model);
    this.mixer.clipAction(swim).play();
    this.mixer.update(start);
  }

  private color(original: THREE.MeshStandardMaterial, paint: Paint): THREE.MeshStandardMaterial {
    const name = original.name.replace(/\.\d+$/, '');
    const known = this.materials.get(name);
    if (known) return known;
    const material = original.clone();
    material.metalness = 0;
    if (paint[name] !== undefined) {
      material.color.set(paint[name]);
      material.roughness = 0.5;
    }
    this.materials.set(name, material);
    return material;
  }

  update(dt: number, speed = 1): void {
    this.mixer.update(dt * speed);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    for (const material of this.materials.values()) material.dispose();
  }
}
