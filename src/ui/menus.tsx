import { useState, type ReactNode } from 'react';
import { LOOKS } from '../art/looks';
import { catShot } from '../art/portraits';
import { useCell } from '../engine/cell';
import type { Game, Prize } from '../game';
import type { Winner } from '../live/match';
import { sound } from '../engine/sound';
import { holdAt, isFocused, isOn, isReady, onlyTopic, recordFor, setTopics, topicsOn, yearOf, YEARS } from '../maths/learner';
import { SKILLS, STRANDS } from '../maths/skills';
import type { Skill } from '../maths/types';
import { catsForLevel, collectionProgress, getCat, getLevel, levelProgress, LEVELS, RARITY_STYLE, type Cat } from '../save/cats';
import { FIRST_CATS, type GameName, type Save } from '../save/save';
import { lighthouseState, xpToOpen } from '../save/xp';
import { DressUp } from './finds';
import { Icon } from './icons';
import { Button, Photo, Sheet, XpBar } from './parts';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const AGAIN: Record<GameName, string> = { dive: 'Dive again', potion: 'Brew again', dash: 'Race again', stones: 'Hop again', market: 'Open the stall again', garden: 'Plant again', post: 'Post again', bridge: 'Build again', rocket: 'Launch again', balance: 'Balance again', pyramid: 'Build again', factory: 'Pack again' };

const TOGETHER: Record<NonNullable<Winner>, (name: string, game: GameName) => string> = {
  me: (name) => `You won the race with ${name}!`,
  friend: (name) => `${name} won the race. Well swum!`,
  both: (name, game) => (game === 'bridge' ? `You and ${name} built the bridge together!` : `You and ${name} tied!`),
};

export function Loading({ done, failed, onRetry }: { done: number; failed: boolean; onRetry: () => void }): ReactNode {
  return (
    <div className="loading">
      <h1 className="logo">Math World</h1>
      {failed ? (
        <>
          <p>The island could not load. Check the internet, then try again.</p>
          <Button tone="coral" big onClick={onRetry}>Try again</Button>
        </>
      ) : (
        <div className="progress" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(done * 100)}>
          <i style={{ transform: `scaleX(${Math.max(0.04, done)})` }} />
        </div>
      )}
    </div>
  );
}

export function Title({ game }: { game: Game }): ReactNode {
  const { character } = useCell(game.save);
  return (
    <div className="title">
      <h1 className="logo">Math World</h1>
      <Button tone="coral" big onClick={() => game.begin()}>{character ? 'Carry on' : 'Play'}</Button>
    </div>
  );
}

export function CharacterScreen({ game }: { game: Game }): ReactNode {
  const [look, setLook] = useState(game.look);
  return (
    <section className="side-panel card" aria-label="Choose who to be">
      <h2>Who will you be?</h2>
      <div className="people" role="radiogroup" aria-label="Characters">
        {LOOKS.map((l) => (
          <button key={l.id} type="button" role="radio" aria-checked={l.id === look.id} onClick={() => { setLook(l); game.tryCharacter(l); }}>
            <svg viewBox="0 0 60 60" aria-hidden="true">
              <circle cx="30" cy="30" r="28" fill={hex(l.top)} />
              <path d={l.body === 'girl' ? 'M13 52C9 20 18 10 30 10s21 10 17 42z' : 'M15 30C14 16 20 10 30 10s16 6 15 20z'} fill={hex(l.hairColor)} />
              {l.hair === 'Hair_Buns' && <><circle cx="17" cy="14" r="7" fill={hex(l.hairColor)} /><circle cx="43" cy="14" r="7" fill={hex(l.hairColor)} /></>}
              <path d="M10 58c1-10 9-14 20-14s19 4 20 14z" fill={hex(l.trim)} />
              <ellipse cx="30" cy="32" rx="12.5" ry="14" fill={hex(l.skin)} />
              <path d={l.body === 'girl' ? 'M17 30c0-12 7-16 13-16s13 4 13 16c-6-2-10-6-12-10-3 5-8 8-14 10z' : 'M17 27c0-9 6-13 13-13s13 4 13 13c-5-3-9-4-13-4s-8 1-13 4z'} fill={hex(l.hairColor)} />
              <circle cx="25" cy="34" r="2" fill="#2b2350" /><circle cx="35" cy="34" r="2" fill="#2b2350" />
              <path d="M26 40c2.5 2 5.5 2 8 0" stroke="#2b2350" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            </svg>
            <span>{l.name}</span>
          </button>
        ))}
      </div>
      <Button tone="coral" big onClick={() => game.keepCharacter(look)}>Be {look.name}</Button>
    </section>
  );
}

