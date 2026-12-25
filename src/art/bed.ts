import * as THREE from 'three';

export const BED_TOP = 0.3;

export function makeBed(w: number, d: number): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xffd9b0, roughness: 0.8 });
  const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, BED_TOP, d - 0.12), new THREE.MeshStandardMaterial({ color: 0x8a5a44, roughness: 1 }));
  soil.position.y = BED_TOP / 2 - 0.02;
  group.add(soil);
  const board = (wide: number, deep: number, x: number, z: number): void => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(wide, BED_TOP + 0.14, deep), wood);
    plank.position.set(x, BED_TOP / 2, z);
    group.add(plank);
  };
  for (const side of [-1, 1]) {
    board(w + 0.12, 0.12, 0, (side * d) / 2);
    board(0.12, d + 0.12, (side * w) / 2, 0);
  }
  group.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return group;
}
