import type { ReactNode } from 'react';
import type { Picture, Spot } from '../../maths/types';
import { ArrowArt, INK, label, PAINT, PALE, ThingArt } from './ink';

type Drawn<T extends Picture['type']> = Extract<Picture, { type: T }>;

export function Row({ things }: Drawn<'row'>): ReactNode {
  return (
    <svg viewBox={`0 0 ${things.length * 44 + 44} 52`} role="img" aria-label={`${things.join(', ')}, and so on`}>
      {things.map((thing, i) => <ThingArt key={i} thing={thing} transform={`translate(${4 + i * 44} 6)`} />)}
      {[0, 1, 2].map((i) => <circle key={i} cx={things.length * 44 + 12 + i * 11} cy="28" r="3.4" fill={INK} />)}
    </svg>
  );
}

export function Ribbons({ ribbons }: Drawn<'ribbons'>): ReactNode {
  const cell = 272 / Math.max(...ribbons.map((r) => r.long));
  return (
    <svg viewBox={`0 0 300 ${ribbons.length * 34 + 8}`} role="img" aria-label={`${ribbons.map((r) => r.color).join(', ')} ribbons`}>
      <path d={`M12 4v${ribbons.length * 34}`} stroke={INK} strokeWidth="3" strokeLinecap="round" />
      {ribbons.map(({ color, long }, i) => {
        const end = 12 + long * cell;
        return <path key={color} d={`M12 ${9 + i * 34}H${end}l-9 11 9 11H12z`} fill={PAINT[color]} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />;
      })}
    </svg>
  );
}

export function Ruler({ long, most }: Drawn<'ruler'>): ReactNode {
  const x = (cm: number): number => 18 + cm * 23;
  return (
    <svg viewBox={`0 0 ${x(most) + 26} 104`} role="img" aria-label="A pencil above a ruler marked in centimetres">
      <path d={`M${x(0)} 12H${x(long) - 18}L${x(long)} 23L${x(long) - 18} 34H${x(0)}z`} fill="#ffd23e" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d={`M${x(long) - 18} 12L${x(long)} 23L${x(long) - 18} 34z`} fill="#ffe9c9" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <path d={`M${x(0)} 12h12v22H${x(0)}z`} fill="#ff8fb4" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="6" y="44" width={x(most) + 8} height="52" rx="6" fill="#fff" stroke={INK} strokeWidth="2.6" />
      {Array.from({ length: most * 2 + 1 }, (_, i) => <path key={i} d={`M${x(i / 2)} 44v${i % 2 ? 9 : 16}`} stroke={INK} strokeWidth={i % 2 ? 1.4 : 2.4} />)}
      {Array.from({ length: most + 1 }, (_, i) => label(x(i), 79, `${i}`))}
    </svg>
  );
}

const CELL = 36;

function Squares({ wide, high, fill }: { wide: number; high: number; fill?: (at: Spot) => string | undefined }): ReactNode {
  return Array.from({ length: wide * high }, (_, i) => {
    const at: Spot = [i % wide, Math.floor(i / wide)];
    return <rect key={i} x={at[0] * CELL} y={(high - 1 - at[1]) * CELL} width={CELL} height={CELL} fill={fill?.(at) ?? '#fff'} stroke="#a9c3de" strokeWidth="1.6" />;
  });
}

