import * as THREE from 'three';
import { plant } from '../art/nature';
import { Owl } from '../art/owl';
import { makePad, makeRocket } from '../art/rocket';
import { Scales } from '../art/scales';
import { ball, box, paint, solid, tube } from '../art/shape';
import { makePyramid, makeTemple } from '../art/stones';
import { makeFactory } from '../art/sweets';
import { makeStalls, stand } from './buildings';
import { makePatch } from './grounds';
import type { Land, Plot } from './land';
import type { Theme } from './themes';

type Living = (dt: number, time: number) => void;
type Maker = (theme: Theme, live: (one: Living) => void) => THREE.Object3D;

const MAKERS: Record<Exclude<Plot, 'garden' | 'market'>, Maker> = {
  post: ({ leaves, blossom }, live) => {
    const group = new THREE.Group();
    const bark = paint(0xb98a68);
    group.add(solid(tube(0.42, 2.3, 0.3), bark, 0, 1.15, -0.2));
    for (const side of [-1, 1]) {
      const limb = solid(tube(0.13, 1.3, 0.09), bark, side * 0.62, 1.95, -0.2);
      limb.rotation.z = side * -0.95;
      group.add(limb);
    }
    const crown = [paint(leaves[0]!), paint(blossom[0]!), paint(leaves[1 % leaves.length]!)];
    for (const [x, y, z, r, i] of [[0, 3.5, -0.6, 1.15, 0], [-1, 3, -0.7, 0.85, 1], [1, 3.05, -0.6, 0.88, 2], [0.1, 4.1, -0.7, 0.75, 2]] as const) group.add(solid(new THREE.IcosahedronGeometry(r, 2), crown[i]!, x, y, z));
    group.add(solid(box(1.7, 0.1, 1.2), 0xffe0bd, 0, 2.3, 0.2), solid(box(0.9, 0.8, 0.7), 0xfff0dc, 0.25, 2.75, 0), solid(new THREE.ConeGeometry(0.8, 0.5, 4).rotateY(Math.PI / 4), 0xff7f7a, 0.25, 3.4, 0));
    const hole = solid(tube(0.19, 0.04), 0x6a4a5f, 0.25, 2.78, 0.36);
    hole.rotation.x = Math.PI / 2;
    group.add(hole);
    for (let i = 0; i < 6; i++) group.add(solid(box(0.5, 0.05, 0.07), 0xffe0bd, -0.55, 0.35 + i * 0.36, 0.62));
    for (const x of [-0.8, -0.3]) group.add(solid(box(0.06, 2.4, 0.06), 0xc88a55, x, 1.2, 0.66));
    const post = solid(box(0.12, 0.9, 0.12), 0xffffff, 1.15, 0.45, 1);
    const letters = solid(new THREE.CapsuleGeometry(0.2, 0.32, 6, 18).rotateX(Math.PI / 2), 0xff5470, 1.15, 1.02, 1);
    group.add(post, letters, solid(box(0.03, 0.26, 0.12), 0xffd23e, 1.38, 1.18, 1.05));
    const owl = new Owl();
    owl.object.position.set(-0.5, 2.35, 0.45);
    owl.object.scale.setScalar(0.72);
    owl.object.rotation.y = 0.2;
    group.add(owl.object);
    live((dt, time) => owl.update(dt, time));
    return group;
  },
  bridge: () => {
    const group = new THREE.Group();
    const [ice, snow] = [paint(0xbdeeff, { roughness: 0.15 }), paint(0xffffff)];
    group.add(solid(box(1.7, 0.12, 2.2), ice, 0, 0.1, 0));
    for (const side of [-1, 1]) {
      const bank = solid(box(1.2, 0.62, 2.3), snow, side * 1.42, 0.3, 0);
      group.add(bank);
      for (const z of [-0.95, 0.95]) group.add(solid(tube(0.07, 0.9), 0xc88a55, side * 0.92, 0.95, z), solid(ball(0.11), 0xffffff, side * 0.92, 1.44, z));
    }
    const planks = [0xff8fbf, 0xffd24a, 0x6fd6ff, 0x8ee06a, 0xb48bff];
    planks.slice(0, 4).forEach((color, i) => group.add(solid(box(0.4, 0.1, 1.9), color, -0.66 + i * 0.44, 0.67, 0)));
    planks.forEach((color, i) => {
      const spare = solid(box(0.3, 0.1, 0.9 + i * 0.16), color, 2.25 + (i % 2) * 0.05, 0.06 + i * 0.11, 0.3);
      spare.rotation.y = 0.12 * (i % 3) - 0.1;
      group.add(spare);
    });
    group.add(solid(ball(0.36), snow, -1.55, 0.9, -0.35), solid(ball(0.25), snow, -1.55, 1.4, -0.35), solid(new THREE.ConeGeometry(0.045, 0.2, 8).rotateX(Math.PI / 2), 0xff8a3a, -1.55, 1.4, -0.03));
    for (const x of [-0.08, 0.08]) group.add(solid(ball(0.032), 0x2b2350, -1.55 + x, 1.47, -0.13));
    group.add(solid(tube(0.2, 0.2), 0x5b7cff, -1.55, 1.7, -0.35), solid(tube(0.3, 0.04), 0x5b7cff, -1.55, 1.61, -0.35));
    return group;
  },
  rocket: (_, live) => {
    const group = new THREE.Group();
    const { object } = makeRocket();
    object.position.y = 0.24;
    const lamp = paint(0xffe066, { emissive: 0xffc02a });
    group.add(makePad(), object, solid(box(0.7, 0.85, 0.5), 0x7f6fd8, 1.55, 0.42, 1.35), solid(box(0.56, 0.36, 0.05), 0x2b2350, 1.55, 0.62, 1.61), solid(ball(0.08), lamp, 1.55, 0.92, 1.35));
    live((_dt, time) => (lamp.emissiveIntensity = 0.4 + 0.6 * Math.max(0, Math.sin(time * 4))));
    return group;
  },
  balance: (_, live) => {
    const group = makeTemple();
    const scales = new Scales({ tall: 1.75 });
    scales.object.scale.setScalar(0.72);
    scales.object.position.y = 0.34;
    const [a, b] = scales.pans;
    a.add(solid(box(0.42, 0.42, 0.42), 0xff8fbf, 0, scales.dish + 0.2, 0));
    b.add(solid(ball(0.24), 0x6fd6ff, 0, scales.dish + 0.2, 0));
    group.add(scales.object);
    live((dt, time) => {
      scales.goal = Math.sin(time * 0.7) * 0.14;
      scales.update(dt);
    });
    return group;
  },
  pyramid: ({ tufts }) => {
    const group = makePyramid(4.5, 5);
    group.add(solid(box(0.8, 0.95, 0.4), 0xb8743f, 0, 0.47, 2.08), solid(box(0.56, 0.72, 0.1), 0x5a3a45, 0, 0.36, 2.26));
    group.add(solid(box(0.5, 0.5, 0.5), 0xffcf74, 2.35, 0.25, 1.9), solid(box(0.42, 0.42, 0.42), 0xffd98a, 2.3, 0.7, 1.86));
    group.add(plant('Plant_7_Big', [{ x: -2.3, z: 2.1, turn: 0.4, size: 0.8, tint: tufts[0]! }]));
    return group;
  },
  factory: (_, live) => {
    const group = makeFactory();
    const puffs = [0, 1, 2].map((i) => {
      const puff = solid(ball(0.2), paint(0xffffff, { transparent: true, opacity: 0.85, emissive: 0xffd6ee, emissiveIntensity: 0.3 }), -1.2, 3.8, -0.7);
      puff.castShadow = false;
      puff.userData.at = i / 3;
      group.add(puff);
      return puff;
    });
    live((dt) => {
      for (const puff of puffs) {
        const t = (puff.userData.at = (puff.userData.at + dt * 0.28) % 1);
        puff.position.set(-1.2 + Math.sin(t * 6) * 0.12, 3.75 + t * 1.3, -0.7);
        puff.scale.setScalar(0.5 + t * 1.2);
        (puff.material as THREE.MeshStandardMaterial).opacity = 0.85 * (1 - t);
      }
    });
    return group;
  },
};

export class Plots {
  readonly object = new THREE.Group();
  private readonly living: Living[] = [];

  constructor(theme: Theme, land: Land) {
    if (land.stalls.length) this.object.add(makeStalls(land));
    for (const plot of land.plots) {
      if (plot.id === 'market') continue;
      this.object.add(plot.id === 'garden' ? makePatch(theme, land, plot) : stand(MAKERS[plot.id](theme, (one) => this.living.push(one)), land, plot));
    }
  }

  update(dt: number, time: number): void {
    for (const live of this.living) live(dt, time);
  }
}
