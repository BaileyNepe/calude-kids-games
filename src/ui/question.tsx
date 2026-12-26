import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { sound } from '../engine/sound';
import { num } from '../maths/rational';
import { isLittle } from '../maths/learner';
import { goBackTo } from '../maths/lessons';
import { answerText, check, choices, NOT_YET } from '../maths/questions';
import { skillById } from '../maths/skills';
import type { Choice, Question, Reply } from '../maths/types';
import type { SaveBox } from '../save/save';
import { Icon } from './icons';
import { Maths } from './maths';
import { howTo, read, rightLine, spokenPrompt } from '../maths/words';
import { Ask, Button, ReadButton, Sorter, Steps, Tries, useReadAloud } from './parts';
import { Grid, isBig, Picture, showsWithHint, showsWithQuestion } from './picture';
import { wordArt } from './pictures/ink';

type Stage = { name: 'ask' } | { name: 'retry'; why: string; said: string } | { name: 'right'; note: string } | { name: 'learn'; why: string; said: string } | { name: 'noted'; correct: boolean };
export type Asking = 'play' | 'challenge' | 'find' | 'lesson';

const NOTED_FOR = 850;
const SHORT = 12;

interface CardProps {
  question: Question;
  save: SaveBox;
  readAloud: boolean;
  title: string;
  asking?: Asking;
  little?: boolean;
  onDone: (clean: boolean, solved: boolean) => void;
}

function Keypad({ question, value, onValue, onEnter }: { question: Extract<Question, { kind: 'number' }>; value: string; onValue: (v: string) => void; onEnter: () => void }): ReactNode {
  const press = (key: string): void => {
    if (key === 'back') onValue(value.slice(0, -1));
    else if (key === '-') onValue(value.startsWith('-') ? value.slice(1) : `-${value}`);
    else if (key === '.' && (value.split('/').at(-1)!.includes('.') || value.includes('/'))) return;
    else if (key === '/' && (value.includes('/') || !/\d$/.test(value) || value.includes('.'))) return;
    else if (value.length < 10) onValue(value + key);
  };
  useEffect(() => {
    const type = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[\d./-]$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('back');
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) onEnter();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', type);
    return () => window.removeEventListener('keydown', type);
  });
  const { unit } = question;
  return (
    <div className="answer-area">
      <output className="typed" aria-label="Your answer">
        {unit === '$' && <b>$</b>}
        {value ? <Maths>{value.endsWith('/') ? `${value}?` : value}</Maths> : <i>?</i>}
        {unit && unit !== '$' && <b><Maths>{unit}</Maths></b>}
      </output>
      <div className="keypad">
        {['7', '8', '9', '4', '5', '6', '1', '2', '3', '-', '0', '.'].map((k) => (
          <button key={k} type="button" onClick={() => press(k)} aria-label={k === '-' ? 'minus' : k === '.' ? 'point' : k}>
            {k === '-' ? '−' : k}
          </button>
        ))}
        <button type="button" onClick={() => press('/')} aria-label="fraction line" className="tall">
          <Icon.fraction />
        </button>
        <button type="button" onClick={() => press('back')} aria-label="delete" className="tall">
          <Icon.back />
        </button>
      </div>
    </div>
  );
}

export function NumberLine({ min, max, value, onValue, reveal, still = reveal !== undefined }: { min: number; max: number; value: number; onValue: (v: number) => void; reveal?: number; still?: boolean }): ReactNode {
  const share = (v: number): string => `calc(18px + (100% - 36px) * ${(v - min) / (max - min)})`;
  return (
    <div className="number-line">
      <input type="range" min={min} max={max} step={(max - min) / 400} value={value} onChange={(e) => onValue(Number(e.target.value))} aria-label="Slide to where the number goes" disabled={still} />
      {reveal !== undefined && <i className="reveal" style={{ left: share(reveal) }} />}
      <div><b>{min}</b><b>{max}</b></div>
    </div>
  );
}

