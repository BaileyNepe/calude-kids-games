import type { ReactNode } from 'react';
import type { Picture as Shape, Question, Thing } from '../maths/types';

const INK = '#2b2350';
const label = (x: number, y: number, text: string, extra: Record<string, unknown> = {}): ReactNode => (
  <text key={`${x},${y},${text}`} x={x} y={y} textAnchor="middle" fontSize="15" fontWeight="700" fill={INK} {...extra}>
    {text.replace(/^-/, '−')}
  </text>
);

function Angles({ shape, labels }: Extract<Shape, { type: 'angles' }>): ReactNode {
  if (shape === 'triangle') {
    const apex = labels.length === 3 && labels[1] === '?';
    const [a, b] = apex ? [labels[0]!, labels[1]!] : [labels[2]!, labels[0]!];
    const right = apex ? labels[2]! : labels[1]!;
    return (
      <svg viewBox="0 0 260 150" role="img" aria-label={`A triangle with angles ${labels.join(', ')}`}>
        <path d={apex ? 'M130 14L46 136h168z' : 'M108 14L30 136h200z'} fill="#d9f6f3" stroke="#18a9a2" strokeWidth="4" strokeLinejoin="round" />
        {label(apex ? 130 : 110, 54, a)}
        {label(apex ? 78 : 66, 128, b)}
        {label(apex ? 182 : 186, 128, right)}
      </svg>
    );
  }
  if (shape === 'parallel') {
    return (
      <svg viewBox="0 0 260 150" role="img" aria-label={`Parallel lines with angles ${labels.join(' and ')}`}>
        <path d="M20 45h220M20 110h220M80 145L175 8" stroke="#18a9a2" strokeWidth="4" strokeLinecap="round" fill="none" />
        {label(178, 38, labels[0]!)}
        {label(90, 104, labels[1]!)}
      </svg>
    );
  }
  const size = Number.parseFloat(labels[0]!);
  const turn = (size * Math.PI) / 180;
  const [x, y] = [130 + Math.cos(turn) * 100, 118 - Math.sin(turn) * 100];
  const mid = turn / 2;
  const other = (turn + Math.PI) / 2;
  return (
    <svg viewBox="0 0 260 140" role="img" aria-label={`Two angles on a straight line: ${labels.join(' and ')}`}>
      <path d={`M130 118L172 118A42 42 0 0 0 ${130 + Math.cos(turn) * 42} ${118 - Math.sin(turn) * 42}z`} fill="#ffe07a" />
      <path d={`M130 118L${130 + Math.cos(turn) * 34} ${118 - Math.sin(turn) * 34}A34 34 0 0 0 96 118z`} fill="#d9c7fb" />
      <path d={`M14 118h232M130 118L${x} ${y}`} stroke="#18a9a2" strokeWidth="4" strokeLinecap="round" fill="none" />
      {label(130 + Math.cos(mid) * 66, 122 - Math.sin(mid) * 58, labels[0]!)}
      {label(130 + Math.cos(other) * 60, 122 - Math.sin(other) * 52, labels[1]!)}
    </svg>
  );
}

function Bar({ parts, shaded, label: text }: Extract<Shape, { type: 'bar' }>): ReactNode {
  const wide = 280 / parts;
  return (
    <svg viewBox="0 0 300 84" role="img" aria-label={`A bar cut into ${parts} equal parts with ${shaded} coloured in`}>
      {Array.from({ length: parts }, (_, i) => (
        <rect key={i} x={10 + i * wide} y={28} width={wide} height={46} fill={i < shaded ? '#ff8fb4' : '#fff'} stroke={INK} strokeWidth={parts > 24 ? 1 : 2.5} />
      ))}
      {text && label(10 + (shaded * wide) / 2, 19, text)}
    </svg>
  );
}

