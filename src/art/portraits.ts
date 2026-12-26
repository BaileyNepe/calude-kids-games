import * as THREE from 'three';
import { disposeScene } from '../engine/stage';
import type { Cat as CatCard } from '../save/cats';
import type { Find } from '../save/finds';
import { Cat } from './cat';
import type { Look } from './looks';
import { Person } from './people';
import { makeTrinket } from './trinkets';
import { dressed, type Slot, type WearItem } from './wear';

const SIZE = 176;
const done = new Map<string, string>();
const waiting = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();
let studio: { scene: THREE.Scene; camera: THREE.PerspectiveCamera; target: THREE.WebGLRenderTarget } | null = null;

function setUp(): NonNullable<typeof studio> {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffe6ef, 2.7));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 20);
  studio = { scene, camera, target: new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, samples: 4 }) };
  return studio;
}

interface Model {
  object: THREE.Object3D;
  update(dt: number): void;
  dispose(): void;
}

export interface Shot {
  key: string;
  size?: number;
  from: [number, number, number];
  to: [number, number, number];
  make(): Model;
}

const bright = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function take(renderer: THREE.WebGLRenderer, shot: Shot): string {
  const { scene, camera, target } = studio ?? setUp();
  const { size = SIZE } = shot;
  target.setSize(size, size);
  camera.position.set(...shot.from);
  camera.lookAt(...shot.to);
  const model = shot.make();
  model.update(0.4);
  scene.add(model.object);
  const clear = renderer.getClearAlpha();
  const before = renderer.getRenderTarget();
  const shadows = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearAlpha(0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  const raw = new Uint16Array(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, raw);
  renderer.setRenderTarget(before);
  renderer.setClearAlpha(clear);
  renderer.shadowMap.autoUpdate = shadows;
  model.object.removeFromParent();
  model.dispose();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = pen.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const from = ((size - 1 - y) * size + x) * 4;
      const to = (y * size + x) * 4;
      const alpha = THREE.DataUtils.fromHalfFloat(raw[from + 3]!);
      if (alpha === 0) continue;
      for (let k = 0; k < 3; k++) image.data[to + k] = 255 * bright(THREE.DataUtils.fromHalfFloat(raw[from + k]!) / alpha);
      image.data[to + 3] = 255 * alpha;
    }
  }
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

export const portraitNow = (key: string): string | undefined => done.get(key);

export type View = 'front' | 'back';
const VIEWS: Record<View, Pick<Shot, 'from' | 'to'>> = {
  front: { from: [0.5, 0.55, 1.9], to: [0, 0.305, 0] },
  back: { from: [1.75, 1.25, -1.55], to: [0, 0.38, -0.03] },
};

export const catShot = (card: CatCard, size = SIZE, view: View = 'front'): Shot => ({
  key: `${card.id}@${size}${view}${Object.values(card.outfit ?? {}).map((id) => `+${id}`).join('')}`,
  size,
  ...VIEWS[view],
  make: () => new Cat(card.look, card.id, card.outfit),
});

export const findShot = (find: Find): Shot => ({
  key: `find-${find.id}`,
  from: [0.9, 0.75, 2.4],
  to: [0, 0, 0],
  make: () => {
    const { object } = makeTrinket(find);
    const box = new THREE.Box3().setFromObject(object);
    const scale = 0.86 / box.getBoundingSphere(new THREE.Sphere()).radius / 2;
    object.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
    object.scale.setScalar(scale);
    const holder = new THREE.Group();
    holder.add(object);
    return { object: holder, update: () => undefined, dispose: () => disposeScene(holder) };
  },
});

const FRAMES: Record<Slot, { y: number; far: number }> = {
  top: { y: 1.02, far: 2.05 },
  legs: { y: 0.56, far: 1.85 },
  shoes: { y: 0.2, far: 1.25 },
  head: { y: 1.38, far: 1.25 },
  hair: { y: 1.34, far: 1.35 },
};

export function wearShot(look: Look, item: WearItem | null, slot: Slot): Shot {
  const { y, far } = FRAMES[slot];
  return { key: `${look.id}-${item?.id ?? slot}`, from: [far * 0.34, y + 0.12, far], to: [0, y, 0], make: () => new Person(item ? dressed(look, { [slot]: item.id }) : look) };
}

export function portrait(renderer: THREE.WebGLRenderer, shot: Shot): Promise<string> {
  const ready = done.get(shot.key);
  if (ready) return Promise.resolve(ready);
  const already = waiting.get(shot.key);
  if (already) return already;
  const job = queue.then(() => new Promise<string>((resolve) => requestAnimationFrame(() => {
    const url = take(renderer, shot);
    done.set(shot.key, url);
    resolve(url);
  })));
  queue = job;
  waiting.set(shot.key, job);
  return job;
}