export function QuestionCard({ question, save, readAloud, title, asking = 'play', little, onDone }: CardProps): ReactNode {
  const [tapping] = useState(little ?? isLittle(save.get().learner));
  const [stage, setStage] = useState<Stage>({ name: 'ask' });
  const [hinted, setHinted] = useState(false);
  const [typed, setTyped] = useState('');
  const [spot, setSpot] = useState<number>(question.kind === 'line' ? question.min : 0);
  const [touched, setTouched] = useState(false);
  const [order, setOrder] = useState<number[]>(question.kind === 'order' ? question.items.map((_, i) => i) : []);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [picked, setPicked] = useState<string | number | null>(null);
  const [missed, setMissed] = useState(false);
  const [gone, setGone] = useState<(string | number)[]>([]);
  const offered = useMemo<Choice[]>(() => (question.kind === 'number' || question.kind === 'text' ? choices(question) : []), [question]);
  const step = asking === 'lesson' ? goBackTo(question) : null;
  const guided = asking === 'play' || asking === 'lesson';
  const spoken = spokenPrompt(question);
  const aloud =
    stage.name === 'ask' ? (hinted ? question.hint : spoken)
    : stage.name === 'retry' ? `${stage.why === NOT_YET ? 'Not quite.' : stage.why} ${question.hint} ${step ?? ''}`
    : stage.name === 'learn' ? `The answer is ${answerText(question)}. ${question.steps.join('. ')}`
    : '';
  useReadAloud(readAloud, aloud);
  useEffect(() => {
    if (stage.name !== 'noted') return;
    const id = setTimeout(() => onDone(stage.correct, stage.correct), NOTED_FOR);
    return () => clearTimeout(id);
  }, [stage]);

  const picking = question.kind === 'text' || (question.kind === 'number' && (tapping || stage.name === 'retry'));
  const reply: Reply | null =
    question.kind === 'line' ? (touched ? spot : null)
    : question.kind === 'order' ? order
    : question.kind === 'point' ? point
    : question.kind === 'mistake' ? (picked as number | null)
    : picking ? (picked as string | null)
    : /\d$/.test(typed) ? typed : null;

  const saying = (given: Reply): string =>
    question.kind === 'point' && Array.isArray(given) ? `(${given[0]}, ${given[1]})`
    : question.kind === 'number' || question.kind === 'text' ? `${given}`
    : question.kind === 'mistake' ? `line ${Number(given) + 1}` : '';

  const note = (correct: boolean): void => {
    sound.play(correct ? 'right' : 'pop');
    setStage({ name: 'noted', correct });
  };
  const submit = (given: Reply | null = reply): void => {
    if (given === null || (stage.name !== 'ask' && stage.name !== 'retry')) return;
    const choice = picking ? offered.find((c) => c.label === given) : undefined;
    const verdict = choice ? { correct: choice.correct, message: choice.correct ? 'Correct' : choice.why } : check(question, given);
    if (asking === 'find') return note(verdict.correct);
    if (stage.name === 'ask') save.answer(question.skill, verdict.correct, hinted);
    else if (verdict.correct) save.mend();
    if (verdict.correct) {
      sound.play('right');
      setStage({ name: 'right', note: verdict.message === 'Correct' || question.kind === 'mistake' ? 'Yes, that’s it!' : verdict.message });
      return;
    }
    sound.play('wrong');
    setMissed(true);
    if (stage.name === 'retry' || asking === 'challenge') return setStage({ name: 'learn', why: verdict.message, said: saying(given) });
    if (typeof given === 'string' || typeof given === 'number') setGone([...gone, given]);
    setPicked(null);
    setStage({ name: 'retry', why: verdict.message, said: saying(given) });
  };

  const over = stage.name === 'right' || stage.name === 'learn' || stage.name === 'noted';
  const pictured = showsWithQuestion(question) || stage.name === 'learn' || (showsWithHint(question) && (hinted || missed));
  const clean = stage.name === 'right' && !hinted && !missed;
  const finish = (): void => onDone(clean, stage.name === 'right');

  return (
    <section className="card question" role="dialog" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <span className="topic">{skillById(question.skill).name}</span>
        <ReadButton text={spoken} />
      </header>
      <div className="asks">
        <Ask reading={read(question.prompt)} />
        {question.picture && pictured && question.kind !== 'point' && <div className={`picture ${isBig(question.picture) ? 'big' : ''}`}><Picture picture={question.picture} /></div>}
        {stage.name === 'retry' && (
          <div className="note miss" aria-live="polite">
            <h3>{stage.said ? <>Not <Maths>{stage.said}</Maths></> : 'Not quite'}</h3>
            {stage.why !== NOT_YET && <p><Maths>{stage.why}</Maths></p>}
            <p className="with-icon"><Icon.bulb /><span><Maths>{question.hint}</Maths></span></p>
            {step && <p>Start like this: <b><Maths>{step}</Maths></b></p>}
          </div>
        )}
        {!over && <p className="how-to">{stage.name === 'retry' ? <b>One more go. </b> : null}{howTo(question, picking)}</p>}
      </div>

      <div className="answers">
        {!over && question.kind === 'number' && !picking && <Keypad question={question} value={typed} onValue={setTyped} onEnter={() => submit()} />}
        {!over && picking && (
          <div className={`choices ${offered.some((c) => c.label.length > SHORT) ? '' : tapping && offered.every((c) => c.label.length <= 6) ? 'large' : 'short'}`}>
            {offered.map((c) => (
              <button key={c.label} type="button" className={picked === c.label ? 'chosen' : ''} disabled={gone.includes(c.label)} aria-pressed={picked === c.label} onClick={() => { sound.play('tap'); setPicked(c.label); }}>
                {wordArt(c.label) && <svg viewBox="0 0 40 40" aria-hidden="true">{wordArt(c.label)}</svg>}
                <span><Maths>{c.label}</Maths></span>
              </button>
            ))}
          </div>
        )}
        {question.kind === 'line' && <NumberLine min={question.min} max={question.max} value={spot} onValue={(v) => { setSpot(v); setTouched(true); }} {...(over ? { reveal: num(question.target) } : {})} />}
        {!over && question.kind === 'order' && (
          <Sorter items={question.items.map((i) => ({ name: i.label, label: <Maths>{i.label}</Maths> }))} order={order} onOrder={setOrder} low="smallest" high="biggest" />
        )}
        {question.kind === 'point' && <div className="picture wide"><Grid size={question.size} {...(question.from ? { from: question.from } : {})} points={stage.name === 'learn' ? [question.target] : []} picked={stage.name === 'learn' ? null : point} {...(over ? {} : { onPick: setPoint })} /></div>}
        {question.kind === 'mistake' && (
          <ol className="working">
            {question.lines.map((line, i) => (
              <li key={line}>
                <button type="button" className={over && i === question.wrongLine ? 'wrong-line' : picked === i ? 'chosen' : ''} disabled={over || gone.includes(i)} aria-pressed={picked === i} onClick={() => { sound.play('tap'); setPicked(i); }}>
                  <Maths>{line}</Maths>
                </button>
              </li>
            ))}
          </ol>
        )}

        <div aria-live="polite">
          {stage.name === 'ask' && hinted && <p className="note hint with-icon"><Icon.bulb /><span><Maths>{question.hint}</Maths></span></p>}
          {stage.name === 'noted' && <p className={`note ${stage.correct ? 'yes' : ''} with-icon`}>{stage.correct ? <><Icon.tick /><span>Yes!</span></> : <span>Thanks! Here comes another one.</span>}</p>}
          {stage.name === 'right' && (
            <div className="note yes">
              <h3><Icon.tick />{stage.note}</h3>
              <p className="answer-line"><Maths>{rightLine(question)}</Maths></p>
            </div>
          )}
          {stage.name === 'learn' && (
            <div className="note learn">
              <h3>The answer is <Maths>{answerText(question)}</Maths></h3>
              {stage.said && <p>You said <Maths>{stage.said}</Maths>. Here’s how to get there.</p>}
              <Steps steps={question.steps} />
            </div>
          )}
        </div>
      </div>

      <footer>
        {!over && guided && <Tries left={stage.name === 'ask' ? 2 : 1} />}
        {!over && asking === 'challenge' && <span className="tries">One try each</span>}
        {!over && asking === 'find' && <Button onClick={() => note(false)}>I’m not sure</Button>}
        {stage.name === 'ask' && !hinted && guided && <Button onClick={() => { sound.play('tap'); setHinted(true); }}><Icon.bulb />Hint</Button>}
        {stage.name === 'noted' ? null : over ? (
          <Button tone="teal" big onClick={finish}>{stage.name === 'learn' ? 'Got it' : asking === 'challenge' ? 'Next' : 'Carry on'}</Button>
        ) : (
          <Button tone="coral" big disabled={reply === null} onClick={() => submit()}>Check</Button>
        )}
      </footer>
    </section>
  );
}
