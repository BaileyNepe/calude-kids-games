import * as THREE from 'three';
import { Fish, PAINTS } from '../art/fish';
import { plant, type Spot } from '../art/nature';
import { makeRng, range } from '../engine/math';
import { Particles } from '../engine/particles';
import { inView, type Land, type Start } from './land';
import type { Drift, Extra, Theme } from './themes';

const matte = (color: number, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const mesh = (shape: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh => {
  const made = new THREE.Mesh(shape, material);
  made.castShadow = made.receiveShadow = true;
  return made;
};

interface Quiet {
  hidden: readonly { x: number; z: number }[];
  arrivals: readonly Start[];
}

function clearSpots(land: Land, { hidden, arrivals }: Quiet, count: number, slack: number, seed: number): { x: number; z: number; turn: number; size: number }[] {
  const rng = makeRng(seed);
  const spots: { x: number; z: number; turn: number; size: number }[] = [];
  const { west, east, north, south } = land.bounds;
  for (let tries = 0; spots.length < count && tries < 4000; tries++) {
    const [x, z] = [range(rng, west, east), range(rng, north, south)];
    if (land.inland(x, z) < 3 || land.built(x, z, slack + 0.8) || land.pathNear(x, z) < slack + 1.4 || inView(arrivals, x, z, 1.9) || hidden.some((h) => Math.hypot(h.x - x, h.z - z) < 2.6) || spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
    spots.push({ x, z, turn: rng() * 6.28, size: range(rng, 0.8, 1.25) });
  }
  return spots;
}

function scattered(land: Land, quiet: Quiet, count: number, seed: number, make: (i: number) => THREE.Object3D): THREE.Group {
  const group = new THREE.Group();
  clearSpots(land, quiet, count, 0.5, seed).forEach((s, i) => {
    const one = make(i);
    one.position.set(s.x, land.height(s.x, s.z) - 0.05, s.z);
    one.rotation.y = s.turn;
    one.scale.setScalar(s.size);
    group.add(one);
  });
  return group;
}

function far(turn: number, out: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(turn) * out, y, -Math.cos(turn) * out);
}

export function rainbowArch(radius: number, band: number, strength = 0.62): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uInner: { value: radius - band }, uBand: { value: band }, uStrength: { value: strength } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 vAt; uniform float uInner; uniform float uBand; uniform float uStrength;
      void main() {
        float t = (length(vAt) - uInner) / uBand;
        vec3 color = 0.62 + 0.38 * cos(6.2832 * (0.78 - t * 0.78 + vec3(0.0, 0.67, 0.34)));
        float soft = smoothstep(0.0, 0.16, t) * smoothstep(1.0, 0.84, t) * smoothstep(0.0, uInner * 0.4, vAt.y);
        gl_FragColor = vec4(color, soft * uStrength);
        #include <colorspace_fragment>
      }`,
  });
  const arch = new THREE.Mesh(new THREE.RingGeometry(radius - band, radius, 96, 1, 0, Math.PI), material);
  arch.renderOrder = -5;
  arch.frustumCulled = false;
  return arch;
}

function planet(size: number, colors: [number, number], ring?: number): THREE.Group {
  const group = new THREE.Group();
  const [a, b] = colors.map((c) => new THREE.Color(c));
  const material = new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uA: { value: a }, uB: { value: b } },
    vertexShader: 'varying vec3 vAt; varying vec3 vFace; void main() { vAt = normalize(position); vFace = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 vAt; varying vec3 vFace; uniform vec3 uA; uniform vec3 uB;
      void main() {
        float wave = 0.5 + 0.5 * sin(vAt.y * 13.0 + sin(vAt.x * 4.0 + vAt.y * 3.0) * 0.8);
        float lit = 0.62 + 0.5 * max(0.0, dot(normalize(vFace), normalize(vec3(0.5, 0.6, 0.6))));
        gl_FragColor = vec4(mix(uA, uB, smoothstep(0.3, 0.7, wave)) * lit, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(size, 40, 28), material));
  if (ring !== undefined) {
    const band = new THREE.Mesh(new THREE.RingGeometry(size * 1.35, size * 2, 72), new THREE.MeshBasicMaterial({ color: ring, side: THREE.DoubleSide, transparent: true, opacity: 0.75, fog: false }));
    band.rotation.set(-1.2, 0.35, 0);
    group.add(band);
  }
  return group;
}

const STRIPE = `float turn = atan(vRest.z, vRest.x) / 6.2832;
  float edge = fwidth(vRest.y) * 1.6;
  float swirl = fract(vRest.y * 1.7 + turn);
  float stripe = smoothstep(0.5 - edge, 0.5 + edge, swirl) * (1.0 - smoothstep(1.0 - edge, 1.0, swirl));`;

function striped(a: number, b: number): THREE.MeshStandardMaterial {
  const material = matte(0xffffff, { roughness: 0.35 });
  const uniforms = { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec3 uA; uniform vec3 uB;').replace('#include <map_fragment>', `${STRIPE}\ndiffuseColor.rgb = mix(uA, uB, stripe);`);
  };
  material.customProgramCacheKey = () => 'candy-stripe';
  return material;
}

function parasol(color: number): THREE.Group {
  const group = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 10).translate(0, 1.15, 0), matte(0xffffff));
  const shape = new THREE.ConeGeometry(1.35, 0.6, 12, 1, true).toNonIndexed();
  const tint = new Float32Array(shape.getAttribute('position').count * 3);
  const [a, b] = [new THREE.Color(color), new THREE.Color(0xffffff)];
  const place = shape.getAttribute('position');
  for (let i = 0; i < place.count; i += 3) {
    const x = (place.getX(i) + place.getX(i + 1) + place.getX(i + 2)) / 3;
    const z = (place.getZ(i) + place.getZ(i + 1) + place.getZ(i + 2)) / 3;
    const wedge = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 12);
    for (let k = 0; k < 3; k++) (wedge % 2 ? a : b).toArray(tint, (i + k) * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  shape.computeVertexNormals();
  const top = mesh(shape, matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide }));
  top.position.y = 2.25;
  const all = new THREE.Group();
  all.add(pole, top);
  all.rotation.z = 0.16;
  group.add(all);
  return group;
}

function cactus(): THREE.Group {
  const group = new THREE.Group();
  const green = matte(0x55c47a);
  const flower = matte(0xff7fb8, { emissive: 0xff5f9f, emissiveIntensity: 0.2 });
  const limb = (x: number, y: number, long: number, r: number): void => {
    const arm = mesh(new THREE.CapsuleGeometry(r, long, 8, 18), green);
    arm.position.set(x, y, 0);
    group.add(arm);
    const bloom = mesh(new THREE.SphereGeometry(r * 0.55, 14, 10), flower);
    bloom.position.set(x, y + long / 2 + r * 0.95, 0);
    group.add(bloom);
  };
  limb(0, 1, 1.5, 0.3);
  limb(-0.72, 1.3, 0.55, 0.19);
  limb(0.7, 1.05, 0.5, 0.19);
  for (const [x, y] of [[-0.45, 1], [0.45, 0.78]] as const) {
    const joint = mesh(new THREE.CapsuleGeometry(0.17, 0.4, 6, 14).rotateZ(Math.PI / 2), green);
    joint.position.set(x, y, 0);
    group.add(joint);
  }
  return group;
}

function sweet(i: number): THREE.Group {
  const group = new THREE.Group();
  const [a, b] = [[0xff5f9f, 0xffffff], [0x4fd8d0, 0xffffff], [0xb07bff, 0xfff07a]][i % 3]! as [number, number];
  if (i % 2) {
    const hook = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 1.5, 0], [0, 2.1, 0], [0.28, 2.5, 0], [0.7, 2.45, 0], [0.86, 2.05, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    group.add(mesh(new THREE.TubeGeometry(hook, 48, 0.15, 14), striped(a, b)));
    const end = mesh(new THREE.SphereGeometry(0.15, 14, 10), matte(b));
    end.position.set(0.86, 2.05, 0);
    group.add(end);
  } else {
    group.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 10).translate(0, 0.9, 0), matte(0xffffff)));
    const disc = mesh(new THREE.TorusGeometry(0.36, 0.2, 18, 40), matte(a, { roughness: 0.3 }));
    const heart = mesh(new THREE.SphereGeometry(0.3, 20, 14), matte(b, { roughness: 0.3 }));
    disc.position.y = heart.position.y = 2.1;
    group.add(disc, heart);
  }
  return group;
}

function crystals(i: number): THREE.Group {
  const group = new THREE.Group();
  const rng = makeRng(i + 3);
  const color = [0x8fe8ff, 0xd8a0ff, 0xff9fe0][i % 3]!;
  const glass = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.32, roughness: 0.12, metalness: 0.1, flatShading: true });
  for (let k = 0; k < 5; k++) {
    const tall = range(rng, 0.7, 2.1) * (k ? 0.75 : 1.2);
    const r = tall * 0.17;
    const one = mesh(new THREE.LatheGeometry([[r * 0.8, 0], [r, tall * 0.7], [0, tall]].map(([x, y]) => new THREE.Vector2(x, y)), 6), glass);
    const turn = (k / 4) * 6.28;
    one.position.set(k ? Math.sin(turn) * 0.45 : 0, -0.05, k ? Math.cos(turn) * 0.45 : 0);
    one.rotation.set(k ? Math.cos(turn) * 0.38 : 0, 0, k ? -Math.sin(turn) * 0.38 : 0);
    group.add(one);
  }
  return group;
}

function cloudPuff(size: number, seed: number): THREE.Group {
  const group = new THREE.Group();
  const rng = makeRng(seed);
  const soft = matte(0xffffff, { emissive: 0xfff0fa, emissiveIntensity: 0.28, roughness: 1 });
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(size * range(rng, 0.42, 0.72), 22, 16), soft);
    puff.position.set((i - 2.5) * size * 0.48, range(rng, -0.1, 0.18) * size, range(rng, -0.25, 0.25) * size);
    puff.scale.y = 0.72;
    group.add(puff);
  }
  return group;
}

function mountain(radius: number, tall: number, low: number, high: number, snow: number, crater = 0): THREE.Mesh {
  const shape = new THREE.CylinderGeometry(radius * Math.max(0.02, crater), radius, tall, 48, 18, true);
  const place = shape.getAttribute('position');
  const tint = new Float32Array(place.count * 3);
  const [a, b, c] = [low, high, snow].map((v) => new THREE.Color(v));
  const color = new THREE.Color();
  for (let i = 0; i < place.count; i++) {
    const [x, y, z] = [place.getX(i), place.getY(i), place.getZ(i)];
    const t = y / tall + 0.5;
    const turn = Math.atan2(z, x);
    const bump = 1 + 0.13 * Math.sin(turn * 5 + t * 3) + 0.07 * Math.sin(turn * 11 + 2);
    const curve = 1 - 0.22 * Math.sin(t * Math.PI);
    place.setX(i, x * bump * curve);
    place.setZ(i, z * bump * curve);
    color.lerpColors(a!, b!, t);
    if (t > 0.6 + 0.07 * Math.sin(turn * 7)) color.copy(c!);
    color.toArray(tint, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  shape.computeVertexNormals();
  const made = new THREE.Mesh(shape, matte(0xffffff, { vertexColors: true, roughness: 1, fog: false }));
  made.position.y = tall / 2 - 2;
  return made;
}

type Living = (dt: number, time: number) => void;

export class Extras {
  readonly object = new THREE.Group();
  private readonly living: Living[] = [];
  private readonly drift: Drift | null;
  private readonly bits: Particles | null;
  private readonly fish: Fish[] = [];
  private due = 0;

  constructor(theme: Theme, private readonly land: Land | null, private readonly quiet: Quiet = { hidden: [], arrivals: [] }, sparks: Particles | null = null) {
    this.drift = theme.drift;
    this.bits = sparks ?? (theme.drift ? new Particles(460) : null);
    if (this.bits && !sparks) this.object.add(this.bits.object);
    for (const extra of theme.extras) this.add(extra);
  }

  private grow(extra: Extra, land: Land): void {
    const { object, quiet } = this;
    if (extra === 'parasols') object.add(scattered(land, quiet, 9, 226, (i) => parasol([0xff6f8f, 0x35c5e8, 0xffb52e][i % 3]!)));
    if (extra === 'cacti') object.add(scattered(land, quiet, 13, 6, cactus));
    if (extra === 'candy') object.add(scattered(land, quiet, 16, 57, sweet));
    if (extra === 'crystals') object.add(scattered(land, quiet, 17, 46, crystals));
    if (extra === 'mushrooms' || extra === 'plants') {
      const name = extra === 'plants' ? 'Plant_7_Big' : 'Mushroom_Common';
      const grow = extra === 'plants' ? 1 : 6;
      const spots = clearSpots(land, quiet, extra === 'plants' ? 26 : 15, 0.7, extra === 'plants' ? 344 : 9).map((s, i): Spot => ({ tint: [0xff5f7f, 0xffa03a, 0xb77bff, 0xff7fc8][i % 4]!, x: s.x, y: land.height(s.x, s.z) - 0.08, z: s.z, turn: s.turn, size: s.size * grow }));
      object.add(plant(name, spots));
    }
  }

  private add(extra: Extra): void {
    const { object, land } = this;
    if (land) this.grow(extra, land);
    if (extra === 'peaks') {
      ([[-0.8, 210, 58, 58], [-0.3, 230, 66, 74], [0.12, 220, 52, 50], [0.5, 250, 54, 46], [0.78, 240, 60, 62], [1.3, 210, 50, 46], [2.3, 230, 60, 54]] as const).forEach(([turn, out, r, tall]) => {
        const peak = mountain(r, tall, 0xb4ccf6, 0xd6d0f8, 0xffffff);
        peak.position.add(far(turn, out));
        object.add(peak);
      });
    }
    if (extra === 'volcano') {
      const crag = land?.plan.crag;
      const [r, tall] = crag ? [crag.r, crag.tall] : [46, 31];
      const size = r / 46;
      const at = crag ? new THREE.Vector3(crag.x, 0, crag.z) : far(0.52, 240);
      const cone = mountain(r, tall, 0x9a5fa8, 0xd8708a, 0xff9a4a, 0.24);
      cone.position.x += at.x;
      cone.position.z += at.z;
      const glow = new THREE.Mesh(new THREE.CircleGeometry(11.5 * size, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffdc5a, fog: false }));
      glow.position.copy(at).setY(tall - 2 - size);
      object.add(cone, glow);
      let next = 0;
      this.living.push((dt) => {
        next -= dt;
        if (next > 0) return;
        next = 0.22;
        const side = range(Math.random, -7, 7) * size;
        const swell = Math.max(size, 0.3);
        this.bits?.add({ at: at.clone().add(new THREE.Vector3(side, tall - 1, 0)), going: [side * 0.25, range(Math.random, 9, 15) * swell, 0], color: [0xffe066, 0xff9a3a, 0xffc0a0][Math.floor(Math.random() * 3)]!, size: range(Math.random, 7, 13) * swell, life: 3.4, shape: 'puff', grow: 0.9, pull: -2 * swell });
      });
    }
    if (extra === 'planets') {
      const list = [planet(24, [0xffb0dc, 0xff8fb0], 0xffe6a0), planet(11, [0x8ff0e8, 0x5fc8f5]), planet(7, [0xffe08a, 0xffb05a])];
      list[0]!.position.copy(far(-0.1, 230, 92));
      list[1]!.position.copy(far(0.52, 230, 30));
      list[2]!.position.copy(far(0.1, 240, 118));
      object.add(...list);
      this.living.push((dt) => list.forEach((p, i) => (p.rotation.y += dt * 0.03 * (i + 1))));
    }
    if (extra === 'moon') {
      const moon = planet(13, [0xfff6cf, 0xffe9a8]);
      moon.position.copy(far(0.52, 230, 31));
      object.add(moon);
    }
    if (extra === 'clouds') {
      const clouds = Array.from({ length: 13 }, (_, i) => {
        const cloud = cloudPuff(range(makeRng(i + 40), 4, 7.6), i);
        const turn = (i / 13) * 6.28;
        cloud.position.set(Math.sin(turn) * (60 + (i % 3) * 13), 2 + (i % 4) * 4.2, Math.cos(turn) * (60 + (i % 3) * 13));
        cloud.rotation.y = turn;
        object.add(cloud);
        return cloud;
      });
      this.living.push((_, time) => clouds.forEach((c, i) => (c.position.y = 2 + (i % 4) * 4.2 + Math.sin(time * 0.4 + i) * 0.5)));
    }
    if (extra === 'rainbow') {
      const arch = rainbowArch(70, 20, 0.85);
      arch.position.copy(far(0.62, 200, -6));
      object.add(arch);
    }
    if (extra === 'fish') {
      const kinds = ['whale', 'ray', 'tang', 'clown', 'reef', 'tang', 'reef', 'ray'] as const;
      kinds.forEach((kind, i) => {
        const fish = new Fish(kind, PAINTS[kind][i % PAINTS[kind].length]!, kind === 'whale' ? 9 : kind === 'ray' ? 2.6 : 1.1, i * 0.3);
        this.fish.push(fish);
        object.add(fish.object);
        const out = kind === 'whale' ? 58 : 12 + i * 3;
        const y = kind === 'whale' ? 19 : 4 + (i % 4) * 1.1;
        const pace = (kind === 'whale' ? 0.05 : 0.14) * (i % 2 ? 1 : -1);
        this.living.push((dt, time) => {
          const turn = time * pace + i * 1.7;
          fish.object.position.set(Math.sin(turn) * out, y + Math.sin(time * 0.7 + i) * 0.5, Math.cos(turn) * out - 1);
          fish.object.rotation.y = turn + (pace > 0 ? Math.PI / 2 : -Math.PI / 2);
          fish.update(dt, 0.7);
        });
      });
    }
  }

  update(dt: number, time: number, around: THREE.Vector3): void {
    for (const live of this.living) live(dt, time);
    if (this.drift && this.bits) {
      const { shape, colors, size, fall, rate } = this.drift;
      this.due += dt * rate;
      while (this.due > 1) {
        this.due -= 1;
        const at = new THREE.Vector3(around.x + range(Math.random, -11, 11), around.y + (fall > 0.3 ? range(Math.random, 4, 7) : range(Math.random, 0.1, fall < 0 ? 1.5 : 4.5)), around.z + range(Math.random, -11, 11));
        this.bits.add({ at, going: [range(Math.random, -0.3, 0.3), -fall, range(Math.random, -0.3, 0.3)], color: colors[Math.floor(Math.random() * colors.length)]!, size: size * range(Math.random, 0.7, 1.3), life: fall > 0.3 ? 7 : 4.5, shape });
      }
    }
    if (this.bits?.object.parent === this.object) this.bits.update(dt);
  }

  dispose(): void {
    for (const fish of this.fish) fish.dispose();
  }
}
