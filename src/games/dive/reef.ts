import * as THREE from 'three';
import { Fish, PAINTS, type Species } from '../../art/fish';
import { plant, type Spot } from '../../art/nature';
import { assemble } from '../../art/places';
import { fbm, makeRng, range } from '../../engine/math';
import { shared } from '../../engine/shared';

export const DEEP = 18;
export const ROCK = 4.6;

const bulge = (turn: number, y: number): number => {
  const [x, z] = [Math.cos(turn) * 2.2, Math.sin(turn) * 2.2];
  return ROCK + (fbm(x + y * 0.33 + 20, z + y * 0.21 + 20, 4) - 0.5) * 2.6 + 0.5 * Math.sin(y * 0.8 + turn * 2);
};

export const rockAt = (turn: number, y: number, out = 0): THREE.Vector3 => {
  const r = bulge(turn, y) + out;
  return new THREE.Vector3(Math.sin(turn) * r, y, Math.cos(turn) * r);
};

function pillar(): THREE.Mesh {
  const [around, up] = [120, 90];
  const shape = new THREE.CylinderGeometry(1, 1, 1, around, up, true);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 3);
  const [coral, lilac, teal, dusk] = [0xff9fae, 0xb98bf2, 0x3fc7d4, 0x4a62c9].map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const turn = Math.atan2(place.getX(i), place.getZ(i));
    const y = (place.getY(i) - 0.5) * (DEEP + 5) + 1.6;
    const at = rockAt(turn, y);
    place.setXYZ(i, at.x, at.y, at.z);
    const t = THREE.MathUtils.clamp(-y / DEEP, 0, 1);
    color.lerpColors(coral!, lilac!, THREE.MathUtils.smoothstep(t, 0, 0.45)).lerp(dusk!, THREE.MathUtils.smoothstep(t, 0.55, 1));
    const vein = fbm(at.x * 0.6 + 4, at.y * 0.9 + at.z * 0.6, 3);
    color.lerp(teal!, THREE.MathUtils.smoothstep(vein, 0.52, 0.66) * 0.7).multiplyScalar(0.72 + fbm(at.x * 1.7, at.y * 1.7 + at.z, 3) * 0.7);
    color.toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  return mesh;
}

function corals(): THREE.Group {
  const rng = makeRng(77);
  const group = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const onRock = (count: number, size: [number, number], tints: number[], reach = 0.9): Spot[] =>
    Array.from({ length: count }, () => {
      const turn = rng() * Math.PI * 2;
      const y = -range(rng, 0.8, DEEP);
      const at = rockAt(turn, y, -0.12);
      const out = new THREE.Vector3(Math.sin(turn), reach, Math.cos(turn)).normalize();
      const way = new THREE.Quaternion().setFromUnitVectors(up, out).multiply(new THREE.Quaternion().setFromAxisAngle(up, rng() * 6.28));
      return { x: at.x, y: at.y, z: at.z, turn: 0, way, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! };
    });
  const onFloor = (count: number, size: [number, number], tints: number[], near: number, away: number): Spot[] =>
    Array.from({ length: count }, () => {
      const turn = rng() * Math.PI * 2;
      const far = range(rng, near, away);
      return { x: Math.sin(turn) * far, y: -DEEP - 0.75, z: Math.cos(turn) * far, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! };
    });
  const bright = [0xff6fa8, 0xff9a5c, 0xffd24a, 0xc58cff, 0x4fe0d0, 0xff7f7a];
  const weeds = [0x3fd9a0, 0x7fe08a, 0x35c9c0, 0xb48bf0];
  group.add(
    plant('Bush_Common', onRock(110, [0.3, 0.85], bright), false),
    plant('Grass_Wispy_Tall', onRock(130, [0.5, 1], weeds, 1.8), false),
    plant('Flower_4_Group', onRock(28, [0.5, 0.85], [0], 0.8), false),
    plant('Flower_3_Group', onRock(44, [0.6, 1], [0], 0.8), false),
    plant('Rock_Medium_1', onFloor(26, [0.8, 1.8], [0], 25, 34), false),
    plant('Rock_Medium_3', onFloor(20, [0.8, 1.6], [0], 25, 32), false),
    plant('Rock_Medium_1', onFloor(12, [0.18, 0.34], [0], 5.4, 7), false),
    plant('Bush_Common', onFloor(30, [0.3, 0.6], bright, 5.2, 7), false),
    plant('Bush_Common', onFloor(34, [0.6, 1.3], bright, 24, 33), false),
    plant('Grass_Wispy_Tall', onFloor(70, [0.4, 0.8], weeds, 5.2, 17), false),
    plant('Grass_Wispy_Tall', onFloor(80, [1, 1.8], weeds, 24, 33), false),
  );
  return group;
}