const CatPicture = ({ game, cat }: { game: Game; cat: Cat }): ReactNode => <Photo renderer={game.stage.renderer} shot={catShot(cat)} />;

export function FirstCatScreen({ game }: { game: Game }): ReactNode {
  const cats = FIRST_CATS.map((id) => getCat(id)!);
  const [cat, setCat] = useState(cats[0]!);
  return (
    <section className="side-panel card" aria-label="Choose your first cat">
      <h2>Pick your first cat</h2>
      <div className="cat-row" role="radiogroup" aria-label="Cats">
        {cats.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === cat.id} onClick={() => { setCat(c); game.tryCat(c); }}>
            <CatPicture game={game} cat={c} />
            <span>{c.name}</span>
          </button>
        ))}
      </div>
      <p>{cat.description}</p>
      <Button tone="coral" big onClick={() => game.keepCat(cat)}>Take {cat.name} home</Button>
    </section>
  );
}

export function Earned({ save, xp }: { save: Save; xp: number }): ReactNode {
  const { level } = save;
  const state = lighthouseState(save);
  if (state === 'finished') return null;
  return (
    <div className="earned">
      <p>{state === 'collect' ? <><b>+{xp} XP.</b> Fill the bar to open the lighthouse challenge.</> : state === 'ready' ? <><b>The lighthouse is ready!</b> Light it to reach {getLevel(level + 1).name}.</> : 'Finish a game to try the lighthouse again.'}</p>
      <XpBar xp={save.xp} need={xpToOpen(level)} />
    </div>
  );
}

export function PrizeScreen({ game, prize }: { game: Game; prize: Prize }): ReactNode {
  const { cat, isNew, coins, earned, clean, rounds, xp, together } = prize;
  const rarity = RARITY_STYLE[cat.rarity];
  const save = useCell(game.save);
  const { buddy } = save;
  const state = lighthouseState(save);
  return (
    <section className="side-panel card prize" aria-label="Your prize">
      {together?.won && <p className="with-friend"><Icon.pals />{TOGETHER[together.won](together.name, prize.game)}</p>}
      <h2>{isNew ? `${cat.name} came home with you!` : `${cat.name} says hello again!`}</h2>
      <span className="rarity" style={{ background: hex(rarity.colour) }}>{rarity.label} cat</span>
      <p>{isNew ? cat.description : `You already have ${cat.name}, so here are ${coins} extra coins.`}</p>
      <dl>
        <div><dt>Coins</dt><dd><Icon.coin />{earned + coins}</dd></div>
        <div><dt>Right first time</dt><dd>{clean} of {rounds}</dd></div>
      </dl>
      {isNew && buddy !== cat.id && <Button tone="sun" onClick={() => game.save.change({ buddy: cat.id })}>Walk with {cat.name}</Button>}
      <Earned save={save} xp={xp} />
      <footer>
        <Button onClick={() => void game.home(prize.game)}><Icon.home />Harbour</Button>
        {state === 'ready' ? <Button tone="coral" big onClick={() => game.travel(save.level, 'lighthouse')}>To the lighthouse</Button> : <Button tone="coral" big onClick={() => void game.play(prize.game)}>{AGAIN[prize.game]}</Button>}
      </footer>
    </section>
  );
}

