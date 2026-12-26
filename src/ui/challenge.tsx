import type { ReactNode } from 'react';
import { useCell } from '../engine/cell';
import type { Game } from '../game';
import type { Challenge } from '../games/challenge/challenge';
import { CHALLENGE_LENGTH, CHALLENGE_PASS, score } from '../maths/challenge';
import { teachersOf } from '../island/islanders';
import { skillById } from '../maths/skills';
import { wearFor } from '../art/wear';
import { getLevel } from '../save/cats';
import { lighthouseState, xpToOpen } from '../save/xp';
import { Icon } from './icons';
import { Button, Sheet, XpBar } from './parts';
import { PlacePicture } from './place-picture';
import { Leave } from './play';
import { QuestionCard } from './question';

function Practise({ skills, character }: { skills: string[]; character: string | null }): ReactNode {
  const helpers = teachersOf(skills, character);
  if (!helpers.length) return null;
  return (
    <div className="practise">
      <p>{helpers.length === 1 ? 'This islander can help you practise:' : 'These islanders can help you practise:'}</p>
      <ul>
        {helpers.map(({ name, where, skills: help }) => (
          <li key={name}>
            <span><b>{name}</b>, {where}</span>
            <ul className="tags">{help.map((id) => <li key={id}>{skillById(id).name}</li>)}</ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LighthousePanel({ game }: { game: Game }): ReactNode {
  const save = useCell(game.save);
  const { level, place, xp, practise, character } = save;
  const state = lighthouseState(save);
  const need = xpToOpen(level);
  const next = state === 'finished' ? null : getLevel(level + 1);
  return (
    <Sheet title="The lighthouse" onClose={() => game.open(null)}>
      {!next ? <p>Its light is on, and every island is open. Well done!</p> : place < level ? (
        <>
          <p>This light is already on. The next one to light is on {getLevel(level).name}.</p>
          <XpBar xp={xp} need={need} />
          <Button tone="coral" big onClick={() => game.travel(level, 'lighthouse')}>Go to {getLevel(level).name}</Button>
        </>
      ) : (
        <>
          <div className="opened">
            <PlacePicture level={level + 1} />
            <div>
              <h3>{state === 'collect' ? `${next.name} is next` : `Light the way to ${next.name}`}</h3>
              <p>Answer {CHALLENGE_LENGTH} questions here. Get {CHALLENGE_PASS} right and the light shows the way to a new island.</p>
            </div>
          </div>
          {state === 'collect' && (
            <>
              <XpBar xp={xp} need={need} />
              <p>Earn {need - xp} more XP to start. Every right answer in a game gives you some.</p>
            </>
          )}
          {state === 'ready' && (
            <>
              <p className="note">One try at each question, and no hints. You can come back if you miss it.</p>
              <Button tone="coral" big onClick={() => void game.challenge()}>Start the challenge</Button>
            </>
          )}
          {state === 'resting' && (
            <>
              <p className="note hint">Finish one game, then you can try again.</p>
              <Practise skills={practise} character={character} />
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

export function ChallengeScreen({ game, world }: { game: Game; world: Challenge }): ReactNode {
  const { phase, marks, question, won } = useCell(world.view);
  const { readAloud, level, practise, character } = useCell(game.save);
  const right = score(marks);
  return (
    <>
      <div className="top-bar">
        {phase === 'ask' ? <Leave onLeave={() => void game.home('lighthouse')} warning="You can start the challenge again any time." /> : <span />}
        {phase === 'done' ? <span /> : <span className="chip"><Icon.bulb />{right} lit, {CHALLENGE_PASS} needed</span>}
      </div>
      {phase === 'ask' && (
        <div className="beside">
          <QuestionCard key={marks.length} question={question} save={game.save} readAloud={readAloud} title={`Question ${marks.length + 1} of ${CHALLENGE_LENGTH}`} asking="challenge" onDone={(correct) => world.answered(correct)} />
        </div>
      )}
      {phase === 'done' && won && (
        <section className="side-panel card" aria-label="You did it">
          <h2>{getLevel(level).name} is open!</h2>
          <p>You got {right} of {CHALLENGE_LENGTH} right, and the light is on.</p>
          <div className="opened">
            <PlacePicture level={level} />
            <div>
              <h3>Island {level}</h3>
              <p>New cats to find, and new clothes: {wearFor(level).map((w) => w.name).join(', ')}.</p>
            </div>
          </div>
          <Button tone="coral" big onClick={() => game.travel(level)}>Go to {getLevel(level).name}</Button>
          <Button onClick={() => void game.home('lighthouse')}>Stay here for now</Button>
        </section>
      )}
      {phase === 'done' && !won && (
        <section className="side-panel card" aria-label="Not this time">
          <h2>{right} of {CHALLENGE_LENGTH} lit!</h2>
          <p>You need {CHALLENGE_PASS} to light the lamp. Finish one game, then come back and try again.</p>
          <Practise skills={practise} character={character} />
          <Button tone="coral" big onClick={() => void game.home('lighthouse')}>Back to the island</Button>
        </section>
      )}
    </>
  );
}