function surface(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: shared.uTime },
    vertexShader: 'varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
    fragmentShader: `
      varying vec3 vAt; uniform float uTime;
      void main() {
        vec2 p = vAt.xz * 0.45; float t = uTime * 0.7;
        float w = 0.0;
        for (int i = 0; i < 4; i++) { p += vec2(sin(p.y * 1.4 + t), cos(p.x * 1.3 - t)) * 0.45; w += abs(sin(p.x + p.y)); t *= 1.2; }
        float light = pow(1.0 - w / 4.0, 2.0) * 2.4;
        vec3 color = mix(vec3(0.45, 0.92, 0.98), vec3(1.0), clamp(light, 0.0, 1.0));
        float far = length(vAt.xz);
        gl_FragColor = vec4(color, 0.88 * (1.0 - smoothstep(24.0, 60.0, far)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(62, 48).rotateX(-Math.PI / 2), material);
  mesh.position.y = 0.9;
  return mesh;
}

function rays(): THREE.Group {
  const group = new THREE.Group();
  const rng = makeRng(9);
  for (let i = 0; i < 9; i++) {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: shared.uTime, uPhase: { value: rng() * 10 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vUv; uniform float uTime; uniform float uPhase;
        void main() {
          float side = smoothstep(0.0, 0.35, vUv.x) * smoothstep(1.0, 0.65, vUv.x);
          float glow = side * pow(vUv.y, 1.6) * (0.55 + 0.45 * sin(uTime * 0.6 + uPhase));
          gl_FragColor = vec4(vec3(0.75, 1.0, 0.98) * glow * 0.2, 1.0);
        }`,
    });
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(range(rng, 1.6, 3.6), 17), material);
    const turn = (i / 9) * Math.PI * 2;
    ray.position.set(Math.sin(turn) * 8.8, -7.4, Math.cos(turn) * 8.8);
    ray.rotation.set(0, turn, 0.24);
    group.add(ray);
  }
  return group;
}

interface Swimmer {
  fish: Fish;
  turn: number;
  far: number;
  y: number;
  pace: number;
  sway: number;
}

export class Reef {
  readonly object = new THREE.Group();
  private readonly swimmers: Swimmer[] = [];

  constructor() {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffe2b0, roughness: 1 }));
    floor.position.y = -DEEP - 0.8;
    const wreck = assemble([
      { name: 'Barrel', x: 5.2, z: 8.6, turn: 1, tilt: 1.3, dye: { wood: 0xbfe6df } },
      { name: 'Crate_Wooden', x: -7.4, z: 7.4, turn: 0.5, tilt: 0.3, dye: { wood: 0xbfe6df } },
      { name: 'Vase_2', x: -3.2, z: 9.6, size: 1.6, tilt: 0.7 },
      { name: 'Coin_Pile', x: 2.4, z: 9.8, size: 6, dye: { metal: 0xffc62e } },
      { name: 'Barrel', x: -9, z: -6, turn: 2, tilt: 1.4, dye: { wood: 0xbfe6df } },
      { name: 'Chest_Wood', x: 8.8, z: -5, turn: 2, size: 1.2, dye: { wood: 0xffd8b0 } },
    ]);
    wreck.position.y = -DEEP - 0.7;
    this.object.add(pillar(), corals(), surface(), rays(), floor, wreck);

    const rng = makeRng(3);
    const school = (species: Species, count: number, size: number, far: [number, number], y: number, pace: number): void => {
      const paint = PAINTS[species][Math.floor(rng() * PAINTS[species].length)]!;
      const turn = rng() * 6.28;
      for (let i = 0; i < count; i++) {
        const fish = new Fish(species, paint, size * range(rng, 0.8, 1.15), rng() * 3);
        this.object.add(fish.object);
        this.swimmers.push({ fish, turn: turn + i * range(rng, 0.09, 0.2), far: range(rng, ...far), y: y + range(rng, -0.55, 0.55), pace, sway: rng() * 6 });
      }
    };
    school('clown', 4, 0.5, [5.8, 6.6], -2.4, 0.11);
    school('tang', 5, 0.55, [5.8, 6.8], -5.2, -0.13);
    school('reef', 5, 0.7, [9.4, 11], -8.2, 0.1);
    school('tang', 4, 0.6, [5.8, 7], -11, 0.12);
    school('clown', 4, 0.5, [5.8, 6.8], -14.6, -0.1);
    school('ray', 2, 1.6, [11, 13], -12.4, 0.07);
    school('dolphin', 2, 2, [12, 14], -3.4, 0.17);
    school('shark', 1, 2.4, [14, 14], -15.4, -0.08);
    school('whale', 1, 6.5, [24, 24], -9, 0.03);
  }

  update(dt: number, time: number): void {
    for (const s of this.swimmers) {
      s.turn += s.pace * dt;
      const { object } = s.fish;
      object.position.set(Math.sin(s.turn) * s.far, s.y + Math.sin(time * 0.6 + s.sway) * 0.25, Math.cos(s.turn) * s.far);
      object.rotation.set(-Math.cos(time * 0.6 + s.sway) * 0.1 * Math.sign(s.pace), s.turn + (s.pace > 0 ? Math.PI / 2 : -Math.PI / 2), 0, 'YXZ');
      s.fish.update(dt, 1);
    }
  }

  dispose(): void {
    for (const s of this.swimmers) s.fish.dispose();
  }
}