function Line({ min, max, marks }: Extract<Shape, { type: 'line' }>): ReactNode {
  const at = (v: number): number => 24 + ((v - min) / (max - min)) * 252;
  const step = max - min > 40 ? 10 : max - min > 24 ? 5 : 1;
  const ticks = Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => min + i * step);
  return (
    <svg viewBox="0 0 300 92" role="img" aria-label={`A number line from ${min} to ${max} showing ${marks.map((m) => `${m.label} at ${m.at}`).join(', ')}`}>
      <path d="M12 54h276" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      {ticks.map((t) => <path key={t} d={`M${at(t)} 48v12`} stroke={INK} strokeWidth={t === 0 ? 4 : 2} />)}
      {min <= 0 && max >= 0 && !marks.some((m) => m.at === 0) && label(at(0), 80, '0')}
      {marks.map((m, i) => (
        <g key={m.label}>
          <circle cx={at(m.at)} cy={54} r={8} fill={i ? '#18b8b0' : '#ffd23e'} stroke={INK} strokeWidth="2.5" />
          {label(at(m.at), 80, `${m.at}`)}
          {label(at(m.at), 34, m.label, { fontSize: 13 })}
        </g>
      ))}
    </svg>
  );
}

export function Grid({ size, points, line, onPick, picked }: { size: number; points: [number, number][]; line?: { m: number; c: number }; onPick?: (at: [number, number]) => void; picked?: [number, number] | null }): ReactNode {
  const cell = 140 / size;
  const x = (v: number): number => 160 + v * cell;
  const y = (v: number): number => 160 - v * cell;
  const steps = Array.from({ length: size * 2 + 1 }, (_, i) => i - size);
  const choose = onPick && ((e: React.PointerEvent<SVGSVGElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number): number => Math.max(-size, Math.min(size, Math.round(v))) + 0;
    onPick([clamp((((e.clientX - box.left) / box.width) * 320 - 160) / cell), clamp((160 - ((e.clientY - box.top) / box.height) * 320) / cell)]);
  });
  const nudge = onPick && ((e: React.KeyboardEvent): void => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!move) return;
    e.preventDefault();
    const [px, py] = picked ?? [0, 0];
    onPick([Math.max(-size, Math.min(size, px + move[0]!)), Math.max(-size, Math.min(size, py + move[1]!))]);
  });
  const shown = picked ? [...points, picked] : points;
  return (
    <svg className={onPick ? 'grid pickable' : 'grid'} viewBox="0 0 320 320" role={onPick ? 'application' : 'img'} aria-label={onPick ? 'A grid. Use the arrow keys to move the point.' : `A grid showing ${points.map((p) => `(${p.join(', ')})`).join(' and ')}`} tabIndex={onPick ? 0 : undefined} onPointerDown={choose} onKeyDown={nudge}>
      <rect x="20" y="20" width="280" height="280" fill="#fff" rx="4" />
      {steps.map((s) => <path key={s} d={`M${x(s)} 20V300M20 ${y(s)}H300`} stroke={s === 0 ? INK : '#c9dcf0'} strokeWidth={s === 0 ? 3 : 1.5} />)}
      {steps.filter((s) => s !== 0 && s % 2 === 0).map((s) => <g key={s}>{label(x(s), y(0) + 17, `${s}`, { fontSize: 12 })}{label(x(0) - 13, y(s) + 4, `${s}`, { fontSize: 12 })}</g>)}
      {line && <path d={`M${x(-size)} ${y(line.m * -size + line.c)}L${x(size)} ${y(line.m * size + line.c)}`} stroke="#18b8b0" strokeWidth="4" />}
      {shown.map(([px, py]) => <circle key={`${px},${py}`} cx={x(px)} cy={y(py)} r={9} fill="#ff6f7d" stroke={INK} strokeWidth="3" />)}
    </svg>
  );
}

function RightTriangle({ a, b, c }: Extract<Shape, { type: 'right-triangle' }>): ReactNode {
  return (
    <svg viewBox="0 0 260 160" role="img" aria-label={`A right-angled triangle. Short sides ${a} and ${b}${c ? `, long side ${c}` : ''}`}>
      <path d="M56 18V130H216z" fill="#ffe9a6" stroke="#e39a00" strokeWidth="4" strokeLinejoin="round" />
      <path d="M56 112h18v18" fill="none" stroke={INK} strokeWidth="2.5" />
      {label(38, 80, a)}
      {label(136, 151, b)}
      {label(154, 64, c)}
    </svg>
  );
}

