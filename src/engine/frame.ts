import type * as THREE from 'three';

export const isShort = (w: number, h: number): boolean => w > h && h <= 520;

export function frame(camera: THREE.PerspectiveCamera | THREE.OrthographicCamera, w: number, h: number, x = 0, y = 0): void {
  const short = isShort(w, h);
  camera.setViewOffset(w, h, short ? -w * 0.21 : x, y, w, h);
  camera.updateProjectionMatrix();
}
