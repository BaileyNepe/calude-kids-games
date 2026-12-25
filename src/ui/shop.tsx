import { useEffect, useState, type ReactNode } from 'react';
import { LOOKS } from '../art/looks';
import { wearShot } from '../art/portraits';
import { dressed, SLOTS, WEAR, wearItem, type Slot, type Wear } from '../art/wear';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import type { Game } from '../game';
import type { Podium } from '../island/podium';
import { getLevel } from '../save/cats';
import { Icon } from './icons';
import { Button, Photo } from './parts';

const RACKS: Record<Slot, string> = { top: 'Tops', legs: 'Trousers', shoes: 'Shoes', head: 'Hats', hair: 'Hair' };
const PLAIN: Record<Slot, string> = { top: 'My own', legs: 'My own', shoes: 'My own', head: 'No hat', hair: 'My own' };

export function ShopScreen({ game, world }: { game: Game; world: Podium }): ReactNode {
  const save = useCell(game.save);
  const [slot, setSlot] = useState<Slot>('top');
  const [trying, setTrying] = useState<Wear>({});
  const base = LOOKS.find((l) => l.id === save.character) ?? LOOKS[0]!;
  const wearing = { ...save.wear, ...trying };
  const outfit = SLOTS.map((s) => wearing[s] ?? '').join();
  useEffect(() => world.change(dressed(base, wearing)), [world, base, outfit]);
  useEffect(() => {
    const canvas = game.stage.renderer.domElement;
    const drag = (e: PointerEvent): void => {
      if (e.buttons) world.spin(e.movementX * 0.012);
    };
    canvas.addEventListener('pointermove', drag);
    return () => canvas.removeEventListener('pointermove', drag);
  }, [game, world]);

  const drop = (which: Slot): Wear => Object.fromEntries(Object.entries(trying).filter(([s]) => s !== which));
  const pick = (id: string | null): void => {
    sound.play('pop');
    if (id === null || save.owned.includes(id)) {
      game.save.putOn(slot, id);
      setTrying(drop(slot));
    } else setTrying({ ...trying, [slot]: id });
  };
  const item = trying[slot] ? wearItem(trying[slot]) : undefined;
  const shut = item !== undefined && item.level > save.level;
  const short = item ? item.price - save.coins : 0;
  const buy = (): void => {
    if (!item || !game.save.buy(item.id)) return;
    setTrying(drop(slot));
    world.cheer(true);
    sound.play('win');
  };
  const shown = wearing[slot] ?? null;
  return (
    <>
      <div className="top-bar">
        <div className="tally">
          <Button onClick={() => void game.visit('dressing')} className="leave"><Icon.home /><span>Back</span></Button>
          <span className="chip"><Icon.coin />{save.coins}</span>
        </div>
      </div>
      <section className="side-panel card clothes" aria-label="Clothes">
        <header className="spread">
          <h2>Clothes</h2>
          <Button onClick={() => void game.pickCharacter()}><Icon.smile />Change character</Button>
        </header>
        <div className="tabs" role="tablist" aria-label="Kinds of clothes">
          {SLOTS.map((s) => <button key={s} type="button" role="tab" aria-selected={s === slot} onClick={() => { sound.play('tap'); setSlot(s); }}>{RACKS[s]}</button>)}
        </div>
        <div className="rack" key={slot}>
          {[null, ...WEAR.filter((w) => w.slot === slot)].map((w) => {
            const mine = !w || save.owned.includes(w.id);
            const on = shown === (w?.id ?? null);
            return (
              <button key={w?.id ?? 'own'} type="button" className={!mine && w.level > save.level ? 'shut' : ''} aria-pressed={on} onClick={() => pick(w?.id ?? null)}>
                <Photo renderer={game.stage.renderer} shot={wearShot(base, w, slot)} />
                <span>{w?.name ?? PLAIN[slot]}</span>
                {mine ? <em className="yours">{on ? 'Wearing' : 'Yours'}</em> : w.level > save.level ? <em className="price dear"><Icon.lock />Island {w.level}</em> : <em className={w.price > save.coins ? 'price dear' : 'price'}><Icon.coin />{w.price}</em>}
              </button>
            );
          })}
        </div>
        <footer aria-live="polite">
          {!item ? <p>Tap anything to try it on. Drag your character to turn them round.</p>
            : shut ? <p><b>{item.name}</b> Comes with island {item.level}, {getLevel(item.level).name}.</p>
            : short > 0 ? <p><b>{item.name}</b> You need {short} more {short === 1 ? 'coin' : 'coins'}. Finish a game to earn some.</p>
            : <><p><b>{item.name}</b> Trying it on.</p><Button tone="coral" big onClick={buy}>Buy for {item.price}</Button></>}
        </footer>
      </section>
    </>
  );
}
