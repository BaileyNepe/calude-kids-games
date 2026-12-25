import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import type { Door, Walk } from '../island/walk';
import { ACTS } from '../live/protocol';
import { isFocused, topicsOn } from '../maths/learner';
import { getCat } from '../save/cats';
import { GAMES } from '../save/save';
import { lighthouseState, xpToOpen } from '../save/xp';
import { Icon } from './icons';
import { Button, Stick } from './parts';
import { Talking } from './talk';

const PLACES: Record<Door, { name: string; go: string }> = {
  dive: { name: 'Treasure Dive', go: 'Dive for treasure' },
  potion: { name: 'Magic Potion', go: 'Brew a potion' },
  dash: { name: 'Dolphin Dash', go: 'Ride a dolphin' },
  stones: { name: 'Stepping Stones', go: 'Hop across' },
  market: { name: 'Market Stall', go: 'Run the stall' },
  garden: { name: 'Garden Builder', go: 'Plant a garden' },
  lighthouse: { name: 'Lighthouse', go: 'Look at the lighthouse' },
  shop: { name: 'Mirror', go: 'Try on clothes' },
  cottage: { name: 'Potion cottage', go: 'Go inside' },
  cathouse: { name: 'Cat house', go: 'Go inside' },
  dressing: { name: 'Dressing room', go: 'Go inside' },
  album: { name: 'Cat book', go: 'See all your cats' },
  out: { name: 'Outside', go: 'Go outside' },
};

function Acts({ world, game }: { world: Walk; game: Game }): ReactNode {
  const { me, others } = useCell(game.live.view);
  const [open, setOpen] = useState(false);
  const pick = (id: string): void => {
    world.express(id);
    setOpen(false);
  };
  return (
    <div className="acts" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      {open && (
        <div className="card act-panel" role="group" aria-label="Emotes and dances">
          {me && <p>You are <b>{me}</b>. {others === 0 ? 'Nobody else is here yet.' : others === 1 ? '1 other player is here.' : `${others} other players are here.`}</p>}
          <div className="faces">
            {ACTS.filter((a) => a.kind === 'emote').map((a) => <button key={a.id} type="button" onClick={() => pick(a.id)} aria-label={a.name}>{a.face}</button>)}
          </div>
          <div className="dances">
            {ACTS.filter((a) => a.kind === 'dance').map((a) => <button key={a.id} type="button" onClick={() => pick(a.id)}>{a.name}</button>)}
          </div>
        </div>
      )}
      <Button tone="lilac" onClick={() => setOpen(!open)} label={open ? 'Close emotes' : 'Emotes and dances'}>{open ? <Icon.close /> : <Icon.smile />}<span>Emotes</span></Button>
    </div>
  );
}

function Signs({ world }: { world: Walk }): ReactNode {
  const nodes = useRef(new Map<Door, HTMLButtonElement>());
  useEffect(() => {
    let id = 0;
    const place = (): void => {
      for (const sign of world.signs) {
        const node = nodes.current.get(sign.id);
        if (!node) continue;
        node.style.transform = `translate(${sign.x.toFixed(1)}px, ${sign.y.toFixed(1)}px) translate(${sign.edge === 'left' ? '0' : sign.edge === 'right' ? '-100%' : '-50%'}, -100%)`;
        node.dataset.edge = sign.edge ?? 'none';
        node.style.visibility = sign.shown ? 'visible' : 'hidden';
      }
      id = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(id);
  }, [world]);
  return (
    <div className="signs">
      {world.signs.map(({ id }) => (
        <button key={id} type="button" className="sign" ref={(el) => void (el ? nodes.current.set(id, el) : nodes.current.delete(id))} onClick={() => world.enter(id)}>
          <span className="arrow-left"><Icon.left /></span>
          {PLACES[id].name}
          <span className="arrow-right"><Icon.right /></span>
        </button>
      ))}
    </div>
  );
}

export function IslandScreen({ world, game }: { world: Walk; game: Game }): ReactNode {
  const { near, friend, chat, cat, owner, news } = useCell(world.view);
  const { others } = useCell(game.live.view);
  const save = useCell(game.save);
  const state = lighthouseState(save);
  const first = GAMES.every((g) => save.finished[g] === 0);
  const [walked, setWalked] = useState(false);
  useEffect(() => {
    const id = setInterval(() => world.walked > 2 && setWalked(true), 400);
    return () => clearInterval(id);
  }, [world]);
  const pal = cat ? getCat(cat) : undefined;
  if (chat) return <Talking key={chat.id} world={world} game={game} friend={chat} />;
  return (
    <>
      <Signs world={world} />
      <div className="top-bar">
        <div className="tally">
          <span className="chip"><Icon.coin />{save.coins}</span>
          <Button onClick={() => game.open('places')} className="where" label={`Island ${save.place}. ${state === 'collect' ? `${save.xp} of ${xpToOpen(save.level)} XP` : ''} See all islands`}>
            <Icon.map />
            <span className="stack"><span>Island {save.place}</span>{state !== 'finished' && <i className={state === 'ready' ? 'full' : ''}><b style={{ transform: `scaleX(${save.xp / xpToOpen(save.level)})` }} /></i>}</span>
          </Button>
          {others > 0 && <span className="chip here"><i />{others}<span>{others === 1 ? 'player here' : 'players here'}</span></span>}
        </div>
        <nav>
          <Button onClick={() => game.open('topics')} label="Topics"><Icon.chart /><span>Topics</span>{isFocused(save.learner) && <em className="badge">{topicsOn(save.learner).length}</em>}</Button>
          <Button onClick={() => game.open('settings')} label="Settings"><Icon.gear /><span>Settings</span></Button>
        </nav>
      </div>
      <Stick input={world.input} />
      <Acts world={world} game={game} />
      <div className="prompt-bar" aria-live="polite">
        {news && <p className="speech news"><Icon.cat />{news}</p>}
        {first && !walked && !friend && !near ? <p className="tip"><span className="for-mouse">Walk with the arrow keys, or click where you want to go.</span><span className="for-touch">Tap where you want to go, or use the stick.</span></p>
          : near || friend || pal ? (
            <div className="prompts">
              {friend && <Button tone="teal" big onClick={() => world.talk()}><Icon.talk />Talk to {friend.name}</Button>}
              {near ? <Button tone="coral" big onClick={() => world.enter(near)}>{PLACES[near].go}</Button>
                : pal && <Button tone="sun" onClick={() => world.petNearest()}>{owner ? `Pet ${owner}'s cat` : `Pet ${pal.name}`}</Button>}
            </div>
          ) : null}
      </div>
    </>
  );
}
