import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { useCell } from '../engine/cell';
import type { Balance } from '../games/balance/balance';
import { MOST_WEIGHTS } from '../games/balance/loads';
import type { Bridge } from '../games/bridge/bridge';
import type { Factory } from '../games/factory/factory';
import { FITS } from '../games/pyramid/blocks';
import type { Pyramid } from '../games/pyramid/pyramid';
import type { Post } from '../games/post/post';
import { reading } from '../games/rocket/launches';
import type { Rocket } from '../games/rocket/rocket';
import { BlockFace } from './block-face';
import { Icon } from './icons';
import { Maths } from './maths';
import { Button } from './parts';
import { Crossing } from './together';
import { Dial, Hold, RoundFrame, useKeys, type Playing } from './rounds';

const PLANKS = ['#ff9cc2', '#8fd3ff', '#ffd76a', '#a7e08a', '#c6a5ff'];
const tinted = (color: string): CSSProperties => ({ '--tint': color }) as CSSProperties;

export function PostScreen({ world, save, onLeave }: Playing<Post>): ReactNode {
  const { puzzle, round } = useCell(world.view);
  const busy = useCell(world.busy);
  const town = (puzzle?.up.length ?? 1) > 1;
  useKeys((key) => {
    if (key === 'ArrowLeft') world.move(-1, 0);
    else if (key === 'ArrowRight') world.move(1, 0);
    else if (key === 'ArrowUp') world.move(0, 1);
    else if (key === 'ArrowDown') world.move(0, -1);
    else if (key === 'Enter' || key === ' ') world.deliver();
  });
  useEffect(() => {
    const tap = (e: PointerEvent): void => { if (e.target instanceof HTMLCanvasElement) world.tap(e.clientX, e.clientY); };
    window.addEventListener('pointerdown', tap);
    return () => window.removeEventListener('pointerdown', tap);
  }, [world]);
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Letter ${round + 1} of ${world.total}`} how="Tap a house to fly there. Then press Drop it." count="letters delivered" finish="All the post is delivered!" asks="Read the envelope">
      <div className="controls dive">
        <div className={town ? 'pad town' : 'steer'}>
          {town && <Hold className="pad-key up" label="Up" act={() => world.move(0, 1)}><Icon.up /></Hold>}
          <Hold className="pad-key left" label="Left" act={() => world.move(-1, 0)}><Icon.left /></Hold>
          <Hold className="pad-key right" label="Right" act={() => world.move(1, 0)}><Icon.right /></Hold>
          {town && <Hold className="pad-key down" label="Down" act={() => world.move(0, -1)}><Icon.down /></Hold>}
        </div>
        <Button tone="coral" big disabled={busy} onClick={() => world.deliver()}>Drop it</Button>
      </div>
    </RoundFrame>
  );
}

export function BridgeScreen({ world, save, onLeave }: Playing<Bridge>): ReactNode {
  const { puzzle, round, coins } = useCell(world.view);
  const picked = useCell(world.picked);
  const busy = useCell(world.busy);
  const { match } = world;
  const mine = useCell(world.mine);
  useKeys((key) => {
    if (/^[1-5]$/.test(key)) world.toggle(Number(key) - 1);
    else if (key === 'Enter') world.build();
  });
  return (
    <RoundFrame
      world={world} save={save} onLeave={onLeave} how="Tap planks to load the sled. Then build the bridge." count="gaps crossed" asks="A question to cross"
      title={match ? `Your gap ${round + 1}` : `Gap ${round + 1} of ${world.total}`} finish={match ? 'The bridge is finished!' : 'You reached the top!'}
      tally={match && <Crossing match={match} mine={mine} total={world.total} coins={coins} />}
    >
      <div className="controls potion">
        <div className="planks">
          {puzzle?.planks.map(({ name }, i) => (
            <button key={name} type="button" style={tinted(PLANKS[i % PLANKS.length]!)} disabled={busy} aria-pressed={picked.includes(i)} onClick={() => world.toggle(i)}><Maths>{`${name} m`}</Maths></button>
          ))}
        </div>
        <div className="actions"><Button tone="coral" big disabled={busy || !picked.length} onClick={() => world.build()}>Build it</Button></div>
      </div>
    </RoundFrame>
  );
}

const SETS = {
  fuel: { how: 'Set the fuel. Then press Launch.', name: 'Fuel' },
  clock: { how: 'Move the hands on the clock. Then press Launch.', name: 'Clock' },
  tilt: { how: 'Tilt the ramp. Then press Launch.', name: 'Ramp' },
} as const;

export function RocketScreen({ world, save, onLeave }: Playing<Rocket>): ReactNode {
  const { puzzle, round } = useCell(world.view);
  const value = useCell(world.value);
  const dial = puzzle?.dial;
  const [small = 1, big = small] = dial?.steps ?? [];
  useKeys((key) => {
    if (key === 'ArrowRight') world.turn(small);
    else if (key === 'ArrowLeft') world.turn(-small);
    else if (key === 'ArrowUp') world.turn(big);
    else if (key === 'ArrowDown') world.turn(-big);
    else if (key === 'Enter') world.launch();
  });
  const change = (next: number): void => world.turn(next - value);
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Launch ${round + 1} of ${world.total}`} how={dial ? SETS[dial.kind].how : ''} count="rockets launched" finish="Mission complete!" asks="Mission control calling">
      <div className="controls planting">
        {dial && (
          <div className="dials">
            {dial.kind === 'clock' ? (
              <>
                <Dial name="Hour hand" tone="coral" blind least={-Infinity} most={Infinity} value={value} onChange={(next) => world.turn((next - value) * big)} />
                <Dial name="Minute hand" tone="violet" blind least={-Infinity} most={Infinity} value={value} onChange={(next) => world.turn((next - value) * small)} />
              </>
            ) : <Dial name={SETS[dial.kind].name} tone="coral" least={dial.least} most={dial.most} steps={dial.steps} value={value} shown={dial.kind === 'tilt' ? reading(dial, value) : `${value}`} onChange={change} />}
          </div>
        )}
        <div className="actions"><Button tone="coral" big onClick={() => world.launch()}>Launch</Button></div>
      </div>
    </RoundFrame>
  );
}

