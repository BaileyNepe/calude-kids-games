import type { ReactNode } from 'react';
import type { Paint, Thing, Way } from '../../maths/types';

export const INK = '#2b2350';
export const TEAL = '#18a9a2';
export const PALE = '#c9dcf0';
export const PAINT: Record<Paint, string> = { pink: '#ff8fb4', blue: '#7dbdff', yellow: '#ffd23e', green: '#8ddb8f' };

export const minus = (text: string): string => text.replace(/^-/, '−');

export const label = (x: number, y: number, text: string, extra: Record<string, unknown> = {}): ReactNode => (
  <text key={`${x},${y},${text}`} x={x} y={y} textAnchor="middle" fontSize="15" fontWeight="700" fill={INK} {...extra}>
    {minus(text)}
  </text>
);

export const points = (list: readonly (readonly [number, number])[]): string => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

export function wedge([x, y]: readonly [number, number], r: number, from: number, to: number): string {
  const at = (degrees: number): string => `${(x + Math.cos((degrees * Math.PI) / 180) * r).toFixed(1)} ${(y - Math.sin((degrees * Math.PI) / 180) * r).toFixed(1)}`;
  return `M${x} ${y}L${at(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${at(to)}z`;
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

export const ThingArt = ({ thing, ...rest }: { thing: Thing; transform?: string; opacity?: number }): ReactNode => (
  <g stroke={INK} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" {...rest}>{THING[thing]}</g>
);

const isThing = (word: string): word is Thing => word in THING;
const isPaint = (word: string): word is Paint => word in PAINT;

const TURN: Record<Way, number> = { up: 0, right: 90, down: 180, left: 270 };
export const ArrowArt = ({ way }: { way: Way }): ReactNode => <path d="M20 3l14 16h-8v18H14V19H6z" fill="#ff8fb4" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" transform={`rotate(${TURN[way]} 20 20)`} />;

export function wordArt(word: string): ReactNode {
  if (isThing(word)) return <ThingArt thing={word} />;
  if (isPaint(word)) return <rect x="5" y="8" width="30" height="24" rx="7" fill={PAINT[word]} stroke={INK} strokeWidth="2.6" />;
  return word in TURN ? <ArrowArt way={word as Way} /> : null;
}