function Ratio({ parts, each }: Extract<Shape, { type: 'ratio' }>): ReactNode {
  const wide = Math.min(38, 270 / Math.max(...parts));
  return (
    <svg viewBox={`0 0 300 ${parts.length * 48 + 6}`} role="img" aria-label={`Bars in the ratio ${parts.join(' to ')}. Each box is ${each}`}>
      {parts.map((count, row) => Array.from({ length: count }, (_, i) => (
        <g key={`${row}-${i}`}>
          <rect x={14 + i * wide} y={6 + row * 48} width={wide} height={38} fill={row ? '#a5e8e4' : '#ffb3cd'} stroke={INK} strokeWidth="2.5" />
          {label(14 + (i + 0.5) * wide, 30 + row * 48, each, { fontSize: 14 })}
        </g>
      )))}
    </svg>
  );
}

const THING: Record<Thing, ReactNode> = {
  shell: <><path d="M20 35C8 33 3 22 6 14 9 6 15 4 20 4s11 2 14 10c3 8-2 19-14 21z" fill="#ffb3cd" /><path d="M20 34V6M20 34L11 8M20 34L29 8M15 35h10" fill="none" /></>,
  star: <path d="M20 3.5l5 10.6 11.6 1.5-8.5 8 2.1 11.5L20 29.5 9.8 35.1l2.1-11.5-8.5-8L15 14.1z" fill="#ffd23e" />,
  fish: <><path d="M27 20l9-8v16z" fill="#ff9b52" /><path d="M3 20c5-10 18-12 26 0-8 12-21 10-26 0z" fill="#ffb648" /><circle cx="11" cy="18" r="1.6" fill={INK} /></>,
  apple: <><path d="M20 11c-3-4-15-4-15 8 0 9 6 17 11 17 2 0 3-1 4-1s2 1 4 1c5 0 11-8 11-17 0-12-12-12-15-8z" fill="#ff6f7d" /><path d="M20 11c0-4 1-6 4-8" fill="none" /><path d="M23 7c2-4 6-4 9-3-1 4-5 5-9 3z" fill="#7bd389" /></>,
  flower: <>{[0, 72, 144, 216, 288].map((turn) => <ellipse key={turn} cx="20" cy="10" rx="6.5" ry="8" fill="#b99cf5" transform={`rotate(${turn} 20 20)`} />)}<circle cx="20" cy="20" r="5.5" fill="#ffd23e" /></>,
  acorn: <><path d="M9 17c0 11 6 17 11 20 5-3 11-9 11-20z" fill="#e3a15a" /><path d="M6 17c0-7 6-10 14-10s14 3 14 10c-8 2-20 2-28 0z" fill="#a8713f" /><path d="M20 7c0-2 1-3 2-4" fill="none" /></>,
  snowflake: <g stroke="#5fb4ee" strokeWidth="3.4" fill="none">{[0, 60, 120].map((turn) => <path key={turn} d="M20 4v32M14 8l6 6 6-6M14 32l6-6 6 6" transform={`rotate(${turn} 20 20)`} />)}</g>,
  planet: <><circle cx="20" cy="20" r="11.5" fill="#ff9b7a" /><path d="M12 15h13M10 22h16" stroke="#ffd0b8" fill="none" /><path d="M9.5 17C2 21 1 26 5 27c6 1.5 21-4 29-11 4-4 1-6-4-4.5" fill="none" stroke="#8f7fe8" strokeWidth="3.4" /></>,
  moon: <path d="M26 4C14 5 7 12 7 21s8 15 17 15c4 0 8-2 10-5-9 1-16-5-16-13 0-6 3-11 8-14z" fill="#ffe27a" />,
  banana: <path d="M9 5c1 14 9 23 25 23 2 0 3 3 1 4C20 39 4 27 5 7c0-3 4-4 4-2z" fill="#ffd93b" />,
  cactus: <><path d="M15 36V9c0-7 10-7 10 0v27z" fill="#5fc77a" /><path d="M15 26h-3c-5 0-6-3-6-7v-3c0-3 5-3 5 0v4h4zM25 22h3v-5c0-3 5-3 5 0v4c0 4-2 7-6 7h-2z" fill="#5fc77a" /><circle cx="20" cy="4.5" r="3" fill="#ff7fb0" /></>,
  sweet: <><path d="M12 20L3 12v16zM28 20l9-8v16z" fill="#ffd1e6" /><circle cx="20" cy="20" r="9.5" fill="#ff7fbf" /><path d="M15 14c4 2 6 6 6 13" stroke="#fff" fill="none" /></>,
  gem: <><path d="M11 7h18l8 10-17 19L3 17z" fill="#8fdcff" /><path d="M3 17h34M11 7l4 10 5 19 5-19 4-10" fill="none" /></>,
  cloud: <path d="M10 31c-9 0-9-12 0-12 0-10 14-13 17-3 11-1 11 15 1 15z" fill="#e4f1ff" />,
};

