import { useEffect, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import type { Dash } from '../games/dash/dash';
import { GATES } from '../games/dash/rules';
import { answerText } from '../maths/questions';
import type { SaveBox } from '../save/save';
import { Icon } from './icons';
import { Button, useReadAloud } from './parts';
import { Leave, Order, spokenOrder, Tally } from './play';
import { QuestionCard } from './question';
import { Racing } from './together';

export function DashScreen({ world, save, onLeave }: { world: Dash; save: SaveBox; onLeave: () => void }): ReactNode {
  const v = useCell(world.view);
  const { readAloud } = useCell(save);
  const { question } = v;
  const gates = v.phase === 'ask' || v.phase === 'leap' || v.phase === 'learn';
  useReadAloud(readAloud, gates && question ? spokenOrder({ ...v, ...question, order: question.prompt }) : '');
  useEffect(() => {
    const busy = v.phase === 'card';
    world.input.enabled = !busy;
  }, [world, v.phase]);
  const over = v.phase === 'finale' || v.phase === 'wait' || v.phase === 'done';
  const { match } = world;
  const passed = v.passed + (v.phase === 'run' && v.right ? 1 : 0);
  return (
    <>
      <div className="top-bar">
        {over ? <span /> : <Leave onLeave={onLeave} />}
        {match ? <Racing match={match} mine={passed} total={GATES} coins={v.coins} /> : <Tally count={passed} total={GATES} coins={v.coins} name="gates passed" />}
      </div>
      {gates && question && (
        <Order
          title={v.phase === 'learn' ? 'Here’s how it works' : v.misses ? 'One more go' : 'Which gate?'}
          how="Steer to the answer, then press Go. No rush."
          question={question} text={question.prompt} message={v.message} right={v.right} hint={question.hint} steps={question.steps}
          hinted={v.hinted} misses={v.misses} done={v.phase === 'leap'} {...(v.phase === 'learn' ? { answer: answerText(question) } : {})} onHint={() => { sound.play('tap'); world.hint(); }}
        />
      )}
      {v.phase === 'run' && v.right && v.message && <p className="cheer" aria-live="polite"><Icon.tick />{v.message}</p>}
      {v.phase === 'run' && v.passed === 0 && !v.message && (
        <p className="cheer tip-line"><span className="for-mouse">Arrow keys to steer. Space to leap.</span><span className="for-touch">Arrows to steer. Leap over the poles.</span></p>
      )}
      {v.phase === 'ready' && <div className={v.message.length > 1 ? 'finale count wordy' : 'finale count'} key={v.message} aria-live="polite"><h1>{v.message}</h1></div>}
      {over && <div className="finale quick"><h1>You made it!</h1>{v.phase === 'wait' && match && <p>{match.friend.name} is still racing</p>}</div>}
      {v.phase === 'wait' && <div className="controls potion"><Button tone="teal" big onClick={() => { sound.play('tap'); world.carryOn(); }}>Don’t wait</Button></div>}
      {(v.phase === 'run' || v.phase === 'ask' || v.phase === 'leap') && (
        <div className="controls dive">
          <div className="steer">
            <button type="button" className="pad-key" aria-label="Left" onPointerDown={() => world.steer(-1)} onKeyDown={(e) => e.key === 'Enter' && world.steer(-1)}><Icon.left /></button>
            <button type="button" className="pad-key" aria-label="Right" onPointerDown={() => world.steer(1)} onKeyDown={(e) => e.key === 'Enter' && world.steer(1)}><Icon.right /></button>
          </div>
          <Button tone="coral" big disabled={v.phase === 'leap'} onClick={() => world.leap()}><Icon.leap />{v.phase === 'run' ? 'Leap' : 'Go!'}</Button>
        </div>
      )}
      {v.phase === 'learn' && <div className="controls potion"><Button tone="teal" big onClick={() => world.carryOn()}>Got it</Button></div>}
      {v.phase === 'card' && question && (
        <div className="veil light">
          <QuestionCard key={v.passed} question={question} save={save} readAloud={readAloud} title="Open the gate" onDone={(clean) => world.answered(clean)} />
        </div>
      )}
    </>
  );
}
