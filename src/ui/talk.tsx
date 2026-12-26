import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import type { Game } from '../game';
import { greeting, ISLANDERS, spokenTopic, type Islander } from '../island/islanders';
import type { Friend, Walk } from '../island/walk';
import { storyFor } from '../maths/story';
import { makeLesson, pickLesson, type Lesson } from '../maths/lessons';
import { pitch } from '../maths/learner';
import { answerText } from '../maths/questions';
import { num } from '../maths/rational';
import { skillById } from '../maths/skills';
import type { Question } from '../maths/types';
import { read, rightLine, spokenPrompt } from '../maths/words';
import { Maths } from './maths';
import { Earned } from './menus';
import { Ask, Button, ReadButton, Steps, useReadAloud } from './parts';
import { Grid, isBig, Picture } from './picture';
import { NumberLine, QuestionCard } from './question';

type Part =
  | { name: 'chat'; line: string }
  | { name: 'none' }
  | { name: 'idea'; lesson: Lesson }
  | { name: 'example'; lesson: Lesson }
  | { name: 'turn'; lesson: Lesson }
  | { name: 'end'; lesson: Lesson; solved: boolean; clean: boolean };

const NEXT = ['First step', 'Next step', 'Last step', 'My turn'];

function Says({ title, text, readAloud, children }: { title: string; text: string; readAloud: boolean; children: ReactNode }): ReactNode {
  useReadAloud(readAloud, text);
  return (
    <section className="side-panel card says" role="dialog" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <ReadButton text={text} />
      </header>
      <p className="line" aria-live="polite"><Maths>{text}</Maths></p>
      {children}
    </section>
  );
}

function Shown({ question, done }: { question: Question; done: boolean }): ReactNode {
  switch (question.kind) {
    case 'line': return <NumberLine min={question.min} max={question.max} value={done ? num(question.target) : question.min} onValue={() => undefined} still />;
    case 'point': return <div className="picture wide"><Grid size={question.size} {...(question.from ? { from: question.from } : {})} points={done ? [question.target] : []} /></div>;
    case 'order': return <ul className="tags numbers">{question.items.map(({ label }) => <li key={label}><Maths>{label}</Maths></li>)}</ul>;
    case 'mistake': return (
      <ol className="working lines">
        {question.lines.map((line, i) => <li key={line} className={done && i === question.wrongLine ? 'wrong-line' : ''}><Maths>{line}</Maths></li>)}
      </ol>
    );
    default: return null;
  }
}

function Example({ lesson: { example }, readAloud, onDone }: { lesson: Lesson; readAloud: boolean; onDone: () => void }): ReactNode {
  const [shown, setShown] = useState(0);
  const { steps, picture, prompt } = example;
  const done = shown === steps.length;
  const spoken = spokenPrompt(example);
  useReadAloud(readAloud, shown ? steps[shown - 1]! : spoken);
  const next = (): void => {
    if (done) return onDone();
    sound.play('pop');
    setShown(shown + 1);
  };
  return (
    <section className="card question example" role="dialog" aria-label="Watch me do one">
      <header>
        <h2>Watch me do one</h2>
        <span className="topic">{skillById(example.skill).name}</span>
        <ReadButton text={shown ? steps.slice(0, shown).join('. ') : spoken} />
      </header>
      <div className="asks">
        <Ask reading={read(prompt)} />
        {picture && example.kind !== 'point' && <div className={`picture ${isBig(picture) ? 'big' : ''}`}><Picture picture={picture} /></div>}
        <Shown question={example} done={done} />
      </div>
      <div className="answers">
        <div className="note learn" aria-live="polite">
          <Steps steps={steps} shown={shown} />
          <p className={`answer-line ${done ? '' : 'later'}`}><Maths>{example.kind === 'mistake' ? `The mistake is on line ${example.wrongLine + 1}` : example.kind === 'number' || example.kind === 'text' ? rightLine(example) : answerText(example)}</Maths></p>
        </div>
      </div>
      <footer>
        <Button tone="coral" big onClick={next}>{NEXT[shown]}</Button>
      </footer>
    </section>
  );
}

