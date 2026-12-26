import * as THREE from 'three';
import type { Charm, Find, FindSlot, Model } from '../save/finds';
import { ball, paint, softBox, solid, tube, turned } from './shape';

export interface Trinket {
  object: THREE.Group;
  bone: 'Head' | 'Spine';
  at: readonly [x: number, y: number, z: number];
  tilt: number;
  flaps: THREE.Object3D[];
}

const ANCHORS: Record<FindSlot, Pick<Trinket, 'bone' | 'at' | 'tilt'>> = {
  head: { bone: 'Head', at: [0, 0.482, 0.065], tilt: -0.06 },
  face: { bone: 'Head', at: [0, 0.318, 0.218], tilt: 0 },
  neck: { bone: 'Spine', at: [0, 0.172, 0.05], tilt: 0.16 },
  back: { bone: 'Spine', at: [0, 0.222, -0.05], tilt: 0 },
};
const RING = 0.118;

type Part = THREE.Object3D;
type Path = readonly (readonly [number, number])[];

const shiny = (color: number, glow = 0): THREE.MeshStandardMaterial => paint(color, { roughness: 0.25, ...(glow && { emissive: glow, emissiveIntensity: 0.5 }) });
const gold = (color: number): THREE.MeshStandardMaterial => paint(color, { metalness: 0.45, roughness: 0.28, emissive: color, emissiveIntensity: 0.12 });
const glassy = (color: number, opacity: number): THREE.MeshStandardMaterial => paint(color, { roughness: 0.08, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
const put = <T extends Part>(part: T, x: number, y: number, z: number): T => (part.position.set(x, y, z), part);
const turnedBy = <T extends Part>(part: T, x: number, y = 0, z = 0): T => (part.rotation.set(x, y, z), part);
const squash = <T extends Part>(part: T, x: number, y: number, z: number): T => (part.scale.set(x, y, z), part);
const hoop = (r: number, thick: number, material: THREE.Material): THREE.Mesh => solid(new THREE.TorusGeometry(r, thick, 12, 44).rotateX(Math.PI / 2), material);
const slab = (shape: THREE.Shape, depth: number, material: THREE.Material): THREE.Mesh => solid(new THREE.ExtrudeGeometry(shape, { depth, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 16 }), material);
const outline = (path: Path): THREE.Shape => new THREE.Shape(new THREE.SplineCurve(path.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48));
const around = <T>(count: number, make: (turn: number, i: number) => T): T[] => Array.from({ length: count }, (_, i) => make((i / count) * Math.PI * 2, i));

function starShape(r: number, inner = 0.48, points = 5): THREE.Shape {
  return new THREE.Shape(around(points * 2, (t, i) => new THREE.Vector2(Math.sin(t) * r * (i % 2 ? inner : 1), Math.cos(t) * r * (i % 2 ? inner : 1))));
}

function heartShape(r: number): THREE.Shape {
  return new THREE.Shape(around(40, (t) => new THREE.Vector2((r * 16 * Math.sin(t) ** 3) / 16, (r * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 15)));
}

const sunShape = (r: number): THREE.Shape => outline([[-r, 0.42 * r], [-0.3 * r, 0.62 * r], [0.75 * r, 0.6 * r], [1.05 * r, 0.3 * r], [0.7 * r, -0.62 * r], [-0.2 * r, -0.75 * r], [-0.85 * r, -0.3 * r], [-r, 0.42 * r]]);
const roundShape = (r: number): THREE.Shape => new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2, false);

function flower(petal: number, middle: number, size: number): THREE.Group {
  const group = new THREE.Group();
  const coat = paint(petal, { roughness: 0.6 });
  for (const one of around(5, (t) => squash(put(solid(ball(size * 0.42), coat), Math.cos(t) * size * 0.52, 0, Math.sin(t) * size * 0.52), 1, 0.45, 1))) group.add(one);
  group.add(put(solid(ball(size * 0.3), middle), 0, size * 0.14, 0));
  return group;
}

function charm(kind: Charm, color: number): Part {
  const group = new THREE.Group();
  switch (kind) {
    case 'shell': {
      const coat = shiny(color);
      for (let i = -2; i <= 2; i++) group.add(turnedBy(put(squash(solid(ball(0.03), coat), 0.42, 1.15, 0.5), Math.sin(i * 0.42) * 0.022, Math.cos(i * 0.42) * 0.004, 0), 0, 0, -i * 0.42));
      return group;
    }
    case 'acorn':
      group.add(squash(solid(ball(0.026), shiny(color)), 1, 1.2, 1), put(squash(solid(ball(0.03), 0x8a5a34), 1, 0.55, 1), 0, 0.018, 0), put(solid(tube(0.005, 0.02), 0x8a5a34), 0, 0.04, 0));
      return group;
    case 'gem':
      group.add(squash(solid(new THREE.OctahedronGeometry(0.034), paint(color, { roughness: 0.1, emissive: color, emissiveIntensity: 0.35, flatShading: true })), 0.85, 1.1, 0.6));
      return group;
    case 'moon': {
      const moon = new THREE.Shape().absarc(0, 0, 0.034, 0.7, Math.PI * 2 - 0.7, false);
      moon.absarc(0.016, 0, 0.025, Math.PI * 2 - 1, 1, true);
      group.add(put(slab(moon, 0.01, gold(color)), 0, 0, -0.005));
      return group;
    }
    case 'spark':
      group.add(solid(ball(0.024), paint(color, { emissive: color, emissiveIntensity: 1.1 })), solid(ball(0.036), glassy(color, 0.35)));
      return group;
  }
}

function lenses(kind: Extract<Model, { kind: 'glasses' }>['lens'], frame: number, glass: number): Part[] {
  const coat = shiny(frame);
  const pane = kind === 'sun' ? paint(glass, { roughness: 0.12, transparent: true, opacity: 0.86 }) : glassy(glass, 0.4);
  const make = { round: roundShape, star: (r: number) => starShape(r * 1.4, 0.56), heart: (r: number) => heartShape(r * 1.12), sun: (r: number) => sunShape(r * 1.08) }[kind];
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    const rim = make(0.064);
    rim.holes.push(new THREE.Path(make(0.05).getPoints(40)));
    const eye = new THREE.Group();
    eye.add(slab(rim, 0.008, coat), put(new THREE.Mesh(new THREE.ShapeGeometry(make(0.052), 20), pane), 0, 0, 0.004));
    eye.scale.x = side;
    parts.push(turnedBy(put(eye, side * 0.082, 0, 0.002), 0, side * 0.3));
    const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 0.14, 0.012, -0.012), new THREE.Vector3(side * 0.19, 0.02, -0.05), new THREE.Vector3(side * 0.2, 0.03, -0.14)]);
    parts.push(solid(new THREE.TubeGeometry(arm, 14, 0.005, 6), coat));
  }
  parts.push(turnedBy(put(solid(tube(0.0055, 0.045), coat), 0, 0.008, 0.02), 0, 0, Math.PI / 2));
  return parts;
}

