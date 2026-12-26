import type { ReactNode } from 'react';
import type { Picture } from '../../maths/types';
import { INK, label, points, TEAL, wedge } from './ink';

type Drawn<T extends Picture['type']> = Extract<Picture, { type: T }>;
type At = readonly [number, number];

const rad = (degrees: number): number => (degrees * Math.PI) / 180;
const out = ([x, y]: At, degrees: number, far: number): At => [x + Math.cos(rad(degrees)) * far, y - Math.sin(rad(degrees)) * far];
const Solid = { stroke: INK, strokeWidth: 3.5, strokeLinejoin: 'round' as const };
const Hidden = { fill: 'none', stroke: INK, strokeWidth: 2.4, strokeDasharray: '6 5' };

export function Angle({ degrees }: Drawn<'angle'>): ReactNode {
  const ends = [0, degrees].map((d) => out([0, 0], d, 88));
  const all: At[] = [[0, 0], [30, 0], ...(degrees > 180 ? [[-30, 0], [0, 30]] as At[] : []), ...ends];
  const [xs, ys] = [all.map(([x]) => x), all.map(([, y]) => y)];
  const at: At = [130 - (Math.min(...xs) + Math.max(...xs)) / 2, 100 - (Math.min(...ys) + Math.max(...ys)) / 2];
  const [a, b] = ends.map(([x, y]): At => [x + at[0], y + at[1]]) as [At, At];
  return (
    <svg viewBox="0 0 260 200" role="img" aria-label="An angle to look at">
      <path d={wedge(at, 34, 0, degrees)} fill="#ffe07a" stroke={INK} strokeWidth="2" />
      <polyline points={points([a, at, b])} fill="none" stroke={TEAL} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={at[0]} cy={at[1]} r="6" fill={INK} />
    </svg>
  );
}

const FILLS = ['#ffe07a', '#ffc2d8', '#d9c7fb'];

function RoundPoint({ labels }: { labels: string[] }): ReactNode {
  const [a, b] = labels.map((l) => Number.parseFloat(l)) as [number, number];
  const middle: At = [130, 84];
  const starts = [90, 90 + a, 90 + a + b, 450];
  return (
    <svg viewBox="0 0 260 168" role="img" aria-label={`Three angles around a point: ${labels.join(', ')}`}>
      {labels.map((_, i) => <path key={i} d={wedge(middle, 36, starts[i]!, starts[i + 1]!)} fill={FILLS[i]} />)}
      {starts.slice(0, 3).map((d) => <polyline key={d} points={points([middle, out(middle, d, 76)])} stroke={TEAL} strokeWidth="4.5" strokeLinecap="round" />)}
      {labels.map((text, i) => {
        const [x, y] = out(middle, (starts[i]! + starts[i + 1]!) / 2, 58);
        return label(x, y + 5, text, { fontSize: 17 });
      })}
    </svg>
  );
}

function LinePair({ labels }: { labels: string[] }): ReactNode {
  const size = Number.parseFloat(labels[0]!);
  const middle: At = [130, 118];
  const texts = [out(middle, size / 2, 64), out(middle, (size + 180) / 2, 64)];
  return (
    <svg viewBox="0 0 260 140" role="img" aria-label={`Two angles on a straight line: ${labels.join(' and ')}`}>
      <path d={wedge(middle, 42, 0, size)} fill="#ffe07a" />
      <path d={wedge(middle, 34, size, 180)} fill="#d9c7fb" />
      <polyline points={points([[14, 118], [246, 118]])} stroke={TEAL} strokeWidth="4" strokeLinecap="round" />
      <polyline points={points([middle, out(middle, size, 100)])} stroke={TEAL} strokeWidth="4" strokeLinecap="round" />
      {texts.map(([x, y], i) => label(x, y + 6, labels[i]!))}
    </svg>
  );
}

