import { useState, type ReactNode } from 'react';
import { wearFor } from '../art/wear';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import { themeFor } from '../island/themes';
import { catsForLevel, getLevel, levelProgress, LEVELS } from '../save/cats';
import { lighthouseState, xpToOpen } from '../save/xp';
import { Icon } from './icons';
import { Button, Sheet, XpBar } from './parts';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

export function PlacePicture({ level }: { level: number }): ReactNode {
  const { sky, land, sea, blossom, leaves } = themeFor(level);
  const id = `sky-${level}`;
  const at = (list: number[], i: number): string => hex(list[i % list.length]!);
  return (
    <svg className="scene" viewBox="0 0 160 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={hex(sky.top)} /><stop offset="1" stopColor={hex(sky.low)} /></linearGradient></defs>
      <rect width="160" height="96" fill={`url(#${id})`} />
      {sky.stars > 0.1 && [[22, 14], [48, 26], [76, 10], [104, 22], [146, 34]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.6" fill="#fff" />)}
      <circle cx="130" cy="20" r="9" fill="#fff6c9" />
      <rect y="62" width="160" height="34" fill={hex(sea.middle)} />
      <ellipse cx="72" cy="76" rx="62" ry="15" fill={hex(land.sand)} />
      <path d="M20 74c6-22 32-28 52-28s46 6 52 28c-20 8-84 8-104 0z" fill={hex(land.grass)} />
      <path d="M44 56V38M100 58V40M72 50V28" stroke="#8a5f52" strokeWidth="4" strokeLinecap="round" />
      <circle cx="44" cy="33" r="11" fill={at(blossom, 0)} />
      <circle cx="72" cy="24" r="13" fill={at(leaves, 1)} />
      <circle cx="100" cy="35" r="11" fill={at(blossom, 2)} />
    </svg>
  );
}

export function Places({ game }: { game: Game }): ReactNode {
  const save = useCell(game.save);
  const { level, place, cats, xp } = save;
  const [open, setOpen] = useState(place);
  const chosen = getLevel(open);
  const { have, total } = levelProgress(cats, open);
  const state = lighthouseState(save);
  const locked = open > level;
  const next = level < LEVELS.length ? getLevel(level + 1) : null;
  return (
    <Sheet title="Islands" wide onClose={() => game.open(null)}>
      {next ? (
        <div className="next-place">
          <p className="lead"><b>{state === 'collect' ? `Next is ${next.name}.` : `${next.name} is one challenge away.`}</b> {state === 'collect' ? 'Fill the bar, then take the challenge at the lighthouse.' : state === 'ready' ? 'Go to the lighthouse to start.' : 'Finish a game, then try the lighthouse again.'}</p>
          <XpBar xp={xp} need={xpToOpen(level)} />
        </div>
      ) : <p className="lead"><b>Every island is open.</b> Go anywhere you like.</p>}
      <div className="places">
        {LEVELS.map((l) => (
          <button key={l.number} type="button" className={l.number > level ? 'locked' : ''} aria-pressed={l.number === open} onClick={() => setOpen(l.number)}>
            <PlacePicture level={l.number} />
            {l.number > level && <span className="padlock"><Icon.lock /></span>}
            {l.number === place && <em>You are here</em>}
            <span><b>{l.number}</b>{l.name}</span>
          </button>
        ))}
      </div>
      <div className="cat-note">
        <div>
          <b>{chosen.name}</b>
          <p>{locked ? `${catsForLevel(open).length} new cats live here. Light the lighthouse to open it.` : `${have} of ${total} cats found.`} Clothes: {wearFor(open).map((w) => w.name).join(', ')}.</p>
        </div>
        {locked ? <span className="with-you">Locked</span> : open === place ? <span className="with-you">You are here</span> : <Button tone="coral" onClick={() => game.travel(open)}>Go to {chosen.name}</Button>}
      </div>
    </Sheet>
  );
}