export function CatAlbum({ game }: { game: Game }): ReactNode {
  const save = useCell(game.save);
  const [page, setPage] = useState(save.place);
  const [open, setOpen] = useState<string | null>(save.buddy);
  const [dressing, setDressing] = useState<string | null>(null);
  const { have, total } = collectionProgress(save.cats);
  const here = levelProgress(save.cats, page);
  const chosen = open ? getCat(open) : undefined;
  if (dressing) return <DressUp game={game} first={dressing} onClose={() => setDressing(null)} />;
  const leave = (): void => (game.save.get().buddy === save.buddy ? game.open(null) : game.refresh());
  return (
    <Sheet title="Your cats" wide onClose={leave}>
      <p className="lead">{have} of {total} cats found. Finish a game to find another.</p>
      <div className="tabs" role="tablist" aria-label="Places">
        {LEVELS.map((l) => (
          <button key={l.number} type="button" role="tab" ref={(el) => { if (el && l.number === page) el.scrollIntoView({ block: 'nearest', inline: 'center' }); }} aria-selected={l.number === page} disabled={l.number > save.level} onClick={() => setPage(l.number)}>{l.name}</button>
        ))}
      </div>
      <p className="lead">{getLevel(page).name}: {here.have} of {here.total}.</p>
      <div className="album">
        {catsForLevel(page).map((c) => save.cats.includes(c.id) ? (
          <button key={c.id} type="button" className={`slot ${c.rarity}`} aria-pressed={open === c.id} onClick={() => setOpen(c.id)}>
            <CatPicture game={game} cat={game.withOutfit(c)} />
            <span>{c.name}</span>
            {save.buddy === c.id && <em>With you</em>}
          </button>
        ) : (
          <div key={c.id} className="slot missing" aria-label="A cat you have not found yet">
            <svg viewBox="0 0 80 80" aria-hidden="true"><path d="M14 70V18l16 12h20l16-12v52c-8 6-17 8-26 8s-18-2-26-8z" fill="currentColor" /></svg>
          </div>
        ))}
      </div>
      {chosen && save.cats.includes(chosen.id) && (
        <div className="cat-note">
          <div><b>{chosen.name}</b><span className="rarity" style={{ background: hex(RARITY_STYLE[chosen.rarity].colour) }}>{RARITY_STYLE[chosen.rarity].label}</span><p>{chosen.description}</p></div>
          <div className="actions">
            {save.buddy === chosen.id ? <span className="with-you">Walking with you</span> : <Button tone="sun" onClick={() => { game.save.change({ buddy: chosen.id }); }}>Walk with me</Button>}
            <Button tone="lilac" onClick={() => setDressing(chosen.id)}>Dress up</Button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

const FEEL = ['needs practice', 'just started', 'getting there', 'going well', 'strong', 'really strong'];

function taughtIn({ levels }: Skill): string {
  const [first, last] = [levels[0]!.year, levels.at(-1)!.year];
  return first === last ? `Taught in Year ${first}` : `Taught in Years ${first} to ${last}`;
}

export function Topics({ game }: { game: Game }): ReactNode {
  const { learner } = useCell(game.save);
  const on = topicsOn(learner);
  const change = (next: typeof learner): void => {
    sound.play('tap');
    game.save.change({ learner: next });
  };
  return (
    <Sheet title="Your topics" wide onClose={() => game.open(null)}>
      <div className="topic-top">
        <p className="lead"><b>{on.length} of {SKILLS.length} on.</b> Every game asks about the topics you switch on. Get them right and the questions get harder.</p>
        {isFocused(learner) && <Button onClick={() => change({ ...learner, topics: {} })}>Back to my level</Button>}
      </div>
      <div className="strands">
        {STRANDS.map((strand) => {
          const skills = SKILLS.filter((s) => s.strand === strand);
          const ids = skills.map((s) => s.id);
          const all = ids.every((id) => isOn(learner, id));
          const last = on.every((id) => ids.includes(id));
          return (
            <section key={strand}>
              <header>
                <h3>{strand}</h3>
                <button type="button" className="text-button" disabled={all && last} onClick={() => change(setTopics(learner, ids, !all))}>{all ? 'All off' : 'All on'}<span className="hidden"> for {strand}</span></button>
              </header>
              <ul>
                {skills.map((s) => {
                  const r = recordFor(learner, s.id);
                  const active = isOn(learner, s.id);
                  const only = active && on.length === 1;
                  return (
                    <li key={s.id} className={active ? '' : 'off'}>
                      <button type="button" className="switch" role="switch" aria-checked={active} aria-label={s.name} disabled={only} onClick={() => change(setTopics(learner, [s.id], !active))}><i /></button>
                      <div>
                        <b>{s.name}</b>
                        <small>{r.seen || isReady(learner, s.id) ? `Year ${yearOf(learner, s.id)}, ${r.seen ? FEEL[r.strength] : 'not tried yet'}` : taughtIn(s)}</small>
                        {r.seen > 0 && <span className="strength" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i} className={i < r.strength ? 'on' : ''} />)}</span>}
                      </div>
                      {only ? <span className="only">Only this</span> : <button type="button" className="text-button" onClick={() => change(onlyTopic(learner, s.id))}>Only this<span className="hidden">: {s.name}</span></button>}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </Sheet>
  );
}

function Switch({ on, name, note, onChange }: { on: boolean; name: string; note?: string; onChange: (on: boolean) => void }): ReactNode {
  return (
    <button type="button" className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span><b>{name}</b>{note && <small>{note}</small>}</span>
      <i />
    </button>
  );
}

export function Settings({ game }: { game: Game }): ReactNode {
  const save = useCell(game.save);
  const { learner } = save;
  const { fixed } = learner;
  const hold = (year: number | null): void => {
    sound.play('tap');
    game.save.change({ learner: holdAt(learner, year) });
  };
  return (
    <Sheet title="Settings" onClose={() => game.open(null)}>
      <Switch on={save.sound} name="Sounds" onChange={(on) => game.setSound({ sound: on })} />
      <Switch on={save.music} name="Music" onChange={(on) => game.setSound({ music: on })} />
      <Switch on={save.readAloud} name="Read questions aloud" onChange={(on) => game.setSound({ readAloud: on })} />
      <Switch on={save.others} name="See other players" note="They only see your character, clothes and cat. Nobody can type or talk." onChange={(on) => game.setOthers(on)} />
      {save.others && <Switch on={save.plays} name="Let players ask you to play" note="They can ask you to join Snow Bridge or a Dolphin Dash race. You can always say no." onChange={(on) => game.setPlays(on)} />}
      <div className="field">
        <b>Question level</b>
        <small>{fixed === null ? `Automatic. It follows how you play, and is now at Year ${learner.stage}.` : `Held at Year ${fixed}. It will not change as you play.`}</small>
        <div className="years with-auto" role="group" aria-label="Question level">
          <button type="button" aria-pressed={fixed === null} onClick={() => hold(null)}><span>Auto</span></button>
          {YEARS.map((year) => <button key={year} type="button" aria-pressed={fixed === year} aria-label={`Hold at Year ${year}`} onClick={() => hold(year)}><span>Year {year}</span></button>)}
        </div>
      </div>
      <Button onClick={() => void game.findLevel()}>Find my level again</Button>
      <details>
        <summary>Who made the art?</summary>
        <p>People, houses, plants and fish by Quaternius. Cat model by Vuena. Submarine from the Mint library. All shared free for anyone to use, then recoloured for this island. Lettering: Londrina Solid and Andika.</p>
      </details>
    </Sheet>
  );
}
