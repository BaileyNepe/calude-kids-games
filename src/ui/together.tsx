import { useEffect, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import { sound } from '../engine/sound';
import type { Game } from '../game';
import type { Walk } from '../island/walk';
import type { Match } from '../live/match';
import { DUOS, type Duo } from '../live/protocol';
import { Icon } from './icons';
import { GAME_NAMES } from './names';
import { Button } from './parts';

const HOW: Record<Duo, { kind: string; about: string }> = {
  bridge: { kind: 'Build it together', about: 'Start from each side and meet in the middle.' },
  dash: { kind: 'Race each other', about: 'Right answers count for more than speed.' },
};

export function Together({ game, world }: { game: Game; world: Walk }): ReactNode {
  const invite = useCell(game.live.invite);
  const { choosing } = useCell(world.view);
  const asked = invite?.way === 'in' ? invite.id : null;
  useEffect(() => {
    if (asked !== null) sound.play('chest');
  }, [asked]);
  if (invite?.way === 'in') {
    return (
      <section className="card together" role="alertdialog" aria-label={`${invite.name} wants to play`}>
        <h2>{invite.name} wants to play!</h2>
        <p><b>{GAME_NAMES[invite.game]}.</b> {HOW[invite.game].about}</p>
        <footer>
          <Button onClick={() => { sound.play('pop'); game.live.reply(false); }}>Not now</Button>
          <Button tone="coral" big onClick={() => { sound.play('tap'); game.live.reply(true); }}>Let’s play</Button>
        </footer>
      </section>
    );
  }
  if (invite) {
    return (
      <section className="card together" aria-live="polite" aria-label="Waiting for an answer">
        <h2>Asking {invite.name}</h2>
        <p>{GAME_NAMES[invite.game]} starts as soon as they say yes.</p>
        <footer><Button onClick={() => { sound.play('pop'); game.live.reply(false); }}>Never mind</Button></footer>
      </section>
    );
  }
  if (!choosing) return null;
  return (
    <section className="card together" role="dialog" aria-label={`Play with ${choosing.name}`}>
      <header>
        <h2>Play with {choosing.name}</h2>
        <button type="button" className="round" aria-label="Close" onClick={() => { sound.play('pop'); world.choose(null); }}><Icon.close /></button>
      </header>
      <div className="duos">
        {DUOS.map((duo) => (
          <button key={duo} type="button" className={duo} onClick={() => { sound.play('tap'); world.choose(null); game.live.ask(choosing.id, duo); }}>
            <b>{GAME_NAMES[duo]}</b>
            <span>{HOW[duo].kind}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function Pair({ match, label, coins, children }: { match: Match; label: string; coins: number; children: ReactNode }): ReactNode {
  const { friend, gone } = useCell(match.view);
  const left = gone && !friend?.over;
  return (
    <div className="tally pair">
      <span className="chip"><Icon.coin />{coins}</span>
      <div className="chip versus">
        <b className="mine">You</b>
        <b className={left ? 'left' : 'theirs'} role="status"><span>{match.friend.name}</span>{left && <span>left</span>}</b>
        <div role="img" aria-label={label}>{children}</div>
      </div>
    </div>
  );
}

export function Crossing({ match, mine, total, coins }: { match: Match; mine: number; total: number; coins: number }): ReactNode {
  const { friend } = useCell(match.view);
  const theirs = Math.min(friend?.n ?? 0, total - mine);
  return (
    <Pair match={match} coins={coins} label={`You built ${mine} and ${match.friend.name} built ${theirs} of ${total} gaps`}>
      {Array.from({ length: total }, (_, i) => <i key={i} className={i < mine ? 'mine' : i >= total - theirs ? 'theirs' : ''} />)}
    </Pair>
  );
}

export function Racing({ match, mine, total, coins }: { match: Match; mine: number; total: number; coins: number }): ReactNode {
  const { friend } = useCell(match.view);
  const theirs = friend?.over ? total : (friend?.n ?? 0);
  const at = (n: number): { left: string } => ({ left: `${(n / total) * 100}%` });
  return (
    <Pair match={match} coins={coins} label={`You passed ${mine} and ${match.friend.name} passed ${theirs} of ${total} gates`}>
      <span className="lane"><i className="theirs" style={at(theirs)} /><i className="mine" style={at(mine)} /></span>
    </Pair>
  );
}
