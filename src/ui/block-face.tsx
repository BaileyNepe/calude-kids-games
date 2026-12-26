import type { ReactNode } from 'react';
import type { Face } from '../games/pyramid/blocks';
import { Maths } from './maths';

const INK = '#2b2350';
const FILLS = ['#ff9cc2', '#8fd3ff', '#ffd76a', '#a7e08a', '#c6a5ff', '#ffb27a'];
const VIOLET = '#6a4fc4';
const rad = (degrees: number): number => (degrees * Math.PI) / 180;
type Point = readonly [number, number];
const path = (points: readonly Point[]): string => points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

function Label({ at: [x, y], children, tone = INK, size = 17 }: { at: Point; children: ReactNode; tone?: string; size?: number }): ReactNode {
  return <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight="700" fill={tone}>{children}</text>;
}

function arc([x, y]: Point, r: number, from: number, to: number): string {
  const point = (a: number): string => `${(x + Math.cos(rad(a)) * r).toFixed(1)} ${(y - Math.sin(rad(a)) * r).toFixed(1)}`;
  return `M${point(from)}A${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${to > from ? 0 : 1} ${point(to)}`;
}

function Rectangle({ w, h, fill }: { w: number; h: number; fill: string }): ReactNode {
  const unit = Math.min(72 / w, 50 / h);
  const [wide, tall] = [w * unit, Math.max(h * unit, 9)];
  const [x, y] = [48 - wide / 2, 36 - tall / 2];
  return (
    <>
      <rect x={x} y={y} width={wide} height={tall} fill={fill} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <Label at={[48, y + tall + 14]}>{w} m</Label>
      <Label at={[x + wide + 18, 36]}>{h} m</Label>
    </>
  );
}

function Triangle({ base, tall, fill }: { base: number; tall: number; fill: string }): ReactNode {
  const unit = Math.min(68 / base, 54 / tall);
  const [wide, high] = [base * unit, Math.max(tall * unit, 12)];
  const [x, foot] = [78 - wide / 2, 66];
  const top: Point = [x + wide * 0.36, foot - high];
  return (
    <>
      <polygon points={path([[x, foot], [x + wide, foot], top])} fill={fill} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d={`M${top[0]} ${top[1]}V${foot}`} stroke={INK} strokeWidth="2.4" strokeDasharray="4 4" />
      <path d={`M${x - 8} ${foot}V${top[1]}M${x - 11} ${foot}h6M${x - 11} ${top[1]}h6`} stroke={VIOLET} strokeWidth="2.4" fill="none" />
      <Label at={[78, foot + 13]}>{base} m</Label>
      <Label at={[x - 27, foot - high / 2]} tone={VIOLET}>{tall} m</Label>
    </>
  );
}

