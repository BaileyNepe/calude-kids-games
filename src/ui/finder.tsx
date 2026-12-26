import { useState, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import type { Podium } from '../island/podium';
import { finderDone, finderQuestion, FINDER_LENGTH, foundStage, noteAnswer, startFinder } from '../maths/finder';
import { ageIn, LITTLE, YEARS } from '../maths/learner';
import { SKILLS, STRANDS } from '../maths/skills';
import { Icon } from './icons';
import { Button } from './parts';
import { QuestionCard } from './question';

export function YearScreen({ game, again }: { game: Game; again: boolean }): ReactNode {
  return (
    <section className="side-panel card" aria-label="What year are you at school?">
      <h2>What year are you at school?</h2>
      <p>Next come {FINDER_LENGTH} quick questions, so the maths fits you.</p>
      <div className="years" role="group" aria-label="Your school year">
        {YEARS.map((year) => <button key={year} type="button" onClick={() => game.pickYear(year)}><span>Year {year}</span><small>age {ageIn(year)}</small></button>)}
      </div>
      <footer className="spread">
        {again ? <Button onClick={() => void game.home()}>Never mind</Button> : <span />}
        <button type="button" className="text-button" onClick={() => game.pickYear(null)}>Skip this one</button>
      </footer>
    </section>
  );
}

const topicsFor = (year: number): string[] => STRANDS.flatMap((strand) => SKILLS.find((s) => s.strand === strand && s.levels.some((l) => l.year === year))?.name ?? []);

export function FinderScreen({ game, world, year }: { game: Game; world: Podium; year: number | null }): ReactNode {
  const { readAloud } = useCell(game.save);
  const [finder, setFinder] = useState(() => startFinder(year));
  const [question, setQuestion] = useState(() => finderQuestion(finder));
  const [found, setFound] = useState<number | null>(null);
  const settle = (level: number): void => {
    game.foundLevel(level);
    world.cheer(true);
    setFound(level);
  };
  const next = (correct: boolean): void => {
    const after = noteAnswer(finder, question.skill, correct);
    setFinder(after);
    if (finderDone(after)) return settle(foundStage(after));
    if (correct) world.cheer();
    setQuestion(finderQuestion(after));
  };
  if (found !== null) {
    return (
      <section className="side-panel card" aria-label="You are ready">
        <h2>You’re ready to play!</h2>
        <p>You’ll start with questions like these.</p>
        <ul className="tags">{topicsFor(found).map((name) => <li key={name}>{name}</li>)}</ul>
        <p>They get harder as you get more right, and easier when you need it.</p>
        <Button tone="coral" big onClick={() => game.settled()}>Carry on</Button>
      </section>
    );
  }
  const at = finder.tried.length;
  return (
    <div className="beside">
      <div className="beside-top">
        <span className="chip dots" role="img" aria-label={`Question ${at + 1} of ${FINDER_LENGTH}`}>{Array.from({ length: FINDER_LENGTH }, (_, i) => <i key={i} className={i < at ? 'on' : ''} />)}</span>
        <Button onClick={() => settle(year ?? finder.at)}>Skip these<Icon.right /></Button>
      </div>
      <QuestionCard key={at} question={question} save={game.save} readAloud={readAloud} title={`Question ${at + 1}`} asking="find" little={finder.at <= LITTLE} onDone={next} />
    </div>
  );
}
