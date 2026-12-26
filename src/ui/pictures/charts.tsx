import type { ReactNode } from 'react';
import type { Chart as Data, Picture } from '../../maths/types';
import { INK, label, PAINT, PALE, ThingArt, wedge } from './ink';

type Of<K extends Data['kind']> = Extract<Data, { kind: K }>;
type Drawn<T extends Picture['type']> = Extract<Picture, { type: T }>;

const SMALL = { fontSize: 14 };
const [LEFT, RIGHT, TOP, FOOT] = [40, 312, 30, 172];
const SETS = [PAINT.blue, PAINT.pink];

function Pictures({ rows }: Of<'pictures'>): ReactNode {
  const most = Math.max(...rows.map((r) => r.count));
  return (
    <svg viewBox={`0 0 ${most * 44 + 12} ${rows.length * 46 + 4}`} role="img" aria-label={rows.map((r) => `${r.count} ${r.thing}${r.count === 1 ? '' : 's'}`).join(', ')}>
      {rows.map(({ thing, count }, row) => (
        <g key={thing}>
          {row > 0 && <path d={`M4 ${row * 46 + 1}H${most * 44 + 8}`} stroke={PALE} strokeWidth="2.5" />}
          {Array.from({ length: count }, (_, i) => <ThingArt key={i} thing={thing} transform={`translate(${6 + i * 44} ${4 + row * 46})`} />)}
        </g>
      ))}
    </svg>
  );
}

const Scale = ({ top, step, y }: { top: number; step: number; y: (v: number) => number }): ReactNode =>
  Array.from({ length: top / step + 1 }, (_, i) => i * step).map((v) => (
    <g key={v}>
      <path d={`M${LEFT} ${y(v)}H${RIGHT}`} stroke={v ? PALE : INK} strokeWidth={v ? 1.8 : 3} />
      {label(LEFT - 8, y(v) + 5, `${v}`, { ...SMALL, textAnchor: 'end' })}
    </g>
  ));

const upTo = (top: number) => (v: number): number => FOOT - (v / top) * (FOOT - TOP);

function Bars({ names, sets, step }: Of<'bars'>): ReactNode {
  const top = Math.ceil(Math.max(...sets.flatMap((s) => s.values)) / step) * step;
  const y = upTo(top);
  const slot = (RIGHT - LEFT) / names.length;
  const wide = sets.length > 1 ? slot * 0.34 : slot * 0.56;
  return (
    <svg viewBox="0 0 320 196" role="img" aria-label={sets.map((s) => `${s.name}: ${names.map((n, i) => `${n} ${s.values[i]}`).join(', ')}`).join('. ')}>
      {sets.length > 1
        ? sets.map((s, i) => <g key={s.name}><rect x={LEFT + i * 84} y="4" width="15" height="15" rx="3" fill={SETS[i]} stroke={INK} strokeWidth="2" />{label(LEFT + 21 + i * 84, 17, s.name, { ...SMALL, textAnchor: 'start' })}</g>)
        : label(LEFT, 17, sets[0]!.name, { ...SMALL, textAnchor: 'start' })}
      <Scale top={top} step={step} y={y} />
      {names.map((name, i) => label(LEFT + slot * (i + 0.5), FOOT + 18, name, SMALL))}
      {sets.map((s, n) => s.values.map((v, i) => (
        <rect key={`${n}-${i}`} x={LEFT + slot * (i + 0.5) + (n - sets.length / 2) * wide} y={y(v)} width={wide} height={FOOT - y(v)} fill={SETS[n]} stroke={INK} strokeWidth="2.2" />
      )))}
    </svg>
  );
}

