import * as THREE from 'three';
import { Cat } from '../art/cat';
import { breeze, plant, type Spot } from '../art/nature';
import type { Look } from '../art/looks';
import { Person } from '../art/people';
import { daylight } from '../engine/light';
import { damp, makeRng, range } from '../engine/math';
import { Particles } from '../engine/particles';
import { disposeScene, type Stage, type World } from '../engine/stage';
import type { Cat as CatCard } from '../save/cats';
import type { Theme } from './themes';

export class Podium implements World {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 900);
  private readonly light;
  private readonly sparks = new Particles(420);
  private person: Person | null = null;
  private cats: Cat[] = [];
  private pop = 1;
  private party = 0;
  private near = false;
  private wide = 1;

  constructor(stage: Stage, theme: Theme) {
    this.scene.fog = new THREE.Fog(theme.sky.low, 20, 70);
    this.light = daylight(this.scene, stage.renderer, 5, theme);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: theme.land.grass, roughness: 1 }));
    floor.receiveShadow = true;
    this.scene.add(floor);
    const rng = makeRng(5);
    const scatter = (count: number, near: number, far: number, size: [number, number], tints: number[]): Spot[] =>
      Array.from({ length: count }, () => {
        const turn = rng() * 6.28;
        const out = near + Math.sqrt(rng()) * (far - near);
        return { x: Math.sin(turn) * out, z: Math.cos(turn) * out * 0.8 - 1, turn: rng() * 6.28, size: range(rng, ...size), tint: tints[Math.floor(rng() * tints.length)]! };
      }).filter((s) => s.z < 1.6);
    const { tufts, blossom, leaves, bushes } = theme;
    const pick = (list: number[], i: number): number => list[i % list.length]!;
    this.scene.add(
      plant('Grass_Common_Short', scatter(900, 1, 9, [0.12, 0.22], tufts), false),
      plant('Flower_4_Group', scatter(40, 1.8, 7, [0.14, 0.22], [0]), false),
      plant('Flower_3_Group', scatter(70, 1.7, 7, [0.16, 0.25], [0]), false),
      plant('Bush_Common', scatter(12, 4.5, 9, [0.5, 0.9], bushes)),
      plant('Bush_Common_Flowers', scatter(10, 4.2, 8, [0.5, 0.9], tufts)),
      plant('TwistedTree_1', [{ x: -5.6, z: -7, turn: 0.4, size: 0.45, tint: pick(blossom, 0) }]),
      plant('TwistedTree_3', [{ x: 5.8, z: -7.4, turn: 1.2, size: 0.44, tint: pick(blossom, 1) }]),
      plant('CommonTree_3', [{ x: -11, z: -14, turn: 0, size: 1, tint: pick(leaves, 0) }, { x: 12, z: -15, turn: 2, size: 1.1, tint: pick(leaves, 1) }, { x: 1, z: -20, turn: 1, size: 1.2, tint: pick(leaves, 2) }]),
      this.sparks.object,
    );
  }

  showPerson(look: Look, cats: CatCard[] = []): void {
    this.clear();
    this.near = false;
    this.person = new Person(look);
    this.person.play('wave', 0, false);
    this.scene.add(this.person.object);
    this.addCats(cats, 1.05);
    this.pop = 0;
  }

  showCat(card: CatCard, party = false): void {
    this.clear();
    this.near = true;
    this.addCats([card], 1.6);
    this.cats[0]!.play('call');
    this.pop = 0;
    this.party = party ? 2.6 : 0;
  }

  change(look: Look): void {
    const turn = this.person?.object.rotation.y ?? 0;
    this.person?.dispose();
    this.person = new Person(look);
    this.person.object.rotation.y = turn;
    this.scene.add(this.person.object);
    this.pop = 0.55;
  }

  spin(by: number): void {
    if (this.person) this.person.object.rotation.y += by;
  }

  cheer(party = false): void {
    this.person?.play('cheer');
    if (party) this.party = 1.2;
  }

  private addCats(cards: CatCard[], size: number): void {
    cards.forEach((card, i) => {
      const cat = new Cat(card.look, card.id, card.outfit);
      cat.object.scale.setScalar(size);
      cat.object.position.set(cards.length === 1 && this.near ? 0 : i % 2 ? -0.72 : 0.72, 0, 0.15);
      cat.object.rotation.y = this.near ? 0.2 : i % 2 ? 0.3 : -0.3;
      this.scene.add(cat.object);
      this.cats.push(cat);
    });
  }

  private clear(): void {
    this.person?.dispose();
    this.person = null;
    for (const cat of this.cats) cat.dispose();
    this.cats = [];
  }

  update(dt: number, time: number): void {
    breeze.uBreeze.value = time;
    this.pop = damp(this.pop, 1, 9, dt);
    const bounce = 1 + Math.sin(this.pop * Math.PI) * 0.12;
    if (this.person) {
      this.person.object.scale.y = this.person.object.scale.x * (0.85 + 0.15 * this.pop) * bounce;
      this.person.update(dt);
    }
    for (const cat of this.cats) {
      if (this.near) {
        cat.object.scale.setScalar(1.6 * Math.max(0.05, this.pop) * bounce);
        cat.object.rotation.y = 0.15 + Math.sin(time * 0.7) * 0.35;
      }
      cat.update(dt);
    }
    if (this.party > 0) {
      this.party -= dt;
      for (let i = 0; i < 4; i++) {
        this.sparks.add({
          at: new THREE.Vector3(range(Math.random, -2.2, 2.2), 2.8, range(Math.random, -0.8, 0.8)),
          going: [range(Math.random, -0.5, 0.5), range(Math.random, -0.6, 0.2), 0],
          pull: -0.9, drag: 0.5,
          color: [0xff6fa8, 0xffd23e, 0x5fe0d8, 0xb48bf0, 0xffffff][Math.floor(Math.random() * 5)]!,
          size: 0.1, life: 3, shape: Math.random() < 0.3 ? 'star' : 'paper',
        });
      }
    }
    this.sparks.update(dt);
    const portrait = this.wide < 0.85;
    const far = (this.near ? 4 : 5.4) * (portrait ? 1.45 : 1);
    const y = this.near ? 0.45 : 0.78;
    const lift = portrait ? 0.35 : 0;
    this.camera.position.set(0, y + 0.5, far);
    this.camera.lookAt(0, y - lift, 0);
  }

  resize(w: number, h: number): void {
    this.wide = w / h;
    this.camera.aspect = this.wide;
    if (this.wide > 1.1) this.camera.setViewOffset(w, h, w * 0.17, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.clear();
    this.light.dispose();
    this.sparks.dispose();
    disposeScene(this.scene);
  }
}
