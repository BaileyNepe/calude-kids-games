import { useEffect, useState, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import { FINDS, type Dive } from '../games/dive/dive';
import type { Potion } from '../games/potion/potion';
import { BREW, SHADES, type Recipe } from '../games/potion/recipes';
import { num } from '../maths/rational';
import type { SaveBox } from '../save/save';
import { Icon } from './icons';
import { Maths } from './maths';
import { read } from '../maths/words';
import { Ask, Button, Pad, ReadButton, Sorter, Steps, useReadAloud } from './parts';
import type { Question } from '../maths/types';
import { isBig, Picture, showsWithHint, showsWithQuestion } from './picture';
import { QuestionCard } from './question';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

export function Leave({ onLeave, warning = 'You need to finish to bring home the coins and a cat.' }: { onLeave: () => void; warning?: string }): ReactNode {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button onClick={() => { sound.play('tap'); setAsking(true); }} className="leave"><Icon.home /><span>Harbour</span></Button>
      {asking && (
        <div className="veil">
          <section className="card small" role="alertdialog" aria-label="Leave this game?">
            <h2>Head back now?</h2>
            <p>{warning}</p>
            <footer>
              <Button onClick={onLeave}>Go back</Button>
              <Button tone="coral" big onClick={() => setAsking(false)}>Keep playing</Button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}

interface OrderProps {
  title: string;
  text: string;
  how: string;
  message: string;
  right: boolean | null;
  hint: string;
  steps: string[];
  hinted: boolean;
  misses: number;
  onHint: () => void;
  done: boolean;
  answer?: string;
  question?: Question;
}

export function Order({ title, text, how, message, right, hint, steps, hinted, misses, onHint, done, answer, question }: OrderProps): ReactNode {
  const picture = question && (showsWithQuestion(question) || (showsWithHint(question) && (hinted || misses > 0))) ? question.picture : undefined;
  return (
    <section className="card order" aria-label="What to do">
      <div className="order-top">
        <h2>{title}</h2>
        {!done && !hinted && misses === 0 && <Button tone="sun" onClick={onHint}><Icon.bulb />Hint</Button>}
        <ReadButton text={text} />
      </div>
      <Ask reading={read(text)} />
      {picture && !answer && <div className={`picture ${isBig(picture) ? 'big' : ''}`}><Picture picture={picture} /></div>}
      {!message && !hinted && <p className="how-to">{how}</p>}
      <div aria-live="polite">
        {message && right && <p className="note yes with-icon"><Icon.tick /><span><Maths>{message}</Maths></span></p>}
        {message && !right && !answer && <p className="note miss"><b>Not yet. </b><Maths>{message}</Maths></p>}
        {!done && misses < 2 && (hinted || misses === 1) && <p className="note hint with-icon"><Icon.bulb /><span><Maths>{hint}</Maths></span></p>}
        {!done && misses >= 2 && <div className="note learn">{answer && <h3>The answer is <Maths>{answer}</Maths></h3>}<Steps steps={steps} /></div>}
      </div>
    </section>
  );
}

interface Told { order: string; hint: string; steps: string[]; hinted: boolean; misses: number; message: string; right: boolean | null }

export const spokenOrder = ({ order, hint, steps, hinted, misses, message, right }: Told): string => {
  if (right) return '';
  if (misses >= 2) return `${message} ${steps.join('. ')}`;
  if (misses === 1) return `${message} ${hint}`;
  return hinted ? hint : order;
};

export function Tally({ count, total, coins, name }: { count: number; total: number; coins: number; name: string }): ReactNode {
  return (
    <div className="tally">
      <span className="chip"><Icon.coin />{coins}</span>
      <span className="chip dots" role="img" aria-label={`${count} of ${total} ${name}`}>
        {Array.from({ length: total }, (_, i) => <i key={i} className={i < count ? 'on' : ''} />)}
      </span>
    </div>
  );
}

export function DiveScreen({ world, save, onLeave }: { world: Dive; save: SaveBox; onLeave: () => void }): ReactNode {
  const v = useCell(world.view);
  const { readAloud } = useCell(save);
  useReadAloud(readAloud, v.phase === 'arrive' || v.phase === 'seek' ? spokenOrder(v) : '');
  const settled = v.phase === 'open' || v.phase === 'done' || v.right === true;
  return (
    <>
      <div className="top-bar">
        <Leave onLeave={onLeave} />
        <Tally count={v.found} total={FINDS} coins={v.coins} name="chests found" />
      </div>
      {v.phase !== 'locked' && v.phase !== 'done' && (
        <Order title={v.glow ? 'Follow the glow' : 'Find the chest'} how="Move to the right depth, then press Search here." text={v.order} message={v.message} right={v.right} hint={v.hint} steps={v.steps} hinted={v.hinted} misses={v.misses} done={settled} onHint={() => { sound.play('tap'); world.hint(); }} />
      )}
      {v.phase !== 'locked' && v.phase !== 'done' && (
        <div className="controls dive">
          <Pad input={world.input} />
          <Button tone="coral" big disabled={v.phase !== 'seek'} onClick={() => world.search()}><Icon.chest />Search here</Button>
        </div>
      )}
      {v.phase === 'locked' && v.question && (
        <div className="veil light">
          <QuestionCard key={v.found} question={v.question} save={save} readAloud={readAloud} title="Unlock the chest" onDone={(clean) => world.unlocked(clean)} />
        </div>
      )}
    </>
  );
}

const BREWING: Record<Recipe['kind'], { title: string; how: string }> = {
  pour: { title: 'Fill the jar', how: 'Tap the jugs to pour. You can use each one more than once.' },
  mix: { title: 'Mix the colour', how: 'Set the drops for each colour.' },
  'line-up': { title: 'Sort the bottles', how: 'Drag the bottles, or tap two to swap them.' },
};

function Jug({ share, color }: { share: number; color: string }): ReactNode {
  const tall = 26 + 42 * Math.sqrt(share);
  const top = 82 - tall;
  return (
    <svg viewBox="0 0 80 88" aria-hidden="true">
      <path d={`M58 ${top + tall * 0.24}c18-3 18 ${tall * 0.55} 0 ${tall * 0.52}`} fill="none" stroke="#2b2350" strokeWidth="5" />
      <path d={`M14 ${top}h46l-4 ${tall - 4}a5 5 0 0 1-5 4H23a5 5 0 0 1-5-4z`} fill="#fff" stroke="#2b2350" strokeWidth="4" strokeLinejoin="round" />
      <path d={`M17.5 ${top + tall * 0.26}h38.5l-3 ${tall * 0.62}a4 4 0 0 1-4 3H25a4 4 0 0 1-4-3z`} fill={color} />
    </svg>
  );
}

export function PotionScreen({ world, save, onLeave }: { world: Potion; save: SaveBox; onLeave: () => void }): ReactNode {
  const v = useCell(world.view);
  const { readAloud } = useCell(save);
  const [order, setOrder] = useState<number[]>([]);
  const { recipe } = v;
  useEffect(() => setOrder(recipe?.kind === 'line-up' ? recipe.items.map((_, i) => i) : []), [recipe]);
  useReadAloud(readAloud, recipe ? spokenOrder({ ...v, ...recipe }) : '');
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key !== 'Enter' || e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
      if (recipe?.kind === 'pour' && v.pours.length) world.check();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [recipe, v.pours.length, world]);
  const busy = v.phase !== 'work';
  return (
    <>
      <div className="top-bar">
        {v.phase !== 'finale' && v.phase !== 'done' ? <Leave onLeave={onLeave} /> : <span />}
        <Tally count={v.phase === 'finale' || v.phase === 'done' ? BREW.length : v.step + (v.phase === 'cheer' ? 1 : 0)} total={BREW.length} coins={v.coins} name="steps brewed" />
      </div>
      {recipe && (
        <Order {...BREWING[recipe.kind]} text={recipe.order} message={v.message} right={v.right} hint={recipe.hint} steps={recipe.steps} hinted={v.hinted} misses={v.misses} done={busy} onHint={() => { sound.play('tap'); world.hint(); }} />
      )}
      {!recipe && v.message && v.phase === 'cheer' && <section className="card order"><p className="note yes">{v.message}</p></section>}
      {recipe?.kind === 'pour' && (
        <div className="controls potion">
          <div className="jugs">
            {recipe.jugs.map(({ size, label }) => (
              <button key={label} type="button" disabled={busy} onClick={() => world.pour(size)} aria-label={`Pour ${label}`}>
                <Jug share={num(size) / num(recipe.jugs[0]!.size)} color={hex(SHADES[recipe.shade])} />
                <b><Maths>{label}</Maths></b>
              </button>
            ))}
          </div>
          <div className="actions">
            <Button disabled={busy || !v.pours.length} onClick={() => world.undo()} label="Undo"><Icon.undo /><span>Undo</span></Button>
            <Button disabled={busy || !v.pours.length} onClick={() => world.empty()} label="Empty"><Icon.empty /><span>Empty</span></Button>
            <Button tone="coral" big disabled={busy || !v.pours.length} onClick={() => world.check()}>Add to the pot</Button>
          </div>
        </div>
      )}
      {recipe?.kind === 'mix' && v.drops.length === recipe.shades.length && (
        <div className="controls potion">
          <div className="drops">
            {recipe.shades.map((shade, i) => {
              const fixed = recipe.fixed[i] !== null;
              return (
                <div key={shade} className={`drop ${fixed ? 'fixed' : ''}`}>
                  <svg viewBox="0 0 60 70" aria-hidden="true"><path d="M30 5c9 15 21 25 21 38a21 21 0 0 1-42 0C9 30 21 20 30 5z" fill={hex(SHADES[shade])} stroke="#2b2350" strokeWidth="4" strokeLinejoin="round" /><path d="M18 44c0 7 4 11 9 12" stroke="#fff" strokeOpacity="0.8" strokeWidth="4" strokeLinecap="round" fill="none" /></svg>
                  <span>{shade}</span>
                  <div className="stepper">
                    {!fixed && <button type="button" disabled={busy || !v.drops[i]} onClick={() => world.drip(i, v.drops[i]! - 1)} aria-label={`One less ${shade}`}>−</button>}
                    <input inputMode="numeric" value={v.drops[i]} disabled={busy || fixed} aria-label={`Drops of ${shade}`} onFocus={(e) => e.target.select()} onChange={(e) => world.drip(i, Number(e.target.value.replace(/\D/g, '')))} onKeyDown={(e) => e.key === 'Enter' && world.check()} />
                    {!fixed && <button type="button" disabled={busy} onClick={() => world.drip(i, v.drops[i]! + 1)} aria-label={`One more ${shade}`}>+</button>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="actions">
            <Button tone="coral" big disabled={busy || v.drops.some((n) => n === 0)} onClick={() => world.check()}>Add to the pot</Button>
          </div>
        </div>
      )}
      {recipe?.kind === 'line-up' && order.length === recipe.items.length && (
        <div className="controls potion line-up">
          <Sorter bottles items={recipe.items.map((b) => ({ name: b.label, label: <Maths>{b.label}</Maths>, color: hex(SHADES[b.shade]) }))} order={order} onOrder={busy ? () => undefined : setOrder} low={recipe.whole ? 'smallest' : 'weakest'} high={recipe.whole ? 'biggest' : 'strongest'} />
          <div className="actions">
            <Button tone="coral" big disabled={busy} onClick={() => world.check(order)}>Add to the pot</Button>
          </div>
        </div>
      )}
      {v.question && v.phase === 'work' && (
        <div className="veil light">
          <QuestionCard key={v.step} question={v.question} save={save} readAloud={readAloud} title={v.step === BREW.length - 1 ? 'The last spell' : 'Charm the pot'} onDone={(clean) => world.spellDone(clean)} />
        </div>
      )}
      {v.phase === 'finale' && (
        <div className="finale">
          <h1>{v.effect.name}</h1>
          <p>{world.buddy.name} {v.effect.line}</p>
        </div>
      )}
    </>
  );
}