function strap(color: number, y: number, thick = 0.011): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(around(24, (t) => new THREE.Vector3(Math.sin(t) * 0.183, y, -0.138 + Math.cos(t) * 0.137)), true);
  return squash(solid(new THREE.TubeGeometry(curve, 60, thick, 8, true), color), 1, 1, 1);
}

const WINGS: Record<Extract<Model, { kind: 'wings' }>['cut'], { shapes: Path[]; clear: number; inside: number }> = {
  butterfly: { shapes: [[[0, 0.02], [0.05, 0.16], [0.16, 0.24], [0.25, 0.2], [0.24, 0.1], [0.14, 0.03], [0, 0.02]], [[0, 0.02], [0.12, 0.02], [0.2, -0.03], [0.18, -0.1], [0.09, -0.1], [0.02, -0.04], [0, 0.02]]], clear: 1, inside: 0.62 },
  feather: { shapes: [[[0, 0.03], [0.07, 0.16], [0.2, 0.24], [0.3, 0.2], [0.27, 0.12], [0.24, 0.07], [0.19, 0.02], [0.12, -0.02], [0.04, -0.03], [0, 0.03]]], clear: 1, inside: 0.66 },
  dragon: { shapes: [[[0, 0.03], [0.08, 0.17], [0.2, 0.27], [0.31, 0.16], [0.24, 0.12], [0.2, 0.05], [0.14, 0.06], [0.1, -0.02], [0.05, 0.01], [0, 0.03]]], clear: 1, inside: 0.72 },
  fairy: { shapes: [[[0, 0.02], [0.04, 0.17], [0.13, 0.29], [0.2, 0.28], [0.17, 0.16], [0.08, 0.05], [0, 0.02]], [[0, 0.01], [0.1, 0.05], [0.19, 0.05], [0.2, -0.01], [0.11, -0.05], [0, 0.01]]], clear: 0.72, inside: 0.55 },
};

