import * as THREE from 'three';
import { assemble } from './places';
import { ball, box, paint, softBox, solid, tube } from './shape';

export const SWEET_COLORS = { pink: 0xff6fb0, mint: 0x4fd6b8, lemon: 0xffd83a, violet: 0xb07bff } as const;
export type SweetColor = keyof typeof SWEET_COLORS;

const twist = new THREE.ConeGeometry(0.075, 0.11, 10).rotateZ(Math.PI / 2);
const middle = new THREE.SphereGeometry(0.1, 18, 12);
for (const shape of [twist, middle]) shape.userData.shared = true;
const coats = new Map<string, THREE.MeshStandardMaterial>();

const coat = (color: number): THREE.MeshStandardMaterial => {
  const key = `${color}`;
  const made = coats.get(key) ?? paint(color, { roughness: 0.25 });
  made.userData.shared = true;
  coats.set(key, made);
  return made;
};

export function makeSweet(color: SweetColor): THREE.Group {
  const group = new THREE.Group();
  const [shell, wrap] = [coat(SWEET_COLORS[color]), coat(0xffffff)];
  group.add(solid(middle, shell));
  for (const side of [-1, 1]) {
    const end = solid(twist, wrap, side * 0.135, 0, 0);
    if (side > 0) end.rotation.y = Math.PI;
    group.add(end);
  }
  return group;
}

function stripes(a: number, b: number, count: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d')!;
  const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
  pen.fillStyle = css(a);
  pen.fillRect(0, 0, 128, 128);
  pen.fillStyle = css(b);
  const wide = 128 / count;
  for (let i = -count; i < count * 2; i += 2) {
    pen.beginPath();
    pen.moveTo(i * wide, 0);
    pen.lineTo((i + 1) * wide, 0);
    pen.lineTo((i + 1) * wide + 128, 128);
    pen.lineTo(i * wide + 128, 128);
    pen.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

export function makeFactory(): THREE.Group {
  const group = new THREE.Group();
  const [wall, roof, mint, dark, glow] = [paint(0xffd9ec), paint(0xff6fb0, { roughness: 0.4 }), paint(0x6fe0cf, { roughness: 0.4 }), paint(0x7a4f8f), paint(0xfff2a8, { emissive: 0xffd24a, emissiveIntensity: 0.6 })];
  group.add(solid(box(3.8, 1.9, 2.2), wall, 0, 0.95, -0.3), solid(box(4, 0.16, 2.4), roof, 0, 1.96, -0.3));
  for (let i = 0; i < 9; i++) {
    const drip = solid(ball(0.24), roof, -1.8 + i * 0.45, 1.88, 0.86);
    drip.scale.set(1, i % 2 ? 1.5 : 0.9, 0.5);
    group.add(drip);
  }
  const cane = paint(0xffffff, { map: stripes(0xffffff, 0xff5f8f, 4), roughness: 0.35 });
  const cane2 = paint(0xffffff, { map: stripes(0xffffff, 0x4fd6b8, 4), roughness: 0.35 });
  group.add(solid(tube(0.27, 1.7), cane, -1.2, 2.8, -0.7), solid(tube(0.27, 1.2), cane2, -0.4, 2.55, -0.7), solid(tube(0.33, 0.12), roof, -1.2, 3.68, -0.7), solid(tube(0.33, 0.12), mint, -0.4, 3.18, -0.7));
  for (const x of [-1.25, 1.25]) group.add(solid(softBox(0.62, 0.62, 0.08, 0.2), glow, x, 1.15, 0.81), solid(softBox(0.76, 0.76, 0.05, 0.24), mint, x, 1.15, 0.8));
  group.add(solid(softBox(0.9, 1.3, 0.1, 0.3), dark, 0, 0.62, 0.8), solid(softBox(1.06, 1.42, 0.06, 0.34), mint, 0, 0.68, 0.79));
  const swirl = solid(new THREE.TorusGeometry(0.33, 0.19, 16, 36), 0xff5f9f, 1.25, 2.75, -0.2);
  group.add(swirl, solid(ball(0.26), 0xffffff, 1.25, 2.75, -0.2), solid(tube(0.06, 0.7), 0xffffff, 1.25, 2.2, -0.2));
  group.add(assemble([{ name: 'Barrel', x: 2.15, z: 0.55, size: 0.75, dye: { wood: 0xffc4e0 }, lift: 1.4 }, { name: 'Crate_Wooden', x: -2.1, z: 0.6, size: 0.7, turn: 0.3 }]));
  return group;
}
