import { useEffect, useRef, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import { BEDS, type Garden } from '../games/garden/garden';
import { MOST } from '../games/garden/beds';
import type { Market } from '../games/market/market';
import { MOST_ON_TRAY, price, type Good } from '../games/market/orders';
import type { Puzzle, Rounds } from '../games/rounds';
import type { Stones } from '../games/stones/stones';
import { signed } from '../games/stones/trails';
import type { SaveBox } from '../save/save';
import { Icon } from './icons';
import { Button, useReadAloud } from './parts';
import { Coin } from './picture';
import { Leave, Order, spokenOrder, Tally } from './play';
import { QuestionCard } from './question';

export interface Playing<W> {
  world: W;
  save: SaveBox;
  onLeave: () => void;
}

interface FrameProps<P extends Puzzle> extends Playing<Rounds<P>> {
  title: string;
  how: string;
  count: string;
  finish: string;
  asks: string;
  text?: string;
  tally?: ReactNode;
  children: ReactNode;
}

export function RoundFrame<P extends Puzzle>({ world, save, onLeave, title, how, count, finish, asks, text, tally, children }: FrameProps<P>): ReactNode {
  const v = useCell(world.view);
  const { readAloud } = useCell(save);
  const { puzzle, question, phase } = v;
  const order = text || puzzle?.order || '';
  useReadAloud(readAloud, puzzle && phase === 'work' ? spokenOrder({ ...v, ...puzzle, order }) : '');
  return (
    <>
      <div className="top-bar">
        {phase === 'done' ? <span /> : <Leave onLeave={onLeave} />}
        {tally ?? <Tally count={v.round + (phase === 'work' ? 0 : 1)} total={world.total} coins={v.coins} name={count} />}
      </div>
      {puzzle && phase !== 'done' && (
        <Order title={title} how={how} text={order} message={v.message} right={v.right} hint={puzzle.hint} steps={puzzle.steps} hinted={v.hinted} misses={v.misses} done={phase !== 'work'} onHint={() => { sound.play('tap'); world.hint(); }} />
      )}
      {!puzzle && phase === 'cheer' && <section className="card order"><p className="note yes with-icon"><Icon.tick /><span>{v.message}</span></p></section>}
      {puzzle && phase === 'work' && children}
      {question && phase === 'work' && (
        <div className="veil light">
          <QuestionCard key={v.round} question={question} save={save} readAloud={readAloud} title={asks} onDone={(clean) => world.questionDone(clean)} />
        </div>
      )}
      {phase === 'done' && <div className="finale quick"><h1>{finish}</h1></div>}
    </>
  );
}

export function useKeys(act: (key: string) => void): void {
  useEffect(() => {
    const press = (e: KeyboardEvent): void => {
      if (e.repeat || (e.key === 'Enter' && e.target instanceof HTMLButtonElement)) return;
      act(e.key);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [act]);
}

export function StonesScreen({ world, save, onLeave }: Playing<Stones>): ReactNode {
  const { choices, gone, glow, so } = useCell(world.step);
  useKeys((key) => { if (/^[123]$/.test(key)) world.choose(Number(key) - 1); });
  useEffect(() => {
    const tap = (e: PointerEvent): void => { if (e.target instanceof HTMLCanvasElement) world.tap(e.clientX, e.clientY); };
    window.addEventListener('pointerdown', tap);
    return () => window.removeEventListener('pointerdown', tap);
  }, [world]);
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title="Hop across" how="Tap a stone to hop onto it." count="patterns crossed" finish="You made it across!" asks="Find your footing" text={so}>
      {choices.length > 0 && (
        <div className="controls potion">
          <div className="stones-row">
            {choices.map((value, i) => <button key={value} type="button" className={glow === i ? 'glow' : ''} disabled={gone.includes(i)} onClick={() => world.choose(i)}>{signed(value)}</button>)}
          </div>
        </div>
      )}
    </RoundFrame>
  );
}

interface HoldProps {
  act: () => void;
  label: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function Hold({ act, label, disabled = false, className, children }: HoldProps): ReactNode {
  const latest = useRef(act);
  const timer = useRef(0);
  const stop = (): void => window.clearTimeout(timer.current);
  useEffect(() => {
    latest.current = act;
    if (disabled) stop();
  });
  useEffect(() => stop, []);
  const again = (): void => {
    latest.current();
    timer.current = window.setTimeout(again, 95);
  };
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      aria-label={label}
      onPointerDown={(e) => {
        if (e.button) return;
        stop();
        latest.current();
        timer.current = window.setTimeout(again, 420);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0) latest.current(); }}
    >
      {children}
    </button>
  );
}

interface DialProps {
  name: string;
  value: number;
  tone: string;
  blind?: boolean;
  fixed?: boolean;
  least?: number;
  most?: number;
  steps?: readonly number[];
  shown?: string;
  onChange: (value: number) => void;
}

export function Dial({ name, value, tone, blind = false, fixed = false, least = 1, most = MOST, steps = [1], shown = `${value}`, onChange }: DialProps): ReactNode {
  const key = (by: number): ReactNode => {
    const size = Math.abs(by);
    const sign = by < 0 ? '−' : '+';
    return (
      <Hold key={by} disabled={by < 0 ? value <= least : value >= most} act={() => onChange(value + by)} label={`${size === 1 ? 'One' : size} ${by < 0 ? 'less' : 'more'}: ${name}`}>
        {steps.length > 1 ? `${sign}${size}` : sign}
      </Hold>
    );
  };
  return (
    <div className={`dial ${tone}${steps.length > 1 ? ' steps' : ''}`} role="group" aria-label={name}>
      <span>{name}</span>
      <div>
        {!fixed && [...steps].reverse().map((by) => key(-by))}
        {!blind && <output>{shown}</output>}
        {!fixed && steps.map((by) => key(by))}
      </div>
    </div>
  );
}

export function GardenScreen({ world, save, onLeave }: Playing<Garden>): ReactNode {
  const { rows, each } = useCell(world.plot);
  const { puzzle, round } = useCell(world.view);
  const single = puzzle?.fixedRows === 1;
  const change = (r: number, e: number): void => { sound.play('pop'); world.set(r, e); };
  useKeys((key) => {
    if (key === 'Enter') world.check();
    else if (key === 'ArrowRight') change(rows, each + 1);
    else if (key === 'ArrowLeft') change(rows, each - 1);
    else if (key === 'ArrowDown') change(rows + 1, each);
    else if (key === 'ArrowUp') change(rows - 1, each);
  });
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Bed ${round + 1} of ${BEDS}`} how={single ? 'Press + to add a flower.' : 'Set the rows and the flowers in each row.'} count="beds planted" finish="What a garden!" asks="Water the garden">
      <div className="controls planting">
        <div className="dials">
          {!single && <Dial name="Rows" tone="coral" value={rows} onChange={(n) => change(n, each)} />}
          <Dial name={single ? 'Flowers' : 'In each row'} tone="violet" value={each} blind={single} onChange={(n) => change(rows, n)} />
        </div>
        <div className="actions"><Button tone="coral" big onClick={() => world.check()}>Plant them</Button></div>
      </div>
    </RoundFrame>
  );
}

const DRAWN: Record<Good, ReactNode> = {
  apple: <><path d="M32 20c-7-7-22-3-22 13 0 14 10 24 16 24 3 0 4-1 6-1s3 1 6 1c6 0 16-10 16-24 0-16-15-20-22-13z" fill="#ff4f5e" /><path d="M32 20c0-6 1-9 4-12" fill="none" /><path d="M36 13c4-6 10-6 13-5-1 5-7 9-13 5z" fill="#5cc04a" /></>,
  pear: <><path d="M32 14c-7 0-8 7-9 13-1 6-10 9-10 19 0 9 9 13 19 13s19-4 19-13c0-10-9-13-10-19-1-6-2-13-9-13z" fill="#b6dc4a" /><path d="M32 14c0-4 1-6 3-8" fill="none" /><path d="M35 10c4-4 9-4 12-2-2 5-8 6-12 2z" fill="#5cc04a" /></>,
  cupcake: <><path d="M12 40h40l-4 15a4 4 0 0 1-4 3H20a4 4 0 0 1-4-3z" fill="#ffe3b0" /><path d="M8 38c0-13 11-20 24-20s24 7 24 20c0 5-48 5-48 0z" fill="#e9a45c" /><circle cx="32" cy="14" r="6" fill="#ff4f7b" /></>,
  carrot: <><path d="M36 22c6 1 9 5 8 10C40 44 24 56 12 58c-2 0-3-1-3-3 2-12 14-28 27-33z" fill="#ff8b3d" /><path d="M39 25c0-9 3-14 8-18 1 5 0 8-2 11 5-3 9-3 13-1-4 5-10 9-19 8z" fill="#5cc04a" /></>,
};
const NOTES: Record<number, string> = { 500: '#ffb27a', 1000: '#8fc6ff', 2000: '#9be0a8' };

function Cash({ cents }: { cents: number }): ReactNode {
  const note = NOTES[cents];
  if (!note) return <svg className="coin-face" viewBox="-34 -34 68 68" aria-hidden="true"><Coin cents={cents} /></svg>;
  return (
    <svg className="note-face" viewBox="0 0 104 64" aria-hidden="true">
      <rect x="3" y="3" width="98" height="58" rx="7" fill={note} stroke="#2b2350" strokeWidth="3" />
      <rect x="11" y="11" width="82" height="42" rx="4" fill="none" stroke="#fff" strokeWidth="3" />
      <text x="52" y="41" textAnchor="middle" fontSize="26" fontWeight="700" fill="#2b2350">{price(cents)}</text>
    </svg>
  );
}

export function MarketScreen({ world, save, onLeave }: Playing<Market>): ReactNode {
  const tray = useCell(world.tray);
  const { puzzle, round } = useCell(world.view);
  const coins = puzzle?.kind === 'coins';
  const full = tray.length >= MOST_ON_TRAY;
  useKeys((key) => {
    if (key === 'Enter') world.check();
    else if (key === 'Backspace') world.undo();
  });
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Customer ${round + 1} of ${world.total}`} how={coins ? 'Tap the money to put it on the tray.' : 'Tap to put things on the tray.'} count="customers served" finish="Everyone is happy!" asks="A question first">
      <div className="controls potion">
        <div className="shelf">
          {puzzle?.kind === 'goods' && puzzle.shelf.map((good) => (
            <button key={good} type="button" disabled={full} onClick={() => world.add(good)} aria-label={`Add one ${good}`}>
              <svg className="coin-face" viewBox="0 0 64 64" stroke="#2b2350" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{DRAWN[good]}</svg>
            </button>
          ))}
          {puzzle?.kind === 'coins' && puzzle.purse.map((cents) => (
            <button key={cents} type="button" disabled={full} onClick={() => world.add(cents)} aria-label={`Add ${price(cents)}`}><Cash cents={cents} /></button>
          ))}
        </div>
        <div className="actions">
          <Button disabled={!tray.length} onClick={() => world.undo()} label="Undo"><Icon.undo /><span>Undo</span></Button>
          <Button disabled={!tray.length} onClick={() => world.empty()} label="Empty"><Icon.empty /><span>Empty</span></Button>
          <Button tone="coral" big disabled={!tray.length} onClick={() => world.check()}>Hand it over</Button>
        </div>
      </div>
    </RoundFrame>
  );
}