function wings({ cut, inner, outer }: Extract<Model, { kind: 'wings' }>, flaps: THREE.Object3D[]): Part[] {
  const { shapes, clear, inside } = WINGS[cut];
  const coat = (color: number): THREE.MeshStandardMaterial => paint(color, { roughness: 0.4, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.14, ...(clear < 1 && { transparent: true, opacity: clear, depthWrite: false }) });
  return [1, -1].map((side) => {
    const wing = new THREE.Group();
    for (const path of shapes) {
      wing.add(slab(outline(path), 0.006, coat(outer)));
      const small = path.map(([x, y]) => [x * inside + 0.018, y * inside + 0.012] as const);
      wing.add(put(slab(outline(small), 0.012, coat(inner)), 0, 0, -0.003));
    }
    wing.scale.x = side;
    const root = put(new THREE.Group(), side * 0.045, 0.008, -0.01);
    const hinge = new THREE.Group();
    hinge.add(wing);
    flaps.push(hinge);
    root.add(hinge);
    return turnedBy(root, -0.35);
  });
}

function cape(colors: number[]): Part[] {
  const [rows, across] = [16, 10];
  return colors.map((color, band) => {
    const spots: number[] = [];
    const faces: number[] = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= across; j++) {
      const back = i / rows;
      const side = (((band + j / across) / colors.length) * 2 - 1) * (1.15 + back * 0.35);
      const r = 0.126 + back * 0.045 + 0.007 * Math.sin(side * 7) * back;
      spots.push(Math.sin(side) * r, -0.082 + Math.cos(side) * (r - 0.012), 0.1 - back * 0.27);
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
      const a = i * (across + 1) + j;
      faces.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    shape.setIndex(faces);
    shape.computeVertexNormals();
    return solid(shape, paint(color, { side: THREE.DoubleSide, roughness: 0.6 }));
  });
}