function Dots({ counts, about }: Of<'dots'>): ReactNode {
  const x = (i: number): number => 40 + i * 48;
  return (
    <svg viewBox="0 0 320 196" role="img" aria-label={counts.map((n, i) => `${n} above ${i}`).join(', ')}>
      <path d="M16 146H304" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      {counts.map((n, i) => (
        <g key={i}>
          <path d={`M${x(i)} 141v10`} stroke={INK} strokeWidth="2.4" />
          {label(x(i), 167, `${i}`)}
          {Array.from({ length: n }, (_, k) => <circle key={k} cx={x(i)} cy={131 - k * 22} r="8.5" fill={PAINT.pink} stroke={INK} strokeWidth="2.2" />)}
        </g>
      ))}
      {label(160, 189, `number of ${about}`, SMALL)}
    </svg>
  );
}

function Lines({ names, values, step, about }: Of<'line'>): ReactNode {
  const top = Math.ceil(Math.max(...values) / (step * 2)) * step * 2;
  const y = upTo(top);
  const x = (i: number): number => LEFT + 22 + (i * (RIGHT - LEFT - 44)) / (names.length - 1);
  return (
    <svg viewBox="0 0 320 196" role="img" aria-label={`${about}: ${names.map((n, i) => `${n} ${values[i]}`).join(', ')}`}>
      {label(LEFT, 17, about, { ...SMALL, textAnchor: 'start' })}
      {Array.from({ length: top / step + 1 }, (_, i) => i * step).map((v) => (
        <g key={v}>
          <path d={`M${LEFT} ${y(v)}H${RIGHT}`} stroke={v ? PALE : INK} strokeWidth={v ? 1.6 : 3} />
          {(top / step <= 7 || (v / step) % 2 === 0) && label(LEFT - 8, y(v) + 5, `${v}`, { ...SMALL, textAnchor: 'end' })}
        </g>
      ))}
      {names.map((name, i) => <g key={name}><path d={`M${x(i)} ${TOP}V${FOOT}`} stroke={PALE} strokeWidth="1.2" />{label(x(i), FOOT + 18, name, { fontSize: 13 })}</g>)}
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke="#e8455f" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="5.5" fill="#fff" stroke="#e8455f" strokeWidth="3.4" />)}
    </svg>
  );
}

function Scatter({ points, across, up }: Of<'scatter'>): ReactNode {
  return (
    <svg viewBox="0 0 320 196" role="img" aria-label={`A scatter graph of ${up} against ${across}`}>
      <path d="M44 12V166H308" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M38 18l6-8 6 8M302 160l8 6-8 6" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map(([x, y], i) => <circle key={i} cx={52 + x * 25} cy={160 - y * 14.4} r="6" fill={PAINT.blue} stroke={INK} strokeWidth="2.2" />)}
      {label(176, 188, across)}
      {label(0, 0, up, { transform: 'translate(28 90) rotate(-90)' })}
    </svg>
  );
}

export function Chart(data: Data): ReactNode {
  switch (data.kind) {
    case 'pictures': return <Pictures {...data} />;
    case 'bars': return <Bars {...data} />;
    case 'dots': return <Dots {...data} />;
    case 'line': return <Lines {...data} />;
    case 'scatter': return <Scatter {...data} />;
  }
}

export function Spinner({ parts }: Drawn<'spinner'>): ReactNode {
  const turn = 360 / parts.length;
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`A spinner with ${parts.length} equal parts: ${parts.join(', ')}`}>
      {parts.map((paint, i) => <path key={i} d={wedge([100, 100], 92, 90 + i * turn, 90 + (i + 1) * turn)} fill={PAINT[paint]} stroke={INK} strokeWidth="3" strokeLinejoin="round" />)}
      <path d="M100 42l11 56a11 11 0 1 1-22 0z" fill="#fff" stroke={INK} strokeWidth="3" strokeLinejoin="round" transform={`rotate(${turn / 2 + 20} 100 100)`} />
      <circle cx="100" cy="100" r="4" fill={INK} />
    </svg>
  );
}

export const Table = ({ head, rows }: Drawn<'table'>): ReactNode => (
  <table>
    <thead><tr>{head.map((h, i) => (h ? <th key={i} scope="col">{h}</th> : <td key={i} />))}</tr></thead>
    <tbody>{rows.map(([first, ...rest]) => <tr key={first}><th scope="row">{first}</th>{rest.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
  </table>
);