export function BalanceScreen({ world, save, onLeave }: Playing<Balance>): ReactNode {
  const { puzzle, round } = useCell(world.view);
  const { box, added } = useCell(world.tried);
  const busy = useCell(world.busy);
  const solving = puzzle?.kind === 'solve';
  useKeys((key) => {
    if (key === 'Enter') world.letGo();
    else if (key === 'Backspace') world.undo();
    else if (solving && key === 'ArrowRight') world.guess(box + 1);
    else if (solving && key === 'ArrowLeft') world.guess(box - 1);
  });
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Scales ${round + 1} of ${world.total}`} how={solving ? 'Set how much one box weighs. Then let go of the scales.' : 'Tap a weight to add it. Then let go of the scales.'} count="scales balanced" finish="The temple is in balance!" asks="The temple asks">
      {solving ? (
        <div className="controls planting">
          <div className="dials"><Dial name="One box weighs" tone="coral" least={0} most={puzzle.most} value={box} onChange={(n) => world.guess(n)} /></div>
          <div className="actions"><Button tone="coral" big disabled={busy || !box} onClick={() => world.letGo()}>Let go</Button></div>
        </div>
      ) : (
        <div className="controls potion">
          <div className="shelf weights">
            {puzzle?.shelf.map((size) => <button key={size} type="button" disabled={busy || added.length >= MOST_WEIGHTS} onClick={() => world.add(size)} aria-label={`Add a weight of ${size}`}>{size}</button>)}
          </div>
          <div className="actions">
            <Button disabled={busy || !added.length} onClick={() => world.undo()} label="Undo"><Icon.undo /><span>Undo</span></Button>
            <Button disabled={busy || !added.length} onClick={() => world.undo(true)} label="Empty"><Icon.empty /><span>Empty</span></Button>
            <Button tone="coral" big disabled={busy || !added.length} onClick={() => world.letGo()}>Let go</Button>
          </div>
        </div>
      )}
    </RoundFrame>
  );
}

export function PyramidScreen({ world, save, onLeave }: Playing<Pyramid>): ReactNode {
  const { puzzle, round } = useCell(world.view);
  const picked = useCell(world.picked);
  useKeys((key) => {
    if (/^[1-6]$/.test(key)) world.toggle(Number(key) - 1);
    else if (key === 'Enter') world.build();
  });
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Layer ${round + 1} of ${world.total}`} how={`Tap the ${FITS} blocks that fit. Then build.`} count="layers built" finish="Your pyramid is finished!" asks="The sphinx asks">
      <div className="controls potion">
        <div className="blocks">
          {puzzle?.blocks.map(({ face, name }, i) => {
            const on = picked.includes(i);
            return <button key={i} type="button" aria-pressed={on} aria-label={face.kind === 'shape' ? `Block ${i + 1}, ${name}` : name} disabled={!on && picked.length >= FITS} onClick={() => world.toggle(i)}><BlockFace face={face} i={i} /></button>;
          })}
        </div>
        <div className="actions"><Button tone="coral" big disabled={!picked.length} onClick={() => world.build()}>Build</Button></div>
      </div>
    </RoundFrame>
  );
}

export function FactoryScreen({ world, save, onLeave }: Playing<Factory>): ReactNode {
  const { puzzle, round } = useCell(world.view);
  const given = useCell(world.given);
  useKeys((key) => { if (key === 'Enter') world.pack(); });
  const full = world.left === 0;
  return (
    <RoundFrame world={world} save={save} onLeave={onLeave} title={`Order ${round + 1} of ${world.total}`} how={puzzle?.kind === 'mix' ? 'Press + to drop sweets in the box.' : 'Set the numbers to pack the sweets.'} count="orders packed" finish="Every order is packed!" asks="A question first">
      <div className="controls planting">
        <div className="dials">
          {puzzle?.knobs.map(({ name, color, least, most, fixed }, i) => (
            <Dial key={name} name={name} tone={color ?? (i ? 'violet' : 'coral')} fixed={fixed ?? false} least={least} most={full ? given[i]! : most} value={given[i] ?? 0} onChange={(n) => world.set(i, n)} />
          ))}
        </div>
        <div className="actions"><Button tone="coral" big disabled={!given.some((n, i) => n > 0 && !puzzle?.knobs[i]?.fixed)} onClick={() => world.pack()}>Pack it</Button></div>
      </div>
    </RoundFrame>
  );
}
