import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import type { Game } from '../game';
import type { Door } from '../island/doors';
import type { Walk } from '../island/walk';
import { ACTS } from '../live/protocol';
import { isFocused, topicsOn } from '../maths/learner';
import { getCat } from '../save/cats';
import { GAMES } from '../save/save';
import { lighthouseState, xpToOpen } from '../save/xp';
import { FoundCard } from './finds';
import { Icon } from './icons';
import { GAME_NAMES } from './names';
import { Button, Stick } from './parts';
import { Talking } from './talk';
import { Together } from './together';

const PLACES: Record<Door, { name: string; go: string }> = {
  dive: { name: GAME_NAMES.dive, go: 'Dive for treasure' },
  potion: { name: GAME_NAMES.potion, go: 'Brew a potion' },
  dash: { name: GAME_NAMES.dash, go: 'Ride a dolphin' },
  stones: { name: GAME_NAMES.stones, go: 'Hop across' },
  market: { name: GAME_NAMES.market, go: 'Run the stall' },
  garden: { name: GAME_NAMES.garden, go: 'Plant a garden' },
  post: { name: GAME_NAMES.post, go: 'Deliver the letters' },
  bridge: { name: GAME_NAMES.bridge, go: 'Build a bridge' },
  rocket: { name: GAME_NAMES.rocket, go: 'Launch a rocket' },
  balance: { name: GAME_NAMES.balance, go: 'Balance the scales' },
  pyramid: { name: GAME_NAMES.pyramid, go: 'Build a pyramid' },
  factory: { name: GAME_NAMES.factory, go: 'Pack the sweets' },
  lighthouse: { name: 'Lighthouse', go: 'Look at the lighthouse' },
  shop: { name: 'Mirror', go: 'Try on clothes' },
  cottage: { name: 'Cottage', go: 'Go inside' },
  cathouse: { name: 'Cat house', go: 'Go inside' },
  dressing: { name: 'Dressing room', go: 'Go inside' },
  album: { name: 'Cat book', go: 'See all your cats' },
  treasures: { name: 'Dressing-up chest', go: 'Dress up a cat' },
  out: { name: 'Outside', go: 'Go outside' },
};
const COVERS: Record<string, string> = { bush: 'Look in the bush', mound: 'Dig in the sand', crate: 'Open the crate' };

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
    const sizes = new Map<Door, { w: number; h: number }>();
    const place = (): void => {
      const taken: { x: number; y: number; w: number; h: number }[] = [];
      for (const sign of [...world.signs].sort((a, b) => a.far - b.far)) {
        const node = nodes.current.get(sign.id);
        if (!node) continue;
        let { y } = sign;
        if (sign.shown && !sign.edge) {
          const size = sizes.get(sign.id) ?? { w: node.offsetWidth, h: node.offsetHeight };
          sizes.set(sign.id, size);
          const hit = (): (typeof taken)[number] | undefined => taken.find((t) => Math.abs(t.x - sign.x) < (t.w + size.w) / 2 && Math.abs(t.y - y) < t.h - 0.5);
          for (let other = hit(); other; other = hit()) y = other.y - other.h;
          taken.push({ x: sign.x, y, ...size });
        }
        node.style.transform = `translate(${sign.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(${sign.edge === 'left' ? '0' : sign.edge === 'right' ? '-100%' : '-50%'}, -100%)`;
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
  const { near, friend, chat, cat, owner, news, cover, prize, player, choosing } = useCell(world.view);
  const { others } = useCell(game.live.view);
  const invite = useCell(game.live.invite);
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
  if (prize) return <FoundCard game={game} world={world} id={prize} />;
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
      <Together world={world} game={game} />
      <div className="prompt-bar" aria-live="polite">
        {news && <p className="speech news">{news.cat && <Icon.cat />}{news.text}</p>}
        {invite || choosing ? null : first && !walked && !player && !friend && !near && !cover ? <p className="tip"><span className="for-mouse">Walk with the arrow keys, or click where you want to go. Scroll to zoom.</span><span className="for-touch">Tap to walk, or use the stick. Pinch to zoom.</span></p>
          : near || cover || friend || pal || player ? (
            <div className="prompts">
              {player && <Button tone="lilac" big onClick={() => { sound.play('tap'); world.choose(player); }}><Icon.pals /><span className="roomy">Play with {player.name}</span><span className="snug">Play together</span></Button>}
              {friend && <Button tone="teal" big onClick={() => world.talk()}><Icon.talk />Talk to {friend.name}</Button>}
              {near ? <Button tone="coral" big onClick={() => world.enter(near)}>{PLACES[near].go}</Button>
                : cover ? <Button tone="coral" big onClick={() => world.search()}><Icon.search />{COVERS[cover]}</Button>
                : pal && <Button tone="sun" onClick={() => world.petNearest()}>{owner ? <><span className="roomy">Pet {owner}’s cat</span><span className="snug">Pet their cat</span></> : `Pet ${pal.name}`}</Button>}
            </div>
          ) : null}
      </div>
    </>
  );
}