const ending = ({ solved, clean, lesson }: Extract<Part, { name: 'end' }>): string =>
  clean ? `You’ve got it! That’s ${spokenTopic(lesson.skill)} for you.`
  : solved ? 'You got there! It gets easier every time you try.'
  : 'That was a tricky one, and that’s fine. We can have another go whenever you like.';

export function Talking({ world, game, friend }: { world: Walk; game: Game; friend: Friend }): ReactNode {
  const save = useCell(game.save);
  const islander: Islander = ISLANDERS.find((i) => i.id === friend.id)!;
  const [part, setPart] = useState<Part>(() => ({ name: 'chat', line: greeting(islander, friend.name, save.taught[friend.id], world.chats(friend.id)) }));
  const tip = useRef(0);
  const tips = useRef(world.tips(friend.id));
  const before = useRef(save.xp);
  const { readAloud } = save;

  useEffect(() => {
    world.react(part.name === 'turn' ? 'think' : part.name === 'end' && part.solved ? 'cheer' : 'talk', part.name === 'example' || part.name === 'turn');
  }, [world, part]);
  const bye = (): void => world.bye();
  useEffect(() => {
    const leave = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') world.bye();
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [world]);

  const teach = (): void => {
    sound.play('tap');
    const { learner, practise, taught, place } = game.save.get();
    const skill = pickLesson(learner, islander.teaches, practise, taught[friend.id]);
    before.current = game.save.get().xp;
    setPart(skill ? { name: 'idea', lesson: makeLesson(skill, pitch(learner, skill), Math.random, storyFor(place)) } : { name: 'none' });
  };
  const help = (): void => {
    sound.play('tap');
    setPart({ name: 'chat', line: tips.current[tip.current++ % tips.current.length]! });
  };
  const finish = (lesson: Lesson, clean: boolean, solved: boolean): void => {
    game.save.learned(friend.id, lesson.skill, solved, clean);
    setPart({ name: 'end', lesson, solved, clean });
  };

  switch (part.name) {
    case 'chat': return (
      <Says title={friend.name} text={part.line} readAloud={readAloud}>
        <Button tone="coral" big onClick={teach}>Teach me something</Button>
        <Button onClick={help}>What can I do here?</Button>
        <Button onClick={bye}>Bye</Button>
      </Says>
    );
    case 'none': return (
      <Says title={friend.name} text="All the things I teach are switched off just now. You can switch them on in Topics." readAloud={readAloud}>
        <Button tone="coral" big onClick={() => { bye(); game.open('topics'); }}>Open Topics</Button>
        <Button onClick={bye}>Bye</Button>
      </Says>
    );
    case 'idea': return (
      <Says title={skillById(part.lesson.skill).name} text={part.lesson.idea} readAloud={readAloud}>
        <Button tone="coral" big onClick={() => { sound.play('tap'); setPart({ ...part, name: 'example' }); }}>Show me</Button>
        <Button onClick={bye}>Bye</Button>
      </Says>
    );
    case 'end': return (
      <Says title={part.clean ? 'Well done!' : part.solved ? 'Nice work!' : 'Good try!'} text={ending(part)} readAloud={readAloud}>
        <Earned save={save} xp={save.xp - before.current} />
        <Button tone="coral" big onClick={teach}>{part.solved ? 'Teach me more' : 'Try again'}</Button>
        <Button onClick={bye}>Bye</Button>
      </Says>
    );
    default: return (
      <>
        <div className="top-bar"><Button onClick={bye}>Bye</Button></div>
        <div className="beside lesson">
          {part.name === 'example'
            ? <Example lesson={part.lesson} readAloud={readAloud} onDone={() => { sound.play('tap'); setPart({ ...part, name: 'turn' }); }} />
            : <QuestionCard question={part.lesson.turn} save={game.save} readAloud={readAloud} title="Your turn" asking="lesson" onDone={(clean, solved) => finish(part.lesson, clean, solved)} />}
        </div>
      </>
    );
  }
}