function InTriangle({ labels }: { labels: string[] }): ReactNode {
  const matching = labels[1] === '?';
  const [first, second] = labels.map((l) => Number.parseFloat(l)) as [number, number];
  const [left, right] = matching ? [90 - first / 2, 90 - first / 2] : [first, second];
  const top = 180 - left - right;
  const tall = 1 / (1 / Math.tan(rad(left)) + 1 / Math.tan(rad(right)));
  const peak = tall / Math.tan(rad(left));
  const [from, to] = [Math.min(0, peak), Math.max(1, peak)];
  const unit = Math.min(228 / (to - from), 124 / tall);
  const start = 130 - ((from + to) / 2) * unit;
  const high = tall * unit;
  const [a, b, c]: [At, At, At] = [[start, 12 + high], [start + unit, 12 + high], [start + peak * unit, 12]];
  const said = matching ? [labels[1]!, labels[2]!, labels[0]!] : labels;
  const half = (text: string): number => text.length * 4.5;
  const beside = (size: number, text: string): number => Math.max(28, 8 / Math.sin(rad(size / 2)) + half(text));
  const spots = [out(a, left / 2, beside(left, said[0]!)), out(b, 180 - right / 2, beside(right, said[1]!)), out(c, 180 + left + top / 2, Math.max(28, half(said[2]!) / Math.tan(rad(top / 2)) + 9))];
  const tick = (from: At): ReactNode => {
    const middle: At = [from[0] * 0.7 + c[0] * 0.3, from[1] * 0.7 + c[1] * 0.3];
    const across = (Math.atan2(c[0] - from[0], c[1] - from[1]) * 180) / Math.PI;
    return <polyline key={from[0]} points={points([out(middle, across, 8), out(middle, across, -8)])} stroke={TEAL} strokeWidth="4" strokeLinecap="round" />;
  };
  return (
    <svg viewBox={`0 0 260 ${(high + 24).toFixed(0)}`} role="img" aria-label={`A triangle with angles ${labels.join(', ')}`}>
      <polygon points={points([a, b, c])} fill="#d9f6f3" />
      <path d={wedge(a, 20, 0, left) + wedge(b, 20, 180 - right, 180) + wedge(c, 20, 180 + left, 360 - right)} fill="#ffe07a" />
      <polygon points={points([a, b, c])} fill="none" stroke={TEAL} strokeWidth="4" strokeLinejoin="round" />
      {matching && [a, b].map(tick)}
      {spots.map(([x, y], i) => label(x, y + 5, said[i]!))}
    </svg>
  );
}

export function Angles({ shape, labels }: Drawn<'angles'>): ReactNode {
  return shape === 'triangle' ? <InTriangle labels={labels} /> : shape === 'point' ? <RoundPoint labels={labels} /> : <LinePair labels={labels} />;
}

