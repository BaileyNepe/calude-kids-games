import * as THREE from 'three';
import { plant } from '../art/nature';
import { assemble } from '../art/places';
import { ball, paint, solid } from '../art/shape';
import { makeTrinket } from '../art/trinkets';
import { damp, range } from '../engine/math';
import type { Particles } from '../engine/particles';
import { sound } from '../engine/sound';
import type { Post } from './islanders';
import type { Land } from './land';
import { whereabouts, type Cover, type Hiding } from './spots';
import type { Theme } from './themes';

const REACH = 1.7;
const GLINT = 24;
const POSTS: readonly Post[] = ['jetty', 'cottage', 'dressing', 'pond'];

interface Hidden extends Hiding {
  y: number;
  object: THREE.Group;
  lid: THREE.Object3D;
  shake: number;
  open: number;
  found: boolean;
}

const SIZES: Record<'head' | 'face' | 'neck' | 'back', number> = { head: 3, face: 3, neck: 3, back: 2.2 };

function makeCover(cover: Cover, { tufts, land }: Theme): { object: THREE.Group; lid: THREE.Object3D } {
  const object = new THREE.Group();
  const lid = new THREE.Group();
  object.add(lid);
  if (cover === 'bush') {
    lid.add(plant('Bush_Common_Flowers', [{ x: 0, z: 0, turn: 0, size: 0.95, tint: tufts[0]! }]));
  } else if (cover === 'mound') {
    const sand = solid(ball(0.62), paint(land.sand));
    sand.scale.set(1, 0.42, 1);
    lid.add(sand);
    const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.09 : 0.19), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.09 : 0.19))));
    const fish = solid(new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), paint(0xff8f6a), 0.1, 0.24, 0.16);
    fish.rotation.set(-1.15, 0, 0.3);
    lid.add(fish);
  } else lid.add(assemble([{ name: 'Crate_Wooden', size: 0.95 }]));
  return { object, lid };
}

export class Hunt {
  readonly object = new THREE.Group();
  private readonly spots: Hidden[];
  private showing: { object: THREE.Group; age: number; from: THREE.Vector3 } | null = null;
  private glint = 1;

  constructor(land: Land, hiding: readonly Hiding[], theme: Theme, found: readonly string[]) {
    this.spots = hiding.map((one) => {
      const { object, lid } = makeCover(one.cover, theme);
      const y = land.height(one.x, one.z);
      object.position.set(one.x, y - 0.03, one.z);
      object.rotation.y = one.turn;
      const done = found.includes(one.find.id);
      this.object.add(object);
      return { ...one, y, object, lid, shake: 0, open: 0, found: done };
    });
  }

  private get left(): Hidden[] {
    return this.spots.filter((s) => !s.found);
  }

  near(at: THREE.Vector3): Hidden | null {
    return this.left.find((s) => Math.hypot(s.x - at.x, s.z - at.z) < REACH) ?? null;
  }

  clue(land: Land, post: Post): string | null {
    const { left } = this;
    const one = left[POSTS.indexOf(post) % Math.max(1, left.length)];
    if (!one) return null;
    const under = { bush: 'in a bush', mound: 'in a pile of sand', crate: 'in a wooden crate' }[one.cover];
    return `Can you keep a secret? Something is hidden ${under}. It’s not far from ${whereabouts(land, one)}.`;
  }

  open(one: { find: Hiding['find'] }, sparks: Particles): void {
    const spot = this.spots.find((s) => s.find.id === one.find.id);
    if (!spot) return;
    spot.found = true;
    spot.shake = 1;
    spot.open = 1;
    const { object } = makeTrinket(spot.find);
    const size = SIZES[spot.find.slot];
    const middle = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
    object.position.copy(middle).multiplyScalar(-size);
    object.scale.setScalar(size);
    const holder = new THREE.Group();
    holder.add(object);
    const from = new THREE.Vector3(spot.x, spot.y + 0.4, spot.z);
    holder.position.copy(from);
    this.object.add(holder);
    this.showing = { object: holder, age: 0, from };
    sparks.burst(from.clone().setY(from.y + 0.5), 34, [0xffe066, 0xffffff, 0xff9ccb], 'star', 0.24, 2.2, 1.3, -1.6);
    sound.play('win');
  }

  put(): void {
    if (!this.showing) return;
    const { object } = this.showing;
    object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    object.removeFromParent();
    this.showing = null;
  }

  update(dt: number, time: number, at: THREE.Vector3, sparks: Particles): void {
    this.glint -= dt;
    const twinkle = this.glint < 0;
    if (twinkle) this.glint = 1.5;
    for (const one of this.spots) {
      const far = Math.hypot(one.x - at.x, one.z - at.z);
      const wriggle = !one.found && far < 7 && (time + one.x) % 3.2 < 0.5 ? 0.06 : 0;
      one.shake = Math.max(0, one.shake - dt * 1.4);
      one.lid.rotation.z = Math.sin(time * 34) * (wriggle + one.shake * 0.14);
      if (one.cover !== 'bush') one.object.scale.y = damp(one.object.scale.y, one.found ? (one.cover === 'mound' ? 0.3 : 0.62) : 1, 6, dt);
      if (!twinkle || one.found || far > GLINT) continue;
      sparks.add({ at: new THREE.Vector3(one.x + range(Math.random, -0.4, 0.4), one.y + range(Math.random, 0.5, 1.1), one.z + range(Math.random, -0.4, 0.4)), going: [0, 0.3, 0], color: 0xfff3a8, size: 0.26, life: 1.2, shape: 'star' });
    }
    if (!this.showing) return;
    this.showing.age += dt;
    const rise = 1 - Math.exp(-3.5 * this.showing.age);
    const { object, from } = this.showing;
    object.position.set(from.x, from.y + rise * 1.25 + Math.sin(time * 2) * 0.05, from.z);
    object.rotation.y = time * 1.1;
    object.scale.setScalar(0.2 + 0.8 * rise);
  }

  dispose(): void {
    this.put();
  }
}