function Things({ groups, thing, gone = 0 }: Extract<Shape, { type: 'things' }>): ReactNode {
  const across = groups.length === 1 ? 5 : Math.min(5, Math.max(...groups));
  const rows = Math.ceil(Math.max(...groups) / across);
  const [wide, high] = [across * 44 + 16, rows * 44 + 16];
  const perLine = groups.length === 1 ? 1 : wide > 150 ? 1 : 2;
  const lines = Math.ceil(groups.length / perLine);
  const total = groups.reduce((a, b) => a + b, 0);
  return (
    <svg viewBox={`0 0 ${perLine * (wide + 12) + 4} ${lines * (high + 12) + 4}`} role="img" aria-label={groups.length > 1 ? `${groups.length} groups: ${groups.join(' and ')}` : `${total} ${thing}s${gone ? ` with ${gone} crossed out` : ''}`}>
      {groups.map((count, g) => (
        <g key={g} transform={`translate(${8 + (g % perLine) * (wide + 12)} ${8 + Math.floor(g / perLine) * (high + 12)})`}>
          <rect width={wide} height={high} rx="16" fill="#fff" stroke="#c9dcf0" strokeWidth="3" />
          {Array.from({ length: count }, (_, i) => (
            <g key={i} transform={`translate(${10 + (i % across) * 44} ${10 + Math.floor(i / across) * 44})`} stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" opacity={i >= count - gone ? 0.45 : 1}>
              {THING[thing]}
              {i >= count - gone && <path d="M5 5l30 30M35 5L5 35" stroke="#e8455f" strokeWidth="4.5" fill="none" />}
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

function Frame({ filled, more = 0, size }: Extract<Shape, { type: 'frame' }>): ReactNode {
  const frames = size === 20 ? 2 : 1;
  const rows = size === 5 ? 1 : 2;
  return (
    <svg viewBox={`0 0 ${frames * 206 + 4} ${rows * 38 + 12}`} role="img" aria-label={`${filled} dots${more ? ` and ${more} more` : ''} in ${frames === 2 ? 'two boxes of ten' : `a box of ${size}`}`}>
      {Array.from({ length: size }, (_, i) => {
        const [x, y] = [6 + Math.floor(i / 10) * 206 + (i % 5) * 38, 6 + (Math.floor(i / 5) % 2) * 38];
        return (
          <g key={i}>
            <rect x={x} y={y} width="38" height="38" fill="#fff" stroke={INK} strokeWidth="2.5" />
            {i < filled + more && <circle cx={x + 19} cy={y + 19} r="12.5" fill={i < filled ? '#ff6f7d' : '#18b8b0'} />}
          </g>
        );
      })}
    </svg>
  );
}

function Blocks({ tens, ones }: Extract<Shape, { type: 'blocks' }>): ReactNode {
  const start = tens * 24 + 26;
  return (
    <svg viewBox={`0 0 ${start + 60} 154`} role="img" aria-label={`${tens} long blocks of ten and ${ones} little blocks`}>
      {Array.from({ length: tens }, (_, t) => Array.from({ length: 10 }, (_, i) => <rect key={`${t}-${i}`} x={8 + t * 24} y={6 + i * 14} width="16" height="14" fill="#8fc8ff" stroke={INK} strokeWidth="1.8" />))}
      {Array.from({ length: ones }, (_, i) => <rect key={i} x={start + (i % 2) * 24} y={132 - Math.floor(i / 2) * 22} width="16" height="14" fill="#ffd23e" stroke={INK} strokeWidth="1.8" />)}
    </svg>
  );
}

const corners = (n: number, turn = 0, r = 58): string => Array.from({ length: n }, (_, i) => `${(80 + Math.sin(turn + (i / n) * Math.PI * 2) * r).toFixed(1)},${(72 - Math.cos(turn + (i / n) * Math.PI * 2) * r).toFixed(1)}`).join(' ');

function Figure({ shape }: Extract<Shape, { type: 'shape' }>): ReactNode {
  const body = { fill: '#9fe3dd', stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const };
  const side = { ...body, fill: '#5cc4bc' };
  const top = { ...body, fill: '#cdf4f0' };
  const drawn: Record<typeof shape, ReactNode> = {
    circle: <circle cx="80" cy="72" r="56" {...body} />,
    triangle: <polygon points={corners(3, 0, 64)} {...body} />,
    square: <rect x="28" y="20" width="104" height="104" {...body} />,
    rectangle: <rect x="10" y="38" width="140" height="68" {...body} />,
    pentagon: <polygon points={corners(5)} {...body} />,
    hexagon: <polygon points={corners(6, Math.PI / 6)} {...body} />,
    octagon: <polygon points={corners(8, Math.PI / 8)} {...body} />,
    cube: <><path d="M28 50h72v72H28z" {...body} /><path d="M28 50l28-28h72l-28 28z" {...top} /><path d="M100 50l28-28v72l-28 28z" {...side} /></>,
    cuboid: <><path d="M8 62h106v52H8z" {...body} /><path d="M8 62l32-28h106l-32 28z" {...top} /><path d="M114 62l32-28v52l-32 28z" {...side} /></>,
    sphere: <><circle cx="80" cy="72" r="56" {...body} /><path d="M24 72c0 20 112 20 112 0" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="6 6" /><ellipse cx="60" cy="46" rx="15" ry="9" fill="#fff" fillOpacity="0.75" transform="rotate(-32 60 46)" /></>,
    cylinder: <><path d="M36 32v80c0 22 88 22 88 0V32" {...body} /><ellipse cx="80" cy="32" rx="44" ry="16" {...top} /></>,
    cone: <><path d="M80 10L32 112c4 24 92 24 96 0z" {...body} /><path d="M32 112c4-20 92-20 96 0" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="6 6" /></>,
    pyramid: <><path d="M80 12L20 108l72 24z" {...body} /><path d="M80 12l12 120 50-34z" {...side} /></>,
  };
  return <svg viewBox="0 0 160 144" role="img" aria-label="A shape to look at">{drawn[shape]}</svg>;
}

function Clock({ hour, minute }: Extract<Shape, { type: 'clock' }>): ReactNode {
  const hand = (turn: number, long: number, wide: number, color: string): ReactNode => <path d={`M100 100L${(100 + Math.sin(turn) * long).toFixed(1)} ${(100 - Math.cos(turn) * long).toFixed(1)}`} stroke={color} strokeWidth={wide} strokeLinecap="round" />;
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`A clock. The short hand is ${minute ? `between ${hour} and ${(hour % 12) + 1}` : `on ${hour}`} and the long hand is on ${minute / 5 || 12}`}>
      <circle cx="100" cy="100" r="92" fill="#fff" stroke={INK} strokeWidth="6" />
      {Array.from({ length: 60 }, (_, i) => {
        const turn = (i / 60) * Math.PI * 2;
        const [s, c] = [Math.sin(turn), Math.cos(turn)];
        return <path key={i} d={`M${100 + s * 86} ${100 - c * 86}L${100 + s * (i % 5 ? 82 : 78)} ${100 - c * (i % 5 ? 82 : 78)}`} stroke={INK} strokeWidth={i % 5 ? 1.2 : 3} />;
      })}
      {Array.from({ length: 12 }, (_, i) => label(100 + Math.sin(((i + 1) / 6) * Math.PI) * 65, 107 - Math.cos(((i + 1) / 6) * Math.PI) * 65, `${i + 1}`, { fontSize: 19 }))}
      {hand(((hour % 12) + minute / 60) * (Math.PI / 6), 32, 8, '#ff6f7d')}
      {hand((minute / 30) * Math.PI, 52, 5, INK)}
      <circle cx="100" cy="100" r="6" fill={INK} />
    </svg>
  );
}

const COIN: Record<number, { r: number; face: string; edge: string }> = {
  10: { r: 24, face: '#e8a06a', edge: '#b4693a' },
  20: { r: 27, face: '#dfe5ee', edge: '#9aa6ba' },
  50: { r: 30, face: '#dfe5ee', edge: '#9aa6ba' },
  100: { r: 28, face: '#ffd968', edge: '#d49a1c' },
  200: { r: 32, face: '#ffd968', edge: '#d49a1c' },
};

export function Coin({ cents }: { cents: number }): ReactNode {
  const { r, face, edge } = COIN[cents]!;
  return (
    <g>
      <circle r={r} fill={edge} stroke={INK} strokeWidth="2.5" />
      <circle r={r - 5} fill={face} />
      <text y="6.5" textAnchor="middle" fontSize="18" fontWeight="700" fill={INK}>{cents >= 100 ? `$${cents / 100}` : `${cents}c`}</text>
    </g>
  );
}

function Coins({ cents }: Extract<Shape, { type: 'coins' }>): ReactNode {
  return (
    <svg viewBox={`0 0 ${cents.length * 72 + 8} 76`} role="img" aria-label={`Coins: ${cents.map((c) => (c >= 100 ? `$${c / 100}` : `${c} cents`)).join(', ')}`}>
      {cents.map((c, i) => <g key={i} transform={`translate(${40 + i * 72} 38)`}><Coin cents={c} /></g>)}
    </svg>
  );
}

function Tiles({ wide, high, labels, squares, missing }: Extract<Shape, { type: 'tiles' }>): ReactNode {
  const cell = Math.min(220 / wide, 120 / high);
  const [w, h] = [wide * cell, high * cell];
  const left = (300 - w) / 2;
  const [cw, ch] = missing ? [missing[0] * cell, missing[1] * cell] : [0, 0];
  const edge = missing ? `M${left} 8H${left + w - cw}V${8 + ch}H${left + w}V${8 + h}H${left}z` : `M${left} 8H${left + w}V${8 + h}H${left}z`;
  return (
    <svg viewBox={`0 0 300 ${h + (labels ? 36 : 16)}`} role="img" aria-label={squares ? `${high} rows of ${wide} squares` : `A rectangle, ${labels?.join(' by ') ?? ''}${missing ? ', with one corner cut out' : ''}`}>
      <path d={edge} fill="#c8efb4" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      {squares && Array.from({ length: wide - 1 }, (_, i) => <path key={`x${i}`} d={`M${left + (i + 1) * cell} 8v${h}`} stroke={INK} strokeWidth="2" />)}
      {squares && Array.from({ length: high - 1 }, (_, i) => <path key={`y${i}`} d={`M${left} ${8 + (i + 1) * cell}h${w}`} stroke={INK} strokeWidth="2" />)}
      {missing && <path d={`M${left + w - cw} 8h${cw}v${ch}`} fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="6 6" />}
      {labels && label(left + w / 2, h + 28, labels[0])}
      {labels && label(left - 8, 13 + h / 2, labels[1], { textAnchor: 'end' })}
    </svg>
  );
}

export function Picture({ picture }: { picture: Shape }): ReactNode {
  switch (picture.type) {
    case 'bar': return <Bar {...picture} />;
    case 'cut': return <Bar {...picture} type="bar" />;
    case 'line': return <Line {...picture} />;
    case 'angles': return <Angles {...picture} />;
    case 'grid': return <Grid {...picture} />;
    case 'right-triangle': return <RightTriangle {...picture} />;
    case 'ratio': return <Ratio {...picture} />;
    case 'things': return <Things {...picture} />;
    case 'frame': return <Frame {...picture} />;
    case 'blocks': return <Blocks {...picture} />;
    case 'shape': return <Figure {...picture} />;
    case 'clock': return <Clock {...picture} />;
    case 'coins': return <Coins {...picture} />;
    case 'tiles': return <Tiles {...picture} />;
  }
}

const HELPERS: readonly Shape['type'][] = ['bar', 'line', 'grid', 'ratio'];
const working = (picture: Shape): boolean => picture.type === 'frame' && picture.more !== undefined;

export const showsWithQuestion = ({ picture }: Question): boolean => picture !== undefined && !HELPERS.includes(picture.type) && !working(picture);
export const showsWithHint = ({ picture }: Question): boolean => picture !== undefined && working(picture);