export function Map({ wide, high, things, start, names, compass }: Drawn<'map'>): ReactNode {
  const [left, right, foot] = [names ? 26 : 4, compass ? 58 : 4, names ? 26 : 4];
  const put = ([x, y]: Spot): string => `translate(${x * CELL + 3} ${(high - 1 - y) * CELL + 3}) scale(0.75)`;
  const said = things.map(({ thing, at: [x, y] }) => `${thing} ${names ? `in ${'ABCDEF'[x]}${y + 1}` : `${x + 1} across and ${y + 1} up`}`).join(', ');
  return (
    <svg viewBox={`${-left} -4 ${wide * CELL + left + right} ${high * CELL + 4 + foot}`} role="img" aria-label={`A map. ${said}${start ? `. The dot is ${start[0] + 1} across and ${start[1] + 1} up` : ''}`}>
      <Squares wide={wide} high={high} />
      <rect width={wide * CELL} height={high * CELL} fill="none" stroke={INK} strokeWidth="2.6" />
      {things.map(({ thing, at }) => <ThingArt key={thing} thing={thing} transform={put(at)} />)}
      {start && <circle cx={(start[0] + 0.5) * CELL} cy={(high - 0.5 - start[1]) * CELL} r="9" fill="#ff6f7d" stroke={INK} strokeWidth="3" />}
      {names && Array.from({ length: wide }, (_, x) => label((x + 0.5) * CELL, high * CELL + 19, 'ABCDEF'[x]!))}
      {names && Array.from({ length: high }, (_, y) => label(-13, (high - 0.5 - y) * CELL + 5, `${y + 1}`))}
      {compass && (
        <g transform={`translate(${wide * CELL + 30} 40)`}>
          <path d="M0-20L7 0 0 20-7 0z" fill="#fff" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M0-20L7 0h-14z" fill="#e8455f" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {label(0, -25, 'N', { fontSize: 14 })}
        </g>
      )}
    </svg>
  );
}

export const Arrow = ({ way }: Drawn<'arrow'>): ReactNode => (
  <svg viewBox="-24 0 88 40" role="img" aria-label={`An arrow pointing ${way}`}><ArrowArt way={way} /></svg>
);

export function Mirror({ wide, high, pink, spots }: Drawn<'mirror'>): ReactNode {
  return (
    <svg viewBox={`-3 -8 ${wide * CELL + 6} ${high * CELL + 16}`} role="img" aria-label={`A grid with a fold line down the middle. The pink square is ${wide / 2 - pink[0]} from the line, in row ${pink[1] + 1}. ${spots.map(({ letter, at: [x, y] }) => `${letter} is ${x - wide / 2 + 1} from the line, in row ${y + 1}`).join('. ')}`}>
      <Squares wide={wide} high={high} fill={([x, y]) => (x === pink[0] && y === pink[1] ? PAINT.pink : undefined)} />
      <rect width={wide * CELL} height={high * CELL} fill="none" stroke={INK} strokeWidth="2.6" />
      <path d={`M${(wide / 2) * CELL} -6V${high * CELL + 6}`} stroke="#6a4fc4" strokeWidth="4" strokeDasharray="8 6" />
      {spots.map(({ letter, at: [x, y] }) => label((x + 0.5) * CELL, (high - 0.5 - y) * CELL + 7, letter, { fontSize: 20 }))}
    </svg>
  );
}

const FLAGS: Record<Drawn<'moved'>['how'], string> = {
  translation: 'translate(206 60)',
  reflection: 'translate(228 60) scale(-1 1)',
  rotation: 'translate(200 84) rotate(90)',
  enlargement: 'translate(186 60) scale(1.75)',
};

const Flag = ({ at, fill }: { at: string; fill: string }): ReactNode => (
  <path d="M0-34H34L22-22 34-10H0V34" transform={at} fill={fill} stroke={INK} strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
);

export const Moved = ({ how }: Drawn<'moved'>): ReactNode => (
  <svg viewBox="0 0 280 128" role="img" aria-label="A blue flag, and the pink flag it turned into">
    <rect x="2" y="2" width="276" height="124" rx="12" fill="#fff" stroke={PALE} strokeWidth="3" />
    <Flag at="translate(40 60)" fill={PAINT.blue} />
    <path d="M100 64h34M124 54l11 10-11 10" fill="none" stroke="#6a4fc4" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    <Flag at={FLAGS[how]} fill={PAINT.pink} />
  </svg>
);
