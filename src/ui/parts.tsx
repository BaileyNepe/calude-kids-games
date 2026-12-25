import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { WebGLRenderer } from 'three';
import { portrait, portraitNow, type Shot } from '../art/portraits';
import type { Input } from '../engine/input';
import { say, sound } from '../engine/sound';
import { isSum, type Reading } from '../maths/words';
import { Icon } from './icons';
import { Maths } from './maths';

type Tone = 'coral' | 'teal' | 'sun' | 'lilac' | 'white';

export function Button({ tone = 'white', big, children, onClick, disabled, label, className = '' }: { tone?: Tone; big?: boolean; children: ReactNode; onClick: () => void; disabled?: boolean; label?: string; className?: string }): ReactNode {
  return (
    <button type="button" className={`button ${tone} ${big ? 'big' : ''} ${className}`} onClick={onClick} disabled={disabled} aria-label={label}>
      {children}
    </button>
  );
}

export function Photo({ renderer, shot }: { renderer: WebGLRenderer; shot: Shot }): ReactNode {
  const [taken, setTaken] = useState({ key: shot.key, url: portraitNow(shot.key) });
  useEffect(() => {
    let live = true;
    void portrait(renderer, shot).then((url) => live && setTaken({ key: shot.key, url }));
    return () => {
      live = false;
    };
  }, [renderer, shot.key]);
  const url = taken.key === shot.key ? taken.url : portraitNow(shot.key);
  return url ? <img src={url} alt="" draggable={false} /> : <span className="blank" />;
}

export function Ask({ reading: { given, ask, plain } }: { reading: Reading }): ReactNode {
  return (
    <div className="ask">
      {given.map((line) => <p key={line} className={isSum(line) ? 'shown' : 'fact'}><Maths keys={!isSum(line)}>{line}</Maths></p>)}
      <p className={plain ? 'shown' : 'asked'}><Maths>{ask}</Maths></p>
    </div>
  );
}

export function Steps({ steps, shown = steps.length }: { steps: string[]; shown?: number }): ReactNode {
  return <ol className="steps">{steps.map((s, i) => <li key={i} className={i < shown ? '' : 'later'}><span><Maths>{s}</Maths></span></li>)}</ol>;
}

export function Tries({ left }: { left: number }): ReactNode {
  return (
    <span className="tries">
      <span aria-hidden="true">{[1, 2].map((n) => <i key={n} className={n <= left ? 'on' : ''} />)}</span>
      {left === 2 ? '2 tries' : 'Last try'}
    </span>
  );
}

export function XpBar({ xp, need }: { xp: number; need: number }): ReactNode {
  return (
    <div className="xp-bar" role="progressbar" aria-label="XP" aria-valuemin={0} aria-valuemax={need} aria-valuenow={xp}>
      <i style={{ transform: `scaleX(${need ? xp / need : 1})` }} />
      <span>{xp} of {need} XP</span>
    </div>
  );
}

export function ReadButton({ text }: { text: string }): ReactNode {
  return (
    <button type="button" className="round" onClick={() => say(text)} aria-label="Read it to me">
      <Icon.speaker />
    </button>
  );
}

export function useReadAloud(on: boolean, text: string): void {
  useEffect(() => {
    if (on && text) say(text);
  }, [on, text]);
}

