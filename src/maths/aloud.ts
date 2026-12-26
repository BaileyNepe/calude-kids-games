const TE_REO = 'kore|tahi|rua|toru|whā|rima|ono|whitu|waru|iwa|tekau|mā';
const POWERS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const UNITS: Record<string, string> = { mm: 'millimetres', cm: 'centimetres', m: 'metres', km: 'kilometres', mL: 'millilitres', L: 'litres', g: 'grams', kg: 'kilograms' };
const SAY: readonly (readonly [RegExp, string | ((...found: string[]) => string)])[] = [
  [new RegExp(`(?<!\\p{L})(?:${TE_REO})(?:[ ,]+(?:${TE_REO}))*(?!\\p{L})`, 'giu'), 'this word'],
  [/km\/h/g, 'kilometres per hour'],
  [/(?<=ratio [\d:]*\d):(?=\d)/g, ' to '],
  [/\b(mm|cm|km|m)([²³])/g, (_, unit, power) => `${power === '²' ? 'square' : 'cubic'} ${UNITS[unit!]}`],
  [/(?<=[\dπ]) ?(mm|cm|km|kg|mL)\b|(?<=[\dπ]) (m|g|L)\b/g, (_, long, short) => ` ${UNITS[long ?? short!]}`],
  [/(?<![\d.,])1 (\p{L}*(?:metre|litre|gram))s\b/gu, '1 $1'],
  [/(\d+|\?)\/(\d+|\?)/g, '$1 over $2'],
  [/(?<=[\p{L}\d)°%²³]) - (?=[\p{L}\d($?√])/gu, ' minus '],
  [/−|-(?=[\dx(])/g, 'minus '],
  [/(?<![⁰¹²³⁴-⁹⁻])²(?![⁰¹²³⁴-⁹])/g, ' squared'],
  [/(?<![⁰¹²³⁴-⁹⁻])³(?![⁰¹²³⁴-⁹])/g, ' cubed'],
  [/⁻?[⁰¹²³⁴-⁹]+/g, (power) => ` to the power of ${[...power!].map((d) => (d === '⁻' ? 'minus ' : POWERS.indexOf(d))).join('')}`],
  [/×/g, ' times '],
  [/÷/g, ' divided by '],
  [/√/g, 'the square root of '],
  [/π/g, ' pi '],
  [/≤/g, ' is less than or equal to '],
  [/≥/g, ' is more than or equal to '],
  [/</g, ' is less than '],
  [/>/g, ' is more than '],
  [/=/g, ' equals '],
  [/(?<=^|[\s(])\?/g, 'what'],
];

export const aloud = (text: string): string => SAY.reduce((said, [from, to]) => (typeof to === 'string' ? said.replace(from, to) : said.replace(from, to)), text).replace(/ {2,}/g, ' ').trim();
