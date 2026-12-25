import { loadArt } from './art/load';
import { LOOKS, type Look } from './art/looks';
import { dressed } from './art/wear';
import { Cell } from './engine/cell';
import { sound } from './engine/sound';
import { Stage, type World } from './engine/stage';
import { Challenge } from './games/challenge/challenge';
import { Dash } from './games/dash/dash';
import { GATES } from './games/dash/rules';
import { Dive } from './games/dive/dive';
import { Garden } from './games/garden/garden';
import { Market } from './games/market/market';
import { Potion } from './games/potion/potion';
import { BREW } from './games/potion/recipes';
import { Stones } from './games/stones/stones';
import { Harbour } from './island/harbour';
import type { House } from './island/land';
import { Podium } from './island/podium';
import { Room } from './island/room';
import { themeFor, type Theme } from './island/themes';
import type { Door, Walk } from './island/walk';
import { Live } from './live/live';
import { isLittle, LITTLE, placeAt } from './maths/learner';
import { CAT_CATALOG, getCat, type Cat, type RewardResult } from './save/cats';
import { FIRST_CATS, SaveBox, type GameName } from './save/save';

export type Panel = 'cats' | 'places' | 'topics' | 'settings' | 'lighthouse' | null;

export interface Prize extends RewardResult {
  game: GameName;
  earned: number;
  clean: number;
  rounds: number;
  xp: number;
}

export type Screen =
  | { name: 'loading'; done: number; failed: boolean }
  | { name: 'title'; world: Harbour }
  | { name: 'character'; world: Podium }
  | { name: 'age'; world: Podium; again: boolean }
  | { name: 'finder'; world: Podium; age: number | null }
  | { name: 'first-cat'; world: Podium }
  | { name: 'harbour'; world: Harbour }
  | { name: 'house'; world: Room }
  | { name: 'shop'; world: Podium }
  | { name: 'dive'; world: Dive }
  | { name: 'potion'; world: Potion }
  | { name: 'dash'; world: Dash }
  | { name: 'stones'; world: Stones }
  | { name: 'market'; world: Market }
  | { name: 'garden'; world: Garden }
  | { name: 'challenge'; world: Challenge }
  | { name: 'prize'; world: Podium; prize: Prize };

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const frame = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => done()));

export class Game {
  readonly screen = new Cell<Screen>({ name: 'loading', done: 0, failed: false });
  readonly covered = new Cell(true);
  readonly panel = new Cell<Panel>(null);
  readonly save: SaveBox;
  readonly live = new Live();
  private moving = false;
  private xpBefore = 0;

