import * as THREE from 'three';
import { Cat } from '../art/cat';
import { LOOKS } from '../art/looks';
import { Person } from '../art/people';
import { dressed } from '../art/wear';
import { erase, writing } from '../engine/writing';
import type { Player } from '../live/protocol';
import { CAT_CATALOG, getCat } from '../save/cats';

export class Partner {
  readonly name: string;
  readonly person: Person;
  readonly cat: Cat;
  private readonly tag: THREE.Sprite;

  constructor({ who, wear, cat, outfit, name }: Player, size = 0.3) {
    const { look, id } = getCat(cat) ?? CAT_CATALOG[0]!;
    this.name = name;
    this.person = new Person(dressed(LOOKS.find((l) => l.id === who) ?? LOOKS[0]!, wear));
    this.cat = new Cat(look, id, outfit);
    this.tag = writing(name, size);
    this.tag.center.set(0.5, 0);
    this.tag.position.y = 1.95;
    this.tag.renderOrder = 7;
    this.person.object.add(this.tag);
  }

  update(dt: number): void {
    this.person.update(dt);
    this.cat.update(dt);
  }

  dispose(): void {
    erase(this.tag);
    this.person.dispose();
    this.cat.dispose();
  }
}
