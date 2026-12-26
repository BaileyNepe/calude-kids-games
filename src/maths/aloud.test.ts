import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { aloud } from './aloud';
import { makeQuestion } from './questions';
import { levelsOf, SKILLS } from './skills';
import { spokenPrompt } from './words';

describe('reading maths aloud', () => {
  it.each([
    ['3 × 4', '3 times 4'],
    ['32 ÷ 4', '32 divided by 4'],
    ['-7 + (-3)', 'minus 7 + (minus 3)'],
    ['12 - 5', '12 minus 5'],
    ['3/4 of 20', '3 over 4 of 20'],
    ['5²', '5 squared'],
    ['10⁻³', '10 to the power of minus 3'],
    ['2⁵', '2 to the power of 5'],
    ['√36', 'the square root of 36'],
    ['7 m²', '7 square metres'],
    ['1 kg', '1 kilogram'],
    ['250 mL', '250 millilitres'],
    ['60 km/h', '60 kilometres per hour'],
    ['in the ratio 1:7:3.', 'in the ratio 1 to 7 to 3.'],
    ['starts at 2:15 p.m.', 'starts at 2:15 p.m.'],
    ['x ≤ 4', 'x is less than or equal to 4'],
    ['3 + ? = 10', '3 + what equals 10'],
  ])('says %s as %s', (written, said) => {
    expect(aloud(written)).toBe(said);
  });

  it('leaves te reo Māori words for a person to say', () => {
    expect(aloud('What number is rua tekau mā iwa?')).toBe('What number is this word?');
  });

  it.each(SKILLS)('leaves no maths symbols a voice would skip in $id', (topic) => {
    const rng = makeRng(21);
    for (const level of levelsOf(topic)) for (let i = 0; i < 60; i++) {
      const said = aloud(spokenPrompt(makeQuestion(topic.id, level, rng)));
      expect(said).not.toMatch(/[×÷√π≤≥<>=⁰¹²³⁴-⁹⁻−]|\d\/\d|\d ?(?:mm|cm|km|mL|kg|m|L|g)\b/);
    }
  });
});