function Angle({ degrees, turn, fill }: { degrees: number; turn: number; fill: string }): ReactNode {
  const ends = [turn, turn + degrees].map((a): Point => [Math.cos(rad(a)) * 52, -Math.sin(rad(a)) * 52]);
  const all: Point[] = [[0, 0], ...ends];
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  const at: Point = [60 - (Math.min(...xs) + Math.max(...xs)) / 2, 45 - (Math.min(...ys) + Math.max(...ys)) / 2];
  const put = ([x, y]: Point): Point => [x + at[0], y + at[1]];
  const corner = [ends[0]!, ends[1]!].map(([x, y]): Point => [(x / 52) * 15, (y / 52) * 15]);
  return (
    <>
      {degrees === 90
        ? <polygon points={path([put([0, 0]), put(corner[0]!), put([corner[0]![0] + corner[1]![0], corner[0]![1] + corner[1]![1]]), put(corner[1]!)])} fill={fill} stroke={INK} strokeWidth="2.4" />
        : <path d={`${arc(at, 21, turn, turn + degrees)}L${at[0]} ${at[1]}Z`} fill={fill} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />}
      <polyline points={path([put(ends[0]!), at, put(ends[1]!)])} fill="none" stroke={INK} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Corners({ shape, known, fill }: { shape: 'triangle' | 'line' | 'square'; known: readonly number[]; fill: string }): ReactNode {
  const ask = '#d6336c';
  if (shape === 'line') {
    const missing = 180 - known[0]!;
    const at: Point = [60, 70];
    const middle = (from: number, to: number, r: number): Point => [at[0] + Math.cos(rad((from + to) / 2)) * r, at[1] - Math.sin(rad((from + to) / 2)) * r];
    return (
      <>
        <path d={`${arc(at, 20, 0, missing)}L60 70Z`} fill={fill} stroke={INK} strokeWidth="2" />
        <path d={`M8 70H112M60 70L${60 + Math.cos(rad(missing)) * 60} ${70 - Math.sin(rad(missing)) * 60}`} stroke={INK} strokeWidth="4" strokeLinecap="round" />
        <Label at={middle(0, missing, 35)} tone={ask} size={21}>?</Label>
        <Label at={middle(missing, 180, 39)}>{known[0]}°</Label>
      </>
    );
  }
  if (shape === 'triangle') {
    const missing = 180 - known.reduce((a, b) => a + b, 0);
    const high = Math.min(74, Math.max(46, 52 / Math.tan(rad(Math.min(130, missing)) / 2)));
    const [top, foot] = [45 - high / 2, 45 + high / 2];
    const half = Math.min(54, high * Math.tan(rad(missing) / 2));
    const wide = Math.max(48, half);
    return (
      <>
        <polygon points={path([[60 - wide, foot], [60 + wide, foot], [60, top]])} fill={fill} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
        <Label at={[60, top + Math.max(16, 22 - wide * 0.1)]} tone={ask} size={20}>?</Label>
        <Label at={[60 - wide + 29, foot - 10]} size={14}>{known[0]}°</Label>
        <Label at={[60 + wide - 28, foot - 10]} size={14}>{known[1]}°</Label>
      </>
    );
  }
  return (
    <>
      <polygon points="24,10 92,6 112,82 8,82" fill={fill} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" />
      <Label at={[42, 23]} size={15}>{known[0]}°</Label>
      <Label at={[80, 21]} size={15}>{known[1]}°</Label>
      <Label at={[31, 70]} size={15}>{known[2]}°</Label>
      <Label at={[94, 69]} tone={ask} size={20}>?</Label>
    </>
  );
}

const unbroken = (text: string): string => text.replace(/\([^)]*\)/g, (inside) => inside.replace(/ /g, '\u00a0')).replace(/\)\(/g, ')\u200b(');

export function BlockFace({ face, i }: { face: Face; i: number }): ReactNode {
  const fill = FILLS[i % FILLS.length]!;
  if (face.kind === 'text') return <b className={face.text.length > 12 ? 'long' : ''}><Maths>{unbroken(face.text)}</Maths></b>;
  const drawn = ((): ReactNode => {
    switch (face.kind) {
      case 'shape':
        return face.points ? <polygon points={path(face.points.map(([x, y]) => [60 + x * 37, 46 + y * 37]))} fill={fill} stroke={INK} strokeWidth="4" strokeLinejoin="round" /> : <circle cx="60" cy="45" r="36" fill={fill} stroke={INK} strokeWidth="4" />;
      case 'grid': {
        const cell = Math.min(108 / face.w, 78 / face.h, 22);
        const [x, y] = [60 - (face.w * cell) / 2, 45 - (face.h * cell) / 2];
        return Array.from({ length: face.w * face.h }, (_, n) => <rect key={n} x={x + (n % face.w) * cell} y={y + Math.floor(n / face.w) * cell} width={cell} height={cell} fill={fill} stroke={INK} strokeWidth="2.2" />);
      }
      case 'rectangle': return <Rectangle w={face.w} h={face.h} fill={fill} />;
      case 'triangle': return <Triangle base={face.base} tall={face.tall} fill={fill} />;
      case 'angle': return <Angle degrees={face.degrees} turn={face.turn} fill={fill} />;
      case 'corners': return <Corners shape={face.shape} known={face.known} fill={fill} />;
    }
  })();
  return <svg viewBox="0 0 120 90" aria-hidden="true">{drawn}</svg>;
}
