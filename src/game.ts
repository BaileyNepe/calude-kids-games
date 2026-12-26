import { loadArt } from './art/load';
import { LOOKS, type Look } from './art/looks';
import { dressed } from './art/wear';
import { Cell } from './engine/cell';
import { sound } from './engine/sound';
import { Stage, type World } from './engine/stage';
import { Balance } from './games/balance/balance';
import { Bridge } from './games/bridge/bridge';
import { Challenge } from './games/challenge/challenge';
import { Dash } from './games/dash/dash';
import { GATES } from './games/dash/rules';
import { Dive } from './games/dive/dive';
import { Factory } from './games/factory/factory';
import { Garden } from './games/garden/garden';
import { Market } from './games/market/market';
import { Post } from './games/post/post';
import { Potion } from './games/potion/potion';
import { BREW } from './games/potion/recipes';
import { Pyramid } from './games/pyramid/pyramid';
import { Rocket } from './games/rocket/rocket';
import { Stones } from './games/stones/stones';
import { Harbour } from './island/harbour';
import type { Door } from './island/doors';
import type { House } from './island/land';
import { Podium } from './island/podium';
import { Room } from './island/room';
import { themeFor, type Theme } from './island/themes';
import type { Walk } from './island/walk';
import { Live } from './live/live';
import type { Match, Winner } from './live/match';
import { isLittle, LITTLE, placeAt } from './maths/learner';
import { CAT_CATALOG, getCat, type Cat, type RewardResult } from './save/cats';
import { findById, type FindSlot } from './save/finds';
import { islandFor } from './save/islands';
import { FIRST_CATS, SaveBox, type GameName } from './save/save';

export type Panel = 'cats' | 'treasures' | 'places' | 'topics' | 'settings' | 'lighthouse' | null;

export interface Prize extends RewardResult {
  game: GameName;
  earned: number;
  clean: number;
  rounds: number;
  xp: number;
  together?: { name: string; won: Winner } | undefined;
}