export function Parallel({ pair, labels }: Drawn<'parallel'>): ReactNode {
  const slope = Number.parseFloat(labels[0]);
  const [high, low] = [44, 140];
  const lean = (low - high) / 2 / Math.tan(rad(slope));
  const [top, bottom]: [At, At] = [[140 + lean, high], [140 - lean, low]];
  const [from, to] = { corresponding: [0, slope], alternate: [180, 180 + slope], 'co-interior': [180 + slope, 360] }[pair] as [number, number];
  const text = (at: At, a: number, b: number, said: string): ReactNode => {
    const [x, y] = out(at, (a + b) / 2, 45);
    return label(x, y + 6, said, { fontSize: 17 });
  };
  return (
    <svg viewBox="0 0 280 180" role="img" aria-label={`Two parallel lines with another line crossing them. One angle is ${labels[0]} and one is missing.`}>
      <path d={wedge(bottom, 26, 0, slope)} fill="#ffe07a" />
      <path d={wedge(top, 26, from, to)} fill="#ffc2d8" />
      {[high, low].map((y) => <path key={y} d={`M16 ${y}H264M40 ${y - 8}l11 8-11 8`} stroke={TEAL} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
      <polyline points={points([out(top, slope, 46), out(bottom, slope, -46)])} stroke={TEAL} strokeWidth="4" strokeLinecap="round" />
      {text(bottom, 0, slope, labels[0])}
      {text(top, from, to, labels[1])}
    </svg>
  );
}

export function Slanted({ shape, base, high, top }: Drawn<'slanted'>): ReactNode {
  const flat = shape === 'trapezium';
  const edge: At[] = flat ? [[40, 124], [220, 124], [176, 34], [84, 34]] : [[24, 124], [184, 124], [236, 34], [76, 34]];
  const foot = flat ? 84 : 76;
  return (
    <svg viewBox="0 0 260 156" role="img" aria-label={`A ${shape}. The base is ${base}, the height is ${high}${top ? ` and the top is ${top}` : ''}`}>
      <polygon points={points(edge)} fill="#c8efb4" {...Solid} />
      <path d={`M${foot} 34V124`} {...Hidden} />
      <path d={`M${foot} 110h14v14`} fill="none" stroke={INK} strokeWidth="2.4" />
      {label(foot + 10, 84, high, { textAnchor: 'start' })}
      {label(flat ? 130 : 104, 147, base)}
      {top && label(130, 24, top)}
    </svg>
  );
}

export function Similar({ small, big }: Drawn<'similar'>): ReactNode {
  const box = (x: number, wide: number, high: number, fill: string, [long, tall]: [string, string]): ReactNode => (
    <>
      <rect x={x} y={116 - high} width={wide} height={high} fill={fill} {...Solid} />
      {long && label(x + wide / 2, 138, long)}
      {tall && label(x + wide + 7, 121 - high / 2, tall, { textAnchor: 'start' })}
    </>
  );
  return (
    <svg viewBox="0 0 330 148" role="img" aria-label={`A small rectangle, ${small.filter(Boolean).join(' by ')}, and a bigger one, ${big.map((b) => (b === '?' ? 'missing' : b)).filter(Boolean).join(' by ')}`}>
      {box(12, 76, 46, '#bfe0ff', small)}
      {box(146, 132, 80, '#ffc2d8', big)}
    </svg>
  );
}

export function Circle({ across, label: text }: Drawn<'circle'>): ReactNode {
  return (
    <svg viewBox="0 0 200 180" role="img" aria-label={`A circle with a ${across ? 'diameter' : 'radius'} of ${text}`}>
      <circle cx="100" cy="90" r="80" fill="#d9f6f3" {...Solid} />
      <path d={across ? 'M20 90h160' : 'M100 90h80'} stroke="#e8455f" strokeWidth="4.5" />
      <circle cx="100" cy="90" r="5" fill={INK} />
      {label(across ? 100 : 141, 78, text, { fontSize: 17 })}
    </svg>
  );
}

export function Box({ long, wide, high, labels }: Drawn<'box'>): ReactNode {
  const [across, up] = [long + wide * 0.5, high + wide * 0.42];
  const cell = Math.min(200 / across, 132 / up);
  const [l, h] = [long * cell, high * cell];
  const back: At = [wide * 0.5 * cell, -wide * 0.42 * cell];
  const [x, y] = [(300 - across * cell) / 2, 10 - back[1]];
  const at = (i: number, j: number, k: number): At => [x + i * cell + (back[0] * k) / wide, y + h - j * cell + (back[1] * k) / wide];
  const line = (key: string, a: At, b: At): ReactNode => <polyline key={key} points={points([a, b])} stroke={INK} strokeWidth="2" />;
  const inner = (n: number): number[] => Array.from({ length: n - 1 }, (_, i) => i + 1);
  return (
    <svg viewBox={`0 0 300 ${(y + h + (labels ? 30 : 10)).toFixed(0)}`} role="img" aria-label={labels ? `A box: ${labels.map((t) => (t === '?' ? 'missing' : t)).join(' by ')}` : `A box of cubes, ${long} long, ${wide} wide and ${high} high`}>
      <polygon points={points([at(0, 0, 0), at(long, 0, 0), at(long, high, 0), at(0, high, 0)])} fill="#9fe3dd" {...Solid} />
      <polygon points={points([at(0, high, 0), at(long, high, 0), at(long, high, wide), at(0, high, wide)])} fill="#cdf4f0" {...Solid} />
      <polygon points={points([at(long, 0, 0), at(long, 0, wide), at(long, high, wide), at(long, high, 0)])} fill="#5cc4bc" {...Solid} />
      {!labels && inner(long).map((i) => [line(`a${i}`, at(i, 0, 0), at(i, high, 0)), line(`b${i}`, at(i, high, 0), at(i, high, wide))])}
      {!labels && inner(high).map((j) => [line(`c${j}`, at(0, j, 0), at(long, j, 0)), line(`d${j}`, at(long, j, 0), at(long, j, wide))])}
      {!labels && inner(wide).map((k) => [line(`e${k}`, at(0, high, k), at(long, high, k)), line(`f${k}`, at(long, 0, k), at(long, high, k))])}
      {labels && label(x + l / 2, y + h + 20, labels[0])}
      {labels && label(at(long, 0, wide / 2)[0] + 8, at(long, 0, wide / 2)[1] + 14, labels[1], { textAnchor: 'start' })}
      {labels && label(x - 8, y + h / 2 + 5, labels[2], { textAnchor: 'end' })}
    </svg>
  );
}

export function SolidShape({ shape, base, high }: Drawn<'solid'>): ReactNode {
  const say = `A ${shape}. ${shape === 'prism' ? `The front is ${base} wide and ${high} high` : `The base area is ${base} and the height is ${high}`}`;
  if (shape === 'prism') {
    return (
      <svg viewBox="0 0 280 160" role="img" aria-label={say}>
        <path d="M84 18l122-8 58 86-122 34z" fill="#5cc4bc" {...Solid} />
        <path d="M84 18L26 130h116z" fill="#9fe3dd" {...Solid} />
        <path d="M84 18v112" {...Hidden} />
        {label(84, 151, base)}
        {label(78, 104, high, { textAnchor: 'end' })}
      </svg>
    );
  }
  const round = shape === 'cylinder';
  return (
    <svg viewBox="0 0 280 170" role="img" aria-label={say}>
      {round ? (
        <><path d="M80 32v86c0 26 108 26 108 0V32" fill="#9fe3dd" {...Solid} /><ellipse cx="134" cy="32" rx="54" ry="18" fill="#cdf4f0" {...Solid} /></>
      ) : (
        <><path d="M134 12L60 108l74 26z" fill="#9fe3dd" {...Solid} /><path d="M134 12v122l74-26z" fill="#5cc4bc" {...Solid} /></>
      )}
      <path d={round ? 'M212 32V118M204 32h16M204 118h16' : 'M232 12V118M224 12h16M224 118h16'} stroke={INK} strokeWidth="2.4" fill="none" />
      {label(round ? 224 : 242, round ? 80 : 70, high, { textAnchor: 'start', fontSize: 14 })}
      {label(134, 162, `base ${base}`)}
    </svg>
  );
}
