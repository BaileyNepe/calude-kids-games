import type { ReactNode } from 'react';
import type { Picture as Shape, Question } from '../maths/types';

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
    <svg viewBox="0 0 260 160" role="img" aria-label={`A right-angled triangle. Short sides ${a} and ${b}, long side ${c}`}>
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

export function Picture({ picture }: { picture: Shape }): ReactNode {
  switch (picture.type) {
    case 'bar': return <Bar {...picture} />;
    case 'line': return <Line {...picture} />;
    case 'angles': return <Angles {...picture} />;
    case 'grid': return <Grid {...picture} />;
    case 'right-triangle': return <RightTriangle {...picture} />;
    case 'ratio': return <Ratio {...picture} />;
  }
}

export const showsWithQuestion = (q: Question): boolean => q.picture?.type === 'angles' || q.picture?.type === 'right-triangle';