function parts(model: Model, flaps: THREE.Object3D[]): Part[] {
  switch (model.kind) {
    case 'flowers':
      return [
        put(hoop(0.082, 0.011, paint(model.leaf)), 0, 0.012, 0),
        ...around(9, (t, i) => turnedBy(put(flower(model.petals[i % model.petals.length]!, 0xffc83a, 0.044), Math.sin(t) * 0.086, 0.022, Math.cos(t) * 0.086), 0.5 * Math.cos(t), 0, -0.5 * Math.sin(t))),
      ];
    case 'brim': {
      const { crown, band, wide, tall, curl = 0 } = model;
      const coat = paint(crown, { side: THREE.DoubleSide });
      const brim = turned([[0.06, 0.008], [wide * 0.75, 0.002], [wide, 0.006 + curl], [wide - 0.004, 0.014 + curl], [wide * 0.72, 0.012], [0.06, 0.018]], 48);
      if (curl) {
        const place = brim.getAttribute('position');
        for (let i = 0; i < place.count; i++) {
          const [x, z] = [place.getX(i), place.getZ(i)];
          const out = Math.max(0, Math.hypot(x, z) - 0.08) / (wide - 0.08);
          place.setY(i, 0.006 + (x * x) / (x * x + z * z + 1e-6) * curl * 1.7 * out * out - 0.012 * out);
        }
        brim.computeVertexNormals();
      }
      return [solid(brim, coat), solid(turned([[0.078, 0.008], [0.075, tall * 0.7], [0.062, tall], [0.03, tall + 0.012], [0, tall + (curl ? 0.002 : 0.014)]], 36), coat), put(solid(tube(0.081, 0.022, 0.079), band), 0, 0.024, 0)];
    }
    case 'toadstool':
      return [
        solid(turned([[0, 0.01], [0.12, 0.006], [0.138, 0.024], [0.128, 0.062], [0.085, 0.108], [0.035, 0.128], [0, 0.131]], 40), shiny(model.cap)),
        ...[[0, 0.128, 0, 0.026], ...around(5, (t) => [Math.sin(t) * 0.098, 0.088, Math.cos(t) * 0.098, 0.02]), ...around(6, (t) => [Math.sin(t + 0.5) * 0.13, 0.044, Math.cos(t + 0.5) * 0.13, 0.013])].map(([x, y, z, r]) => put(solid(ball(r!), model.dots), x! * 0.97, y! * 0.94, z! * 0.97)),
      ];
    case 'bobble':
      return [
        solid(turned([[0.108, 0.012], [0.106, 0.05], [0.086, 0.092], [0.046, 0.118], [0, 0.126]], 36), model.wool),
        put(squash(hoop(0.105, 0.019, paint(model.stripe)), 1, 1.1, 1), 0, 0.016, 0),
        put(hoop(0.096, 0.01, paint(model.stripe)), 0, 0.068, 0),
        put(solid(ball(0.036), model.bobble), 0, 0.146, 0),
      ];
    case 'helmet':
      return [
        put(new THREE.Mesh(ball(0.262), glassy(0xd8f2ff, 0.24)), 0, -0.128, 0.022),
        put(squash(hoop(0.168, 0.024, shiny(model.ring)), 1, 1, 0.92), 0, -0.312, 0.015),
        ...[-1, 1].map((side) => turnedBy(put(solid(tube(0.034, 0.03), 0xff5f6f), side * 0.258, -0.128, 0.02), 0, 0, Math.PI / 2)),
        put(solid(tube(0.004, 0.07), model.ring), 0.12, 0.128, 0), put(solid(ball(0.014), 0xffd23e), 0.12, 0.166, 0),
      ];
    case 'cupcake':
      return [
        solid(turned([[0, 0.004], [0.066, 0.004], [0.086, 0.056], [0, 0.056]], 18), paint(model.paper, { flatShading: true })),
        ...[[0.09, 0.062, 0.026], [0.066, 0.088, 0.025], [0.04, 0.111, 0.023]].map(([r, y, thick]) => put(hoop(r! - 0.018, thick!, paint(model.icing, { roughness: 0.5 })), 0, y!, 0)),
        put(solid(ball(0.03), model.icing), 0, 0.12, 0), put(solid(ball(0.023), shiny(model.cherry)), 0, 0.148, 0),
        ...around(9, (t, i) => turnedBy(put(solid(new THREE.CapsuleGeometry(0.004, 0.012, 3, 6), [0x7fe8e0, 0xfff07a, 0xb07bff][i % 3]!), Math.sin(t) * 0.086, 0.076 + (i % 3) * 0.012, Math.cos(t) * 0.086), t, 0, t * 2)),
      ];
    case 'spikes':
      return [
        put(hoop(0.082, 0.013, shiny(model.band)), 0, 0.014, 0),
        ...around(9, (t, i) => turnedBy(put(solid(new THREE.ConeGeometry(0.02, i % 3 === 0 ? 0.095 : 0.064, 5), paint(model.tips[i % model.tips.length]!, { roughness: 0.15, emissive: model.glow, emissiveIntensity: 0.45, flatShading: true })), Math.sin(t) * 0.084, i % 3 === 0 ? 0.062 : 0.048, Math.cos(t) * 0.084), 0.16 * Math.cos(t), 0, -0.16 * Math.sin(t))),
      ];
    case 'halo':
      return [turnedBy(put(hoop(0.092, 0.012, paint(model.color, { emissive: 0xffc83a, emissiveIntensity: 0.8, roughness: 0.3 })), 0, 0.115, -0.01), 0.42), put(solid(tube(0.0025, 0.13), 0xffffff), 0, 0.075, -0.092)];
    case 'pirate': {
      const front = outline([[-0.17, 0.02], [-0.1, 0.05], [-0.05, 0.115], [0, 0.135], [0.05, 0.115], [0.1, 0.05], [0.17, 0.02], [0.08, -0.004], [0, -0.008], [-0.08, -0.004], [-0.17, 0.02]]);
      const coat = paint(model.hat);
      const trim = new THREE.CatmullRomCurve3([[-0.168, 0.022], [-0.1, 0.053], [-0.05, 0.118], [0, 0.138], [0.05, 0.118], [0.1, 0.053], [0.168, 0.022]].map(([x, y]) => new THREE.Vector3(x, y, 0.008)));
      const bone = (tilt: number): Part => turnedBy(put(solid(new THREE.CapsuleGeometry(0.0055, 0.052, 4, 8), 0xffffff), 0, 0.036, 0.074), 0, 0, tilt);
      return [
        put(slab(front, 0.014, coat), 0, 0.004, 0.05), put(slab(front, 0.014, coat), 0, 0.004, -0.05), put(solid(new THREE.TubeGeometry(trim, 40, 0.0065, 8), gold(model.trim)), 0, 0.004, 0.056),
        squash(put(solid(ball(0.08), coat), 0, 0.03, 0.005), 1, 0.8, 0.75),
        put(solid(ball(0.021), 0xffffff), 0, 0.066, 0.07), put(solid(ball(0.0055), model.hat), -0.008, 0.069, 0.089), put(solid(ball(0.0055), model.hat), 0.008, 0.069, 0.089), bone(1), bone(-1),
      ];
    }
    case 'nightcap': {
      const spine = new THREE.CatmullRomCurve3([[0, 0.02, 0], [0.01, 0.09, -0.01], [0.06, 0.14, -0.015], [0.13, 0.12, -0.01], [0.165, 0.05, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const cone = new THREE.TubeGeometry(spine, 30, 1, 18);
      const place = cone.getAttribute('position');
      const middle = new THREE.Vector3();
      const spot = new THREE.Vector3();
      for (let i = 0; i < place.count; i++) {
        const t = Math.floor(i / 19) / 30;
        spine.getPointAt(t, middle);
        spot.fromBufferAttribute(place, i).sub(middle).multiplyScalar(0.098 * (1 - t) ** 0.8 + 0.006).add(middle);
        place.setXYZ(i, spot.x, spot.y, spot.z);
      }
      cone.computeVertexNormals();
      return [solid(cone, paint(model.cloth, { side: THREE.DoubleSide })), put(hoop(0.096, 0.02, paint(model.trim)), 0, 0.016, 0), put(solid(ball(0.028), model.trim), 0.168, 0.04, 0)];
    }
    case 'horn':
      return Array.from({ length: 7 }, (_, i) => {
        const [low, high] = [0.046 * (1 - i / 7.5), 0.046 * (1 - (i + 1) / 7.5)];
        const along = 0.01 + i * 0.029;
        return turnedBy(put(solid(tube(low, 0.0295, high), shiny(model.colors[i % model.colors.length]!, 0x5a3a6a)), 0, Math.cos(0.42) * along - 0.012, 0.07 + Math.sin(0.42) * along), 0.42);
      });
    case 'glasses':
      return lenses(model.lens, model.frame, model.glass);
    case 'goggles':
      return [strap(model.strap, 0.095, 0.014), put(solid(softBox(0.2, 0.08, 0.045, 0.036), model.strap), 0, 0.095, -0.012), put(solid(softBox(0.172, 0.056, 0.02, 0.026), paint(model.glass, { roughness: 0.08, emissive: model.glass, emissiveIntensity: 0.25 })), 0, 0.095, 0.007)];
    case 'monocle': {
      const chain = new THREE.CatmullRomCurve3([[0.138, -0.02, -0.005], [0.17, -0.09, -0.03], [0.15, -0.14, -0.05]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const eye = new THREE.Group();
      eye.add(solid(new THREE.TorusGeometry(0.058, 0.007, 10, 36), gold(model.rim)), new THREE.Mesh(new THREE.CircleGeometry(0.057, 30), glassy(model.glass, 0.4)));
      return [turnedBy(put(eye, 0.082, 0, 0.004), 0, 0.3), solid(new THREE.TubeGeometry(chain, 20, 0.0035, 6), gold(model.rim)), put(solid(new THREE.OctahedronGeometry(0.014), paint(model.glass, { roughness: 0.05, emissive: 0x8fdcff, emissiveIntensity: 0.4, flatShading: true })), 0.082, 0.064, 0.008)];
    }
    case 'mask': {
      const pad = outline([[-0.125, 0], [-0.11, 0.036], [-0.05, 0.042], [0, 0.028], [0.05, 0.042], [0.11, 0.036], [0.125, 0], [0.1, -0.036], [0.045, -0.034], [0, -0.012], [-0.045, -0.034], [-0.1, -0.036], [-0.125, 0]]);
      const lid = (x: number): Part => put(turnedBy(solid(new THREE.TorusGeometry(0.022, 0.0035, 8, 18, Math.PI), model.trim), 0, 0, Math.PI), x, 0.1, 0.004);
      return [strap(model.trim, 0.095, 0.007), put(slab(pad, 0.014, paint(model.cloth)), 0, 0.095, -0.014), lid(-0.062), lid(0.062)];
    }
    case 'bow': {
      const coat = paint(model.cloth, { roughness: 0.5 });
      const loops = [-1, 1].map((side) => {
        const loop = new THREE.Group();
        loop.add(squash(put(solid(ball(0.046), coat), side * 0.05, 0, 0), 1.05, 0.82, 0.5));
        for (const [x, y] of [[0.035, 0.012], [0.062, -0.012], [0.07, 0.016]]) loop.add(squash(put(solid(ball(0.0075), model.dots), side * x!, y!, 0.021), 1, 1, 0.5));
        return turnedBy(put(loop, 0, -0.012, RING + 0.022), 0, 0, side * 0.12);
      });
      return [hoop(RING, 0.009, coat), ...loops, put(solid(ball(0.02), coat), 0, -0.012, RING + 0.03)];
    }
    case 'collar':
      return [squash(hoop(RING, 0.0125, shiny(model.band)), 1, 1.25, 1), put(hoop(0.011, 0.003, gold(0xffd23e)), 0, -0.018, RING + 0.012), put(charm(model.charm, model.color), 0, -0.05, RING + 0.02)];
    case 'scarf': {
      const { colors } = model;
      const pieces = colors.length > 2 ? colors.length * 2 : 12;
      const ring = around(pieces, (t, i) => turnedBy(solid(new THREE.TorusGeometry(RING, 0.026, 12, 8, (Math.PI * 2) / pieces + 0.02), colors[i % colors.length]!), Math.PI / 2, 0, t));
      const tail = Array.from({ length: 5 }, (_, i) => put(solid(softBox(0.045, 0.026, 0.014, 0.004), colors[i % colors.length]!), 0.055, -0.03 - i * 0.023, RING + 0.012 - i * 0.002));
      return [...ring, ...tail];
    }
    case 'beads': {
      const count = Math.round((Math.PI * 2 * RING) / (model.size * 1.55));
      return around(count, (t, i) => put(solid(ball(model.size), shiny(model.colors[i % model.colors.length]!)), Math.sin(t) * (RING + 0.004), Math.cos(t) * -0.012, Math.cos(t) * (RING + 0.006)));
    }
    case 'garland':
      return around(11, (t, i) => turnedBy(put(flower(model.petals[i % model.petals.length]!, 0xfff3a8, 0.046), Math.sin(t) * (RING + 0.012), -0.008, Math.cos(t) * (RING + 0.012)), 1.1 * Math.cos(t), 0, -1.1 * Math.sin(t)));
    case 'bandana': {
      const spots: number[] = [];
      const faces: number[] = [];
      const [rows, across] = [10, 16];
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= across; j++) {
        const down = i / rows;
        const side = ((j / across) * 2 - 1) * 1.05 * (1 - down * 0.97);
        spots.push(Math.sin(side) * (RING + 0.014), -down * 0.092, Math.cos(side) * (RING + 0.014) + down * 0.012);
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < across; j++) {
        const a = i * (across + 1) + j;
        faces.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
      }
      const cloth = new THREE.BufferGeometry();
      cloth.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
      cloth.setIndex(faces);
      cloth.computeVertexNormals();
      const dot = (side: number, down: number): Part => squash(turnedBy(put(solid(ball(0.008), model.dots), Math.sin(side) * (RING + 0.015), -down * 0.092, Math.cos(side) * (RING + 0.015) + down * 0.012), 0, side), 1, 1, 0.35);
      return [solid(cloth, paint(model.cloth, { side: THREE.DoubleSide })), hoop(RING + 0.004, 0.013, paint(model.cloth)), dot(0, 0.28), dot(0, 0.68), dot(-0.4, 0.26), dot(0.4, 0.26), dot(-0.2, 0.47), dot(0.2, 0.47)];
    }
    case 'cape':
      return [...cape(model.colors), put(hoop(RING - 0.004, 0.011, paint(model.colors[0]!)), 0, -0.05, 0.1), put(solid(ball(0.018), gold(0xffd23e)), 0, -0.066, 0.1 + RING)];
    case 'wings':
      return wings(model, flaps);
    case 'rocket':
      return [-1, 1].flatMap((side) => {
        const tank = new THREE.Group();
        tank.add(solid(turned([[0, -0.07], [0.034, -0.066], [0.04, -0.03], [0.04, 0.045], [0.034, 0.07]]), shiny(model.tank)), solid(turned([[0.034, 0.07], [0.022, 0.098], [0, 0.115]]), shiny(model.tip)), put(hoop(0.041, 0.005, shiny(model.tip)), 0, 0, 0), solid(turned([[0.014, -0.068], [0.028, -0.094]]), paint(0xb9b4d8, { side: THREE.DoubleSide })));
        tank.add(put(turnedBy(new THREE.Mesh(new THREE.ConeGeometry(0.021, 0.07, 14), paint(0xffb52e, { emissive: 0xff7a1a, emissiveIntensity: 1 })), Math.PI), 0, -0.125, 0));
        return turnedBy(put(tank, side * 0.047, 0.09, -0.075), -0.3);
      });
    case 'balloons':
      return model.colors.flatMap((color, i) => {
        const [x, y, z] = [[-0.1, 0.39, -0.2], [0.09, 0.42, -0.17], [0, 0.5, -0.23]][i % 3]!;
        const string = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -0.03), new THREE.Vector3(x! * 0.3, y! * 0.5, z! * 0.9), new THREE.Vector3(x, y! - 0.075, z)]);
        return [squash(put(solid(ball(0.068), paint(color, { roughness: 0.2, emissive: color, emissiveIntensity: 0.12 })), x!, y!, z!), 1, 1.16, 1), put(solid(new THREE.ConeGeometry(0.013, 0.018, 10), color), x!, y! - 0.082, z!), solid(new THREE.TubeGeometry(string, 16, 0.0025, 5), 0xffffff)];
      });
    case 'fin': {
      const fin = outline([[-0.075, -0.012], [-0.05, 0.05], [0, 0.115], [0.055, 0.14], [0.035, 0.08], [0.045, 0.02], [0.065, -0.012], [-0.075, -0.012]]);
      const coat = paint(model.color, { roughness: 0.4 });
      return [turnedBy(put(slab(fin, 0.022, coat), -0.011, 0.012, -0.075), 0, Math.PI / 2), put(squash(hoop(0.115, 0.008, coat), 1, 1, 1), 0, -0.07, -0.04)].map((part, i) => (i ? turnedBy(part, Math.PI / 2) : part));
    }
  }
}

export function makeTrinket({ slot, model }: Find): Trinket {
  const object = new THREE.Group();
  const flaps: THREE.Object3D[] = [];
  object.add(...parts(model, flaps));
  return { object, flaps, ...ANCHORS[slot] };
}
