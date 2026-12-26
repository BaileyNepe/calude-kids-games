import * as THREE from 'three';

export const paint = (color: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });

export function solid(shape: THREE.BufferGeometry, material: THREE.Material | number, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(shape, typeof material === 'number' ? paint(material) : material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
export const ball = (r: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 16);
export const tube = (r: number, h: number, top = r): THREE.BufferGeometry => new THREE.CylinderGeometry(top, r, h, 24);
export const turned = (points: readonly (readonly [number, number])[], sides = 32): THREE.BufferGeometry => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);

export function softBox(w: number, h: number, d: number, r = 0.06): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const [x, y] = [w / 2 - r, h / 2 - r];
  shape.absarc(x, y, r, 0, Math.PI / 2, false);
  shape.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false);
  shape.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2, false);
  const bevel = Math.min(r, d / 3) * 0.6;
  return new THREE.ExtrudeGeometry(shape, { depth: d - bevel * 2, bevelSize: 0, bevelThickness: bevel, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, bevel - d / 2);
}
