import * as THREE from 'three';
import { ball, paint, solid, tube, turned } from './shape';

export interface Rocket {
  object: THREE.Group;
  flame: THREE.Group;
}

export function makeRocket(): Rocket {
  const object = new THREE.Group();
  const [white, red, blue, glass, metal] = [paint(0xfdfbff, { roughness: 0.35 }), paint(0xff5470, { roughness: 0.35 }), paint(0x5b7cff, { roughness: 0.35 }), paint(0x9fe8ff, { roughness: 0.1, emissive: 0x4fc4ff, emissiveIntensity: 0.35 }), paint(0xb9b4d8, { roughness: 0.35, metalness: 0.3 })];
  object.add(
    solid(turned([[0, 0.35], [0.42, 0.35], [0.56, 0.7], [0.66, 1.3], [0.66, 1.9], [0.58, 2.5], [0.47, 2.95]]), white),
    solid(turned([[0.47, 2.95], [0.36, 3.3], [0.2, 3.62], [0.06, 3.8], [0, 3.82]]), red),
    solid(turned([[0.665, 1.18], [0.69, 1.2], [0.69, 1.36], [0.665, 1.38]]), red),
    solid(turned([[0.2, 0.36], [0.24, 0.3], [0.4, 0.08], [0.34, 0.08], [0.18, 0.3]]), metal),
    solid(ball(0.07), metal, 0, 3.88, 0),
  );
  const port = solid(new THREE.TorusGeometry(0.24, 0.055, 14, 36), blue, 0, 2.15, 0.6);
  const pane = solid(ball(0.23), glass, 0, 2.15, 0.55);
  pane.scale.z = 0.45;
  object.add(port, pane);
  const fin = new THREE.Shape();
  fin.moveTo(0, 1.25);
  fin.bezierCurveTo(0.25, 1.15, 0.55, 0.8, 0.56, 0.02);
  fin.bezierCurveTo(0.42, 0.26, 0.2, 0.42, 0, 0.45);
  const blade = new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.04);
  for (let i = 0; i < 4; i++) {
    const one = solid(blade, red);
    one.rotation.y = (i / 4) * Math.PI * 2 + Math.PI / 4;
    one.position.set(Math.cos(one.rotation.y) * 0.5, 0, -Math.sin(one.rotation.y) * 0.5);
    object.add(one);
  }
  const flame = new THREE.Group();
  const glow = (color: number, r: number, long: number): void => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, long, 20).rotateX(Math.PI).translate(0, -long / 2, 0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, fog: false }));
    flame.add(cone);
  };
  glow(0xff8a3a, 0.34, 1.5);
  glow(0xffd84a, 0.24, 1.05);
  glow(0xffffff, 0.13, 0.6);
  flame.position.y = 0.14;
  flame.visible = false;
  object.add(flame);
  return { object, flame };
}

export function makePad(): THREE.Group {
  const group = new THREE.Group();
  const [deck, stripe, metal, red] = [paint(0xc9c4e6), paint(0xffcf4a), paint(0x8f88b8, { metalness: 0.2, roughness: 0.5 }), paint(0xff5470)];
  group.add(solid(tube(1.7, 0.22, 1.6), deck, 0, 0.11, 0));
  const ring = solid(new THREE.TorusGeometry(1.28, 0.05, 8, 48).rotateX(Math.PI / 2), stripe, 0, 0.23, 0);
  group.add(ring);
  for (const x of [-1.42, -1.02]) for (const z of [-0.2, 0.2]) group.add(solid(tube(0.05, 3.4), metal, x, 1.8, z - 0.75));
  for (let i = 0; i < 6; i++) {
    group.add(solid(new THREE.BoxGeometry(0.5, 0.05, 0.5), metal, -1.22, 0.55 + i * 0.58, -0.75));
    const brace = solid(new THREE.BoxGeometry(0.04, 0.72, 0.04), metal, -1.22, 0.84 + i * 0.52, -0.55);
    brace.rotation.z = i % 2 ? 0.62 : -0.62;
    group.add(brace);
  }
  group.add(solid(new THREE.BoxGeometry(0.75, 0.1, 0.22), red, -0.85, 2.95, -0.6), solid(ball(0.1), 0xffe066, -1.22, 3.62, -0.75));
  return group;
}
