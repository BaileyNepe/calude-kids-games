import { useEffect, type ReactNode } from 'react';
import { Cell, useCell } from '../engine/cell';
import type { Game } from '../game';
import { answerText } from '../maths/questions';
import type { Question } from '../maths/types';
import { MAX_LEVEL } from '../save/cats';
import { FINDS } from '../save/finds';
import { GAMES } from '../save/save';
import { xpToOpen } from '../save/xp';
import { GAME_NAMES } from './names';

export const dev = new Cell({ open: false, answers: false });
const NOTHING = new Cell<unknown>(null);

interface Asking {
  question?: Question | null;
  puzzle?: { steps: string[]; blocks?: { fits: boolean }[] } | null;
  recipe?: { steps: string[] } | null;
  steps?: string[];
}

function Answer({ game }: { game: Game }): ReactNode {
  const screen = useCell(game.screen);
  const view = 'world' in screen && 'view' in screen.world ? (screen.world.view as Cell<unknown>) : NOTHING;
  const { question, puzzle, recipe, steps } = (useCell(view) ?? {}) as Asking;
  const blocks = puzzle?.blocks?.flatMap(({ fits }, i) => (fits ? [i + 1] : [])).join(', ');
  const says = blocks ? `Blocks ${blocks}` : question ? answerText(question) : (puzzle ?? recipe)?.steps.at(-1) ?? steps?.at(-1);
  return says ? <p className="dev-answer">{says}</p> : null;
}

export function DevTools({ game }: { game: Game }): ReactNode {
  const { open, answers } = useCell(dev);
  const save = useCell(game.save);
  useEffect(() => {
    const press = (e: KeyboardEvent): void => {
      if (e.code !== 'Backslash' || !e.shiftKey || !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      dev.patch({ open: !dev.get().open });
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
  const jump = (level: number): void => {
    game.save.change({ level, place: level, xp: 0, resting: false });
    void game.home();
  };
  return (
    <>
      {answers && <Answer game={game} />}
      {open && (
        <section className="dev-tools" aria-label="Dev tools">
          <header><b>Dev tools</b><button type="button" onClick={() => dev.patch({ open: false })}>Close</button></header>
          <div>
            <span>Island</span>
            <button type="button" disabled={save.level <= 1} onClick={() => jump(save.level - 1)} aria-label="One island back">−</button>
            <output>{save.level}</output>
            <button type="button" disabled={save.level >= MAX_LEVEL} onClick={() => jump(save.level + 1)} aria-label="One island on">+</button>
            <button type="button" onClick={() => jump(1)}>First</button>
            <button type="button" onClick={() => jump(MAX_LEVEL)}>Last</button>
          </div>
          <div>
            <span>XP {save.xp} of {xpToOpen(save.level)}</span>
            <button type="button" onClick={() => game.save.change({ xp: xpToOpen(save.level), resting: false })}>Fill the bar</button>
          </div>
          <div>
            <span>Coins {save.coins}</span>
            <button type="button" onClick={() => game.save.earn(100)}>+100</button>
            <button type="button" onClick={() => game.save.earn(1000)}>+1000</button>
          </div>
          <div>
            <span>Decorations {save.found.length} of {FINDS.length}</span>
            <button type="button" onClick={() => game.save.change({ found: FINDS.map((f) => f.id) })}>Find all</button>
          </div>
          <div>
            <button type="button" aria-pressed={answers} onClick={() => dev.patch({ answers: !answers })}>{answers ? 'Hide answers' : 'Show answers'}</button>
          </div>
          <div>
            {GAMES.map((g) => <button key={g} type="button" onClick={() => void game.play(g)}>{GAME_NAMES[g]}</button>)}
          </div>
        </section>
      )}
    </>
  );
}