export function Sorter({ items, order, onOrder, low, high, bottles }: { items: { label: ReactNode; name: string; color?: string }[]; order: number[]; onOrder: (order: number[]) => void; low: string; high: string; bottles?: boolean }): ReactNode {
  const [held, setHeld] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ item: number; x: number; from: number } | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<number, HTMLButtonElement>());

  const move = (item: number, to: number): void => {
    const rest = order.filter((i) => i !== item);
    rest.splice(Math.max(0, Math.min(rest.length, to)), 0, item);
    sound.play('pop');
    onOrder(rest);
  };
  const tap = (item: number): void => {
    if (held === null) return setHeld(item);
    if (held !== item) {
      const next = [...order];
      const [a, b] = [next.indexOf(held), next.indexOf(item)];
      [next[a], next[b]] = [item, held];
      sound.play('pop');
      onOrder(next);
    }
    setHeld(null);
  };

  return (
    <div className="sorter">
      <div className={`tiles ${bottles ? 'bottles' : ''}`} ref={row}>
        {order.map((item, place) => {
          const { label, name, color } = items[item]!;
          const moving = drag?.item === item && Math.abs(drag.x - drag.from) > 6;
          return (
            <button
              key={item}
              type="button"
              ref={(el) => void (el ? buttons.current.set(item, el) : buttons.current.delete(item))}
              className={`tile ${held === item ? 'held' : ''} ${moving ? 'moving' : ''}`}
              style={moving ? { transform: `translate(${drag.x - drag.from}px, -14px)` } : undefined}
              aria-label={`${name}, place ${place + 1} of ${order.length}${held === item ? ', picked up' : ''}`}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ item, x: e.clientX, from: e.clientX });
              }}
              onPointerMove={(e) => drag?.item === item && setDrag({ ...drag, x: e.clientX })}
              onPointerCancel={() => setDrag(null)}
              onPointerUp={(e) => {
                const far = drag ? e.clientX - drag.from : 0;
                setDrag(null);
                if (Math.abs(far) <= 6) return tap(item);
                setHeld(null);
                const to = order.filter((i) => i !== item).filter((i) => {
                  const box = buttons.current.get(i)!.getBoundingClientRect();
                  return box.left + box.width / 2 < e.clientX;
                }).length;
                move(item, to);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  move(item, place + (e.key === 'ArrowLeft' ? -1 : 1));
                  requestAnimationFrame(() => buttons.current.get(item)?.focus());
                } else if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  tap(item);
                }
              }}
            >
              {bottles && (
                <svg viewBox="0 0 80 110" aria-hidden="true">
                  <path d="M30 8h20v26c0 5 3 8 8 12 9 7 14 16 14 28 0 17-13 28-32 28S8 91 8 74c0-12 5-21 14-28 5-4 8-7 8-12z" fill="#ffffff" fillOpacity="0.75" stroke="#2b2350" strokeWidth="4" />
                  <path d="M13 66c7-6 13 5 27 0s20-5 27 0c1 3 1 5 1 8 0 15-11 24-28 24S12 89 12 74c0-3 0-5 1-8z" fill={color} />
                  <circle cx="28" cy="80" r="4" fill="#fff" fillOpacity="0.7" />
                  <circle cx="38" cy="89" r="2.5" fill="#fff" fillOpacity="0.7" />
                  <rect x="27" y="2" width="26" height="12" rx="4" fill="#c98a52" stroke="#2b2350" strokeWidth="4" />
                </svg>
              )}
              <span className="tile-label">{label}</span>
            </button>
          );
        })}
      </div>
      <div className="ends">
        <span>{low}</span>
        <i />
        <span>{high}</span>
      </div>
    </div>
  );
}

export function Stick({ input }: { input: Input }): ReactNode {
  const [knob, setKnob] = useState<{ x: number; y: number } | null>(null);
  const push = (e: React.PointerEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    let [x, y] = [(e.clientX - box.left - box.width / 2) / 46, (e.clientY - box.top - box.height / 2) / 46];
    const far = Math.hypot(x, y);
    if (far > 1) [x, y] = [x / far, y / far];
    input.stick.x = x;
    input.stick.y = -y;
    setKnob({ x, y });
  };
  const rest = (): void => {
    input.stick.x = input.stick.y = 0;
    setKnob(null);
  };
  useEffect(() => () => {
    input.stick.x = input.stick.y = 0;
  }, [input]);
  return (
    <div
      className="stick"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        push(e);
      }}
      onPointerMove={(e) => knob && push(e)}
      onPointerUp={rest}
      onPointerCancel={rest}
      onLostPointerCapture={rest}
    >
      <i style={{ transform: `translate(${(knob?.x ?? 0) * 46}px, ${(knob?.y ?? 0) * 46}px)` }} />
    </div>
  );
}

export function Pad({ input }: { input: Input }): ReactNode {
  const hold = (x: number, y: number, name: string, icon: ReactNode, spot: string): ReactNode => {
    const off = (): void => {
      input.stick.x = input.stick.y = 0;
    };
    return (
      <button
        type="button"
        className={`pad-key ${spot}`}
        aria-label={name}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          input.hold(x, y);
        }}
        onPointerUp={off}
        onPointerCancel={off}
        onLostPointerCapture={off}
        onContextMenu={(e) => e.preventDefault()}
        tabIndex={-1}
      >
        {icon}
      </button>
    );
  };
  useEffect(() => () => {
    input.stick.x = input.stick.y = 0;
  }, [input]);
  return (
    <div className="pad">
      {hold(0, 1, 'Rise', <Icon.up />, 'up')}
      {hold(-1, 0, 'Go left', <Icon.left />, 'left')}
      {hold(1, 0, 'Go right', <Icon.right />, 'right')}
      {hold(0, -1, 'Dive deeper', <Icon.down />, 'down')}
    </div>
  );
}

export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }): ReactNode {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className={`sheet ${wide ? 'wide' : ''}`} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === box.current && onClose()}>
      <div className="sheet-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="round" onClick={onClose} aria-label="Close"><Icon.close /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
