import * as THREE from 'three';
import { shared } from './shared';

export interface World {
  scene: THREE.Scene;
  camera: THREE.Camera;
  update(dt: number, time: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private world: World | null = null;
  private last = 0;
  private time = 0;
  private ratio = Math.min(window.devicePixelRatio || 1, 2);
  private slowFrames = 0;
  private fastFrames = 0;
  paused = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  get current(): World | null {
    return this.world;
  }

  show(world: World): void {
    const old = this.world;
    this.world = world;
    this.resize();
    this.renderer.compile(world.scene, world.camera);
    old?.dispose();
    this.last = performance.now();
  }

  private resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    shared.uViewHeight.value = h;
    this.world?.resize(w, h);
  }

  step(dt: number): void {
    this.time += dt;
    shared.uTime.value = this.time;
    if (!this.world) return;
    this.world.update(dt, this.time);
    this.renderer.render(this.world.scene, this.world.camera);
  }

  private frame(now: number): void {
    const raw = Math.max(0, now - this.last) / 1000;
    this.last = now;
    if (this.paused) return;
    this.tuneResolution(raw);
    this.step(Math.min(raw, 0.05));
  }

  private tuneResolution(raw: number): void {
    if (raw > 0.25) return;
    this.slowFrames = raw > 0.024 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    this.fastFrames = raw < 0.0175 ? this.fastFrames + 1 : 0;
    const top = Math.min(window.devicePixelRatio || 1, 2);
    if (this.slowFrames > 45 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.25);
      this.slowFrames = 0;
      this.resize();
    } else if (this.fastFrames > 900 && this.ratio < top) {
      this.ratio = Math.min(top, this.ratio + 0.25);
      this.fastFrames = 0;
      this.resize();
    }
  }
}

export function disposeScene(scene: THREE.Object3D): void {
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData.shared) mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) if (!material.userData.shared) material.dispose();
    if (object instanceof THREE.SkinnedMesh) object.skeleton.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
  });
}
