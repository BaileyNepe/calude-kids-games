export interface Rat {
  readonly n: number;
  readonly d: number;
}

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export const hcf = gcd;

export function rat(n: number, d = 1): Rat {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Error(`Bad fraction ${n}/${d}`);
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return { n: (s * n) / g + 0, d: (s * d) / g };
}

export const add = (a: Rat, b: Rat): Rat => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rat, b: Rat): Rat => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rat, b: Rat): Rat => rat(a.n * b.n, a.d * b.d);
export const div = (a: Rat, b: Rat): Rat => rat(a.n * b.d, a.d * b.n);
export const same = (a: Rat, b: Rat): boolean => a.n === b.n && a.d === b.d;
export const compare = (a: Rat, b: Rat): number => a.n * b.d - b.n * a.d;
export const num = (a: Rat): number => a.n / a.d;

export function decimal(a: Rat): string {
  let d = a.d;
  let twos = 0;
  let fives = 0;
  while (d % 2 === 0) (d /= 2), twos++;
  while (d % 5 === 0) (d /= 5), fives++;
  if (d !== 1) return num(a).toFixed(3);
  return num(a).toFixed(Math.max(twos, fives));
}

export function write(a: Rat | number): string {
  const [whole, rest] = (typeof a === 'number' ? decimal(rat(a)) : decimal(a)).split('.');
  const spaced = whole!.replace('-', '').length > 4 ? whole!.replace(/\B(?=(\d{3})+$)/g, ',') : whole!;
  return rest ? `${spaced}.${rest}` : spaced;
}

export const fraction = (a: Rat): string => (a.d === 1 ? `${a.n}` : `${a.n}/${a.d}`);

export function parse(raw: string): Rat | null {
  const text = raw
    .trim()
    .replace(/[−–]/g, '-')
    .replace(/^[a-z]\s*=\s*/i, '')
    .replace(/[$£€°%,]/g, '')
    .replace(/(?<=\d)\s*[a-z]+(?:\/[a-z]+)?[²³]?$/i, '')
    .trim();
  const mixed = /^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(text);
  if (mixed) {
    const [, sign, w, n, d] = mixed;
    if (Number(d) === 0) return null;
    return rat((sign ? -1 : 1) * (Number(w) * Number(d) + Number(n)), Number(d));
  }
  const simple = /^(-?\d+)\s*\/\s*(\d+)$/.exec(text);
  if (simple) return Number(simple[2]) === 0 ? null : rat(Number(simple[1]), Number(simple[2]));
  const plain = /^(-?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!plain || !(plain[2] || plain[3])) return null;
  const places = plain[3]?.length ?? 0;
  if ((plain[2]?.length ?? 0) + places > 14) return null;
  return rat((plain[1] ? -1 : 1) * Number(`${plain[2]}${plain[3] ?? ''}`), 10 ** places);
}