export type Screen =
  | { name: 'loading'; done: number; failed: boolean }
  | { name: 'title'; world: Harbour }
  | { name: 'character'; world: Podium }
  | { name: 'year'; world: Podium; again: boolean }
  | { name: 'finder'; world: Podium; year: number | null }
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
  | { name: 'post'; world: Post }
  | { name: 'bridge'; world: Bridge }
  | { name: 'rocket'; world: Rocket }
  | { name: 'balance'; world: Balance }
  | { name: 'pyramid'; world: Pyramid }
  | { name: 'factory'; world: Factory }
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
  private readonly zooms = { harbour: 1, house: 1 };
  private xpBefore = 0;

  constructor(readonly stage: Stage) {
    this.save = new SaveBox(window.localStorage);
    const { sound: effects, music } = this.save.get();
    sound.set(effects, music);
    const wake = (): void => sound.wake();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    this.live.onBegin = (match) => void this.playWith(match);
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
    return this.withOutfit((buddy && getCat(buddy)) || getCat(FIRST_CATS[0]) || CAT_CATALOG[0]!);
  }

  withOutfit(cat: Cat): Cat {
    const outfit = this.save.get().outfits[cat.id];
    return outfit ? { ...cat, outfit } : cat;
  }

  private async go(make: () => Screen & { world: World }, match: Match | null = null): Promise<void> {
    if (this.moving) return;
    this.moving = true;
    this.covered.set(true);
    this.panel.set(null);
    await wait(380);
    this.keepZoom();
    const next = make();
    this.live.leave();
    if (this.live.match !== match) this.live.part();
    this.stage.show(next.world);
    this.screen.set(next);
    if (next.name === 'harbour' || next.name === 'house') next.world.startZoom(this.zooms[next.name]);
    this.meet();
    await frame();
    await frame();
    this.covered.set(false);
    this.moving = false;
  }

  private keepZoom(): void {
    const now = this.screen.get();
    if (now.name === 'harbour' || now.name === 'house') this.zooms[now.name] = now.world.zoomed;
  }

  private get cards(): Cat[] {
    const { buddy, cats } = this.save.get();
    const order = [buddy, ...[...cats].reverse().filter((id) => id !== buddy)];
    return order.flatMap((id) => {
      const cat = id && getCat(id);
      return cat ? [this.withOutfit(cat)] : [];
    });
  }

  private get walking(): Walk | null {
    const now = this.screen.get();
    return now.name === 'harbour' || now.name === 'house' ? now.world : null;
  }

  private harbour(from?: Door): Harbour {
    const { place, luck, found } = this.save.get();
    const world = new Harbour(this.stage, { look: this.look, cats: this.cards, theme: this.theme, place, games: islandFor(place).games, luck, found, from });
    world.onEnter = (door) => this.enter(door);
    world.onFind = (id) => this.save.discover(id);
    return world;
  }

  private enter(door: Door): void {
    if (door === 'shop') return void this.shop();
    if (door === 'album') return this.open('cats');
    if (door === 'treasures') return this.open('treasures');
    if (door === 'lighthouse') return this.open('lighthouse');
    if (door === 'cottage' || door === 'cathouse' || door === 'dressing') return void this.visit(door);
    const now = this.screen.get();
    if (door === 'out') return void this.home(now.name === 'house' ? now.world.house : undefined);
    void this.play(door);
  }

  visit(house: House): Promise<void> {
    sound.play('tap');
    return this.go(() => {
      const world = new Room(this.stage, this.look, this.cards, this.theme, this.save.get().level, house, islandFor(this.save.get().place).games.includes('potion'));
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
    const { others, plays, character, wear, place } = this.save.get();
    if (!walking || !others) return;
    const { id: cat, outfit } = this.buddy;
    this.live.enter({ who: character ?? LOOKS[0]!.id, wear, cat, place, ...(outfit && { outfit }), ...(plays && { plays: true as const }), ...(now.name === 'house' && { house: now.world.house }), ...walking.spot }, walking.join(this.live));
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
    this.screen.set({ name: 'year', world: now.world, again: false });
  }

  findLevel(): Promise<void> {
    return this.go(() => {
      const world = new Podium(this.stage, this.theme);
      world.showPerson(this.look);
      return { name: 'year', world, again: true };
    });
  }

  pickYear(year: number | null): void {
    const now = this.screen.get();
    if (now.name !== 'year') return;
    sound.play('tap');
    if (!now.again && year !== null && year <= LITTLE) this.save.change({ readAloud: true });
    this.screen.set({ name: 'finder', world: now.world, year });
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
    return this.go(() => this.worldFor(game));
  }

  private playWith(match: Match): Promise<void> | void {
    if (this.moving || !this.walking) return this.live.part();
    sound.play('win');
    this.xpBefore = this.save.get().xp;
    return this.go(() => this.worldFor(match.game, match), match);
  }

  private worldFor(game: GameName, match?: Match): Screen & { world: World } {
    const { stage, save, look, buddy, theme } = this;
    const kit = { stage, save, look, buddy, theme };
    const start = <W extends { onDone: ((coins: number, clean: number, rounds: number) => void) | null }>(world: W): W => {
      world.onDone = (coins, clean, rounds) => void this.finish(game, coins, clean, rounds);
      return world;
    };
    switch (game) {
      case 'dive': return { name: game, world: start(new Dive(stage, save, buddy)) };
      case 'dash': {
        const world = new Dash(stage, save, look, buddy, theme, match);
        world.onDone = (coins, clean) => void this.finish(game, coins, clean, GATES, match && { name: match.friend.name, won: world.won });
        return { name: game, world };
      }
      case 'potion': {
        const world = new Potion(save, buddy);
        world.onDone = (coins, clean) => void this.finish(game, coins, clean, BREW.length);
        return { name: game, world };
      }
      case 'stones': return { name: game, world: start(new Stones(stage, save, look, buddy, theme)) };
      case 'market': return { name: game, world: start(new Market(stage, save, look, buddy, theme)) };
      case 'garden': return { name: game, world: start(new Garden(stage, save, look, buddy, theme)) };
      case 'post': return { name: game, world: start(new Post(kit)) };
      case 'bridge': return { name: game, world: this.bridge(new Bridge({ ...kit, match })) };
      case 'rocket': return { name: game, world: start(new Rocket(kit)) };
      case 'balance': return { name: game, world: start(new Balance(kit)) };
      case 'pyramid': return { name: game, world: start(new Pyramid(kit)) };
      case 'factory': return { name: game, world: start(new Factory(kit)) };
    }
  }

  private bridge(world: Bridge): Bridge {
    const { match } = world;
    world.onDone = (coins, clean, rounds) => void this.finish('bridge', coins, clean, rounds, match && { name: match.friend.name, won: match.view.get().friend?.n ? 'both' : null });
    return world;
  }

  challenge(): Promise<void> {
    sound.play('tap');
    return this.go(() => ({ name: 'challenge', world: new Challenge(this.stage, this.save, this.look, this.buddy, this.theme) }));
  }

  private async finish(game: GameName, earned: number, clean: number, rounds: number, together?: Prize['together'] | null): Promise<void> {
    const reward = this.save.finish(game, earned, clean);
    const prize: Prize = { ...reward, game, earned, clean, rounds, xp: this.save.get().xp - this.xpBefore, ...(together && { together }) };
    await this.go(() => {
      const world = new Podium(this.stage, this.theme);
      world.showCat(this.withOutfit(prize.cat), true);
      return { name: 'prize', world, prize };
    });
    sound.play('win');
  }

  dressCat(cat: string, slot: FindSlot, id: string | null): void {
    this.save.dressCat(cat, slot, id);
    this.walking?.dress(cat, this.save.get().outfits[cat] ?? {});
    if (cat === this.buddy.id) this.meet();
    sound.play('pop');
  }

  wearFound(id: string): void {
    const find = findById(id);
    if (!find) return;
    this.dressCat(this.buddy.id, find.slot, id);
    this.walking?.keepFound();
  }

  open(panel: Panel): void {
    sound.play(panel ? 'tap' : 'pop');
    this.panel.set(panel);
    if (this.walking) this.walking.input.enabled = panel === null;
  }

  travel(place: number, door?: Door): void {
    this.save.visit(place);
    void this.home(door);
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

  setPlays(on: boolean): void {
    this.save.change({ plays: on });
    if (!on) this.live.reply(false);
    this.meet();
    sound.play('tap');
  }

  setSound(part: { sound?: boolean; music?: boolean; readAloud?: boolean }): void {
    this.save.change(part);
    const { sound: effects, music } = this.save.get();
    sound.set(effects, music);
    if (part.sound) sound.play('right');
  }
}
