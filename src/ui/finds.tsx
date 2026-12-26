import { useState, type ReactNode } from 'react';
import { catShot, findShot } from '../art/portraits';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import type { Walk } from '../island/walk';
import { getCat, getLevel } from '../save/cats';
import { FIND_SLOTS, findById, FINDS, findsFor, type FindSlot } from '../save/finds';
import { Icon } from './icons';
import { Button, Photo, Sheet } from './parts';

const KINDS: Record<FindSlot, string> = { head: 'Hats', face: 'Glasses', neck: 'Collars', back: 'Wings and capes' };
const BARE: Record<FindSlot, string> = { head: 'No hat', face: 'No glasses', neck: 'No collar', back: 'Nothing' };

export function FoundCard({ game, world, id }: { game: Game; world: Walk; id: string }): ReactNode {
  const { found } = useCell(game.save);
  const find = findById(id)!;
  const here = findsFor(find.place);
  const have = here.filter((f) => found.includes(f.id)).length;
  const { name } = game.buddy;
  return (
    <section className="card found" aria-label="You found something">
      <h2>{find.name}</h2>
      <p>You found it! {have === here.length ? `That is everything hidden on ${getLevel(find.place).name}.` : `That is ${have} of ${here.length} hidden on ${getLevel(find.place).name}.`}</p>
      <footer>
        <Button onClick={() => world.keepFound()}>Keep looking</Button>
        <Button tone="coral" big onClick={() => game.wearFound(id)}>Put it on {name}</Button>
      </footer>
    </section>
  );
}

export function DressUp({ game, first, title = 'Dress up', onClose }: { game: Game; first?: string; title?: string; onClose: () => void }): ReactNode {
  const save = useCell(game.save);
  const [who, setWho] = useState(first ?? save.buddy ?? save.cats[0] ?? '');
  const [slot, setSlot] = useState<FindSlot>('head');
  const cat = getCat(who);
  if (!cat) return null;
  const dressed = game.withOutfit(cat);
  const wearing = save.outfits[who]?.[slot] ?? null;
  const step = (by: number): void => setWho(save.cats[(save.cats.indexOf(who) + by + save.cats.length) % save.cats.length]!);
  const items = FINDS.filter((f) => f.slot === slot).sort((a, b) => Number(save.found.includes(b.id)) - Number(save.found.includes(a.id)) || a.place - b.place);
  return (
    <Sheet title={title} wide onClose={onClose}>
      <p className="lead">{save.found.length} of {FINDS.length} decorations found. {save.found.length === FINDS.length ? 'That is every one!' : 'They are hidden on the islands. Look for bushes, sand piles and crates that wobble.'}</p>
      <div className="dress-up">
        <div className="model">
          <Photo renderer={game.stage.renderer} shot={catShot(dressed, 420, slot === 'back' ? 'back' : 'front')} />
          <div className="spread">
            <button type="button" className="round" disabled={save.cats.length < 2} onClick={() => step(-1)} aria-label="Last cat"><Icon.left /></button>
            <b>{cat.name}</b>
            <button type="button" className="round" disabled={save.cats.length < 2} onClick={() => step(1)} aria-label="Next cat"><Icon.right /></button>
          </div>
        </div>
        <div className="choose">
          <div className="tabs" role="tablist" aria-label="Kinds of decoration">
            {FIND_SLOTS.map((s) => <button key={s} type="button" role="tab" aria-selected={s === slot} onClick={() => setSlot(s)}>{KINDS[s]}</button>)}
          </div>
          <div className="finds">
            <button type="button" aria-pressed={wearing === null} onClick={() => game.dressCat(who, slot, null)}><span className="bare"><Icon.close /></span><span>{BARE[slot]}</span></button>
            {items.map((f) => save.found.includes(f.id) ? (
              <button key={f.id} type="button" aria-pressed={wearing === f.id} onClick={() => game.dressCat(who, slot, wearing === f.id ? null : f.id)}>
                <Photo renderer={game.stage.renderer} shot={findShot(f)} />
                <span>{f.name}</span>
              </button>
            ) : (
              <div key={f.id} className="unseen">
                <span className="bare">?</span>
                <span>{f.place > save.level ? <><Icon.lock />Island {f.place}</> : `On ${getLevel(f.place).name}`}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
