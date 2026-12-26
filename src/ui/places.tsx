import { useState, type ReactNode } from 'react';
import { wearFor } from '../art/wear';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import { catsForLevel, getLevel, levelProgress, LEVELS } from '../save/cats';
import { islandFor } from '../save/islands';
import { lighthouseState, worth, xpToOpen } from '../save/xp';
import { findsFor } from '../save/finds';
import { Icon } from './icons';
import { GAME_NAMES, listOf } from './names';
import { Button, Sheet, XpBar } from './parts';
import { PlacePicture } from './place-picture';

export function Places({ game }: { game: Game }): ReactNode {
  const save = useCell(game.save);
  const { level, place, cats, xp, found } = save;
  const [open, setOpen] = useState(place);
  const chosen = getLevel(open);
  const { have, total } = levelProgress(cats, open);
  const state = lighthouseState(save);
  const locked = open > level;
  const { games } = islandFor(open);
  const finds = findsFor(open);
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
          <p>{games.length > 3 ? `All ${games.length} games are here.` : `Games: ${listOf(games.map((g) => GAME_NAMES[g]))}.`} Each right answer earns {worth(open).right} XP.</p>
          <p>{locked ? `${catsForLevel(open).length} new cats live here, and ${finds.length} decorations are hidden. Light the lighthouse to open it.` : `${have} of ${total} cats found, and ${finds.filter((f) => found.includes(f.id)).length} of ${finds.length} hidden decorations.`} Clothes: {listOf(wearFor(open).map((w) => w.name))}.</p>
        </div>
        {locked ? <span className="with-you">Locked</span> : open === place ? <span className="with-you">You are here</span> : <Button tone="coral" onClick={() => game.travel(open)}>Go to {chosen.name}</Button>}
      </div>
    </Sheet>
  );
}