  constructor(readonly stage: Stage) {
    this.save = new SaveBox(window.localStorage);
    const { sound: effects, music } = this.save.get();
    sound.set(effects, music);
    const wake = (): void => sound.wake();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => (document.hidden ? sound.sleep() : sound.wake()));
  }

  async start(): Promise<void> {
    this.screen.set({ name: 'loading', done: 0, failed: false });
    try {
      await loadArt(this.stage.renderer, (done) => this.screen.set({ name: 'loading', done, failed: false }));
    } catch (error) {
      console.error(error);
      this.screen.set({ name: 'loading', done: 0, failed: true });
      return;
    }
    await wait(150);
    await this.go(() => {
      const world = this.harbour();
      world.tour();
      return { name: 'title', world };
    });
  }

  get look(): Look {
    const { character, wear } = this.save.get();
    return dressed(LOOKS.find((l) => l.id === character) ?? LOOKS[0]!, wear);
  }

  get theme(): Theme {
    return themeFor(this.save.get().place);
  }

  get buddy(): Cat {
    const { buddy } = this.save.get();
    return (buddy && getCat(buddy)) || getCat(FIRST_CATS[0]) || CAT_CATALOG[0]!;
  }

  private async go(make: () => Screen & { world: World }): Promise<void> {
    if (this.moving) return;
    this.moving = true;
    this.covered.set(true);
    this.panel.set(null);
    await wait(380);
    const next = make();
    this.live.leave();
    this.stage.show(next.world);
    this.screen.set(next);
    this.meet();
    await frame();
    await frame();
    this.covered.set(false);
    this.moving = false;
  }

  private get cards(): Cat[] {
    const { buddy, cats } = this.save.get();
    const order = [buddy, ...[...cats].reverse().filter((id) => id !== buddy)];
    return order.flatMap((id) => (id ? (getCat(id) ?? []) : []));
  }

  private get walking(): Walk | null {
    const now = this.screen.get();
    return now.name === 'harbour' || now.name === 'house' ? now.world : null;
  }

  private harbour(from?: Door): Harbour {
    const world = new Harbour(this.stage, this.look, this.cards, this.theme, from);
    world.onEnter = (door) => this.enter(door);
    return world;
  }

  private enter(door: Door): void {
    if (door === 'shop') return void this.shop();
    if (door === 'album') return this.open('cats');
    if (door === 'lighthouse') return this.open('lighthouse');
    if (door === 'cottage' || door === 'cathouse' || door === 'dressing') return void this.visit(door);
    const now = this.screen.get();
    if (door === 'out') return void this.home(now.name === 'house' ? now.world.house : undefined);
    void this.play(door);
  }

  visit(house: House): Promise<void> {
    sound.play('tap');
    return this.go(() => {
      const world = new Room(this.stage, this.look, this.cards, this.theme, this.save.get().level, house);
      world.onEnter = (door) => this.enter(door);
      return { name: 'house', world };
    });
  }

  begin(): void {
    const now = this.screen.get();
    if (now.name !== 'title') return;
    if (!this.save.get().character) return void this.pickCharacter();
    now.world.land();
    this.screen.set({ name: 'harbour', world: now.world });
    this.meet();
  }

  private meet(): void {
    const now = this.screen.get();
    const { walking } = this;
    const { others, character, wear } = this.save.get();
    if (!walking || !others) return;
    this.live.enter({ who: character ?? LOOKS[0]!.id, wear, cat: this.buddy.id, ...(now.name === 'house' && { house: now.world.house }), ...walking.spot }, walking.join(this.live));
  }

  pickCharacter(): Promise<void> {
    return this.go(() => {
      const world = new Podium(this.stage, this.theme);
      world.showPerson(this.look);
      return { name: 'character', world };
    });
  }

  tryCharacter(look: Look): void {
    const now = this.screen.get();
    if (now.name !== 'character') return;
    sound.play('pop');
    now.world.showPerson(dressed(look, this.save.get().wear));
  }

  keepCharacter(look: Look): void {
    const now = this.screen.get();
    if (now.name !== 'character') return;
    const fresh = !this.save.get().character;
    this.save.change({ character: look.id });
    if (!fresh) return void this.visit('dressing');
    now.world.cheer();
    this.screen.set({ name: 'age', world: now.world, again: false });
  }

  findLevel(): Promise<void> {
    return this.go(() => {
      const world = new Podium(this.stage, this.theme);
      world.showPerson(this.look);
      return { name: 'age', world, again: true };
    });
  }

  pickAge(age: number | null): void {
    const now = this.screen.get();
    if (now.name !== 'age') return;
    sound.play('tap');
    if (!now.again && age !== null && age <= LITTLE) this.save.change({ readAloud: true });
    this.screen.set({ name: 'finder', world: now.world, age });
  }

  foundLevel(stage: number): void {
    const { learner: old, cats, readAloud } = this.save.get();
    const learner = placeAt(old, stage);
    this.save.change({ learner, readAloud: readAloud || (!cats.length && isLittle(learner)) });
    sound.play('win');
  }

  settled(): void {
    const now = this.screen.get();
    if (now.name !== 'finder') return;
    if (this.save.get().cats.length) return void this.home();
    now.world.showCat(getCat(FIRST_CATS[0])!);
    this.screen.set({ name: 'first-cat', world: now.world });
  }

  tryCat(cat: Cat): void {
    const now = this.screen.get();
    if (now.name !== 'first-cat') return;
    sound.play('meow');
    now.world.showCat(cat);
  }

  keepCat(cat: Cat): void {
    this.save.addCat(cat.id);
    this.save.change({ buddy: cat.id });
    void this.home();
  }

  home(from?: Door): Promise<void> {
    return this.go(() => ({ name: 'harbour', world: this.harbour(from) }));
  }

  shop(): Promise<void> {
    sound.play('tap');
    return this.go(() => {
      const world = new Podium(this.stage, this.theme);
      world.showPerson(this.look);
      return { name: 'shop', world };
    });
  }

  play(game: GameName): Promise<void> {
    sound.play('tap');
    this.xpBefore = this.save.get().xp;
    return this.go(() => {
      switch (game) {
        case 'dive': {
          const world = new Dive(this.stage, this.save, this.buddy);
          world.onDone = (coins, clean, rounds) => void this.finish(game, coins, clean, rounds);
          return { name: game, world };
        }
        case 'dash': {
          const world = new Dash(this.stage, this.save, this.look, this.buddy, this.theme);
          world.onDone = (coins, clean) => void this.finish(game, coins, clean, GATES);
          return { name: game, world };
        }
        case 'potion': {
          const world = new Potion(this.save, this.buddy);
          world.onDone = (coins, clean) => void this.finish(game, coins, clean, BREW.length);
          return { name: game, world };
        }
        case 'stones': {
          const world = new Stones(this.stage, this.save, this.look, this.buddy, this.theme);
          world.onDone = (coins, clean, rounds) => void this.finish(game, coins, clean, rounds);
          return { name: game, world };
        }
        case 'market': {
          const world = new Market(this.stage, this.save, this.look, this.buddy, this.theme);
          world.onDone = (coins, clean, rounds) => void this.finish(game, coins, clean, rounds);
          return { name: game, world };
        }
        case 'garden': {
          const world = new Garden(this.stage, this.save, this.look, this.buddy, this.theme);
          world.onDone = (coins, clean, rounds) => void this.finish(game, coins, clean, rounds);
          return { name: game, world };
        }
      }
    });
  }

  challenge(): Promise<void> {
    sound.play('tap');
    return this.go(() => ({ name: 'challenge', world: new Challenge(this.stage, this.save, this.look, this.buddy, this.theme) }));
  }

  private async finish(game: GameName, earned: number, clean: number, rounds: number): Promise<void> {
    const reward = this.save.finish(game, earned, clean);
    const prize: Prize = { ...reward, game, earned, clean, rounds, xp: this.save.get().xp - this.xpBefore };
    await this.go(() => {
      const world = new Podium(this.stage, this.theme);
      world.showCat(prize.cat, true);
      return { name: 'prize', world, prize };
    });
    sound.play('win');
  }

  open(panel: Panel): void {
    sound.play(panel ? 'tap' : 'pop');
    this.panel.set(panel);
    if (this.walking) this.walking.input.enabled = panel === null;
  }

  travel(place: number): void {
    this.save.visit(place);
    void this.home();
  }

  refresh(): void {
    const now = this.screen.get();
    void (now.name === 'house' ? this.visit(now.world.house) : this.home());
  }

  setOthers(on: boolean): void {
    this.save.change({ others: on });
    if (on) this.meet();
    else {
      this.live.stop();
      this.walking?.part();
    }
    sound.play('tap');
  }

  setSound(part: { sound?: boolean; music?: boolean; readAloud?: boolean }): void {
    this.save.change(part);
    const { sound: effects, music } = this.save.get();
    sound.set(effects, music);
    if (part.sound) sound.play('right');
  }
}
