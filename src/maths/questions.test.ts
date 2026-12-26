import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/math';
import { answerText, check, choices, makeQuestion } from './questions';
import { num, parse, rat, same } from './rational';
import { levelsOf, SKILLS, skillById } from './skills';
import { lowered } from './tools';
import type { Level, Question } from './types';

const CASES = SKILLS.flatMap((s) => levelsOf(s).map((level) => ({ id: s.id, level })));
const RUNS = 400;

function sample(id: string, level: Level, runs = RUNS): Question[] {
  const rng = makeRng(id.length * 1000 + id.charCodeAt(0) * 10 + level);
  return Array.from({ length: runs }, () => makeQuestion(id, level, rng));
}

function evaluate(text: string): number {
  const js = text
    .replace(/([\d.]+)([⁰¹²³⁴-⁹⁻]+)/g, (_, base: string, raised: string) => `(${base}**${lowered(raised).replace('−', '-')})`)
    .replace(/√(\d+)/g, 'Math.sqrt($1)')
    .replace(/(\d+)\/(\d+)/g, '($1/$2)')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');
  if (!/^[\d\s().+\-*/]|Math\.sqrt/.test(js) || /[a-z]/i.test(js.replace(/Math\.sqrt/g, ''))) throw new Error(js);
  return Function(`"use strict"; return (${js});`)() as number;
}

describe.each(CASES)('$id level $level', ({ id, level }) => {
  const questions = sample(id, level);

  it('accepts its own answer and explains itself', () => {
    for (const q of questions) {
      const reply =
        q.kind === 'line' ? num(q.target)
        : q.kind === 'order' ? q.items.map((_, i) => i).sort((a, b) => num(q.items[a]!.value) - num(q.items[b]!.value))
        : q.kind === 'point' ? q.target
        : q.kind === 'mistake' ? q.wrongLine
        : answerText(q);
      expect(check(q, reply).correct, `${q.prompt} -> ${JSON.stringify(reply)}`).toBe(true);
      expect(q.steps).toHaveLength(3);
      expect(q.hint.length).toBeGreaterThan(5);
      const words = [q.prompt, q.hint, ...q.steps].join(' ');
      expect(words).not.toMatch(/undefined|NaN|Infinity|\u2014|\+ -|- -|\b1[xyn]\b|\d\.\d{4,}|(?<!\.)\.\.(?!\.)|\?\./);
    }
  });

  it('ends its working on the answer', () => {
    for (const q of questions) {
      if (q.kind !== 'number' && q.kind !== 'text') continue;
      const bare = answerText(q).replace(/^\$/, '').replace(/ ?(°C|°|m²|cm²|mm²|m³|cm³|mm³|km\/h|km|cm|mm|mL|min|kg|m|g|L|h|c)$/, '');
      expect(q.steps[2], q.prompt).toContain(bare);
    }
  });

  it('offers one right choice and three different wrong ones', () => {
    const rng = makeRng(7);
    for (const q of questions) {
      if (q.kind !== 'number' && q.kind !== 'text') continue;
      const options = choices(q, 4, rng);
      expect(options, q.prompt).toHaveLength(4);
      expect(new Set(options.map((o) => o.label)).size, `${q.prompt}: ${options.map((o) => o.label).join(' | ')}`).toBe(4);
      expect(options.filter((o) => check(q, o.label).correct), q.prompt).toHaveLength(1);
      if (q.kind === 'text' && !/simplest form/.test(q.prompt)) {
        const right = parse(q.answer);
        for (const w of q.wrong) expect(right !== null && parse(w.label) !== null && same(parse(w.label)!, right), `${q.prompt}: ${w.label} is right too`).toBe(false);
      }
      for (const o of options) expect(o.correct || o.why.length > 5).toBe(true);
    }
  });
});

describe('answers checked a second way', () => {
  it('matches plain sums worked out by the computer', () => {
    let checked = 0;
    for (const { id, level } of CASES)
      for (const q of sample(id, level, 150)) {
        if (q.kind !== 'number' || !/^[\d\s().+\-×÷/⁰¹²³⁴-⁹⁻√]+$/.test(q.prompt)) continue;
        expect(evaluate(q.prompt), q.prompt).toBeCloseTo(num(q.answer), 9);
        checked++;
      }
    expect(checked).toBeGreaterThan(2000);
  });

  it('solves every equation by putting x back in', () => {
    for (const level of levelsOf(skillById('equations')))
      for (const q of sample('equations', level)) {
        if (q.kind !== 'number') continue;
        const [left, right] = q.prompt.split('. What')[0]!.split(' = ');
        const at = (side: string): number => evaluate(side.replace(/(\d*)x/g, (_, k: string) => `${k || 1} * (${num(q.answer)})`));
        expect(at(left!), q.prompt).toBeCloseTo(at(right!), 9);
      }
  });

  it('keeps algebra answers equal for any x and y, and wrong ones different', () => {
    const at = (text: string): number =>
      Function('x', 'y', 'n', `return ${text.replace(/(\d+)\(/g, '$1*(').replace(/\)\(/g, ')*(').replace(/(\d)([xyn])/g, '$1*$2').replace(/([xyn])\(/g, '$1*(').replace(/xy/g, 'x*y').replace(/²/g, '**2')}`)(1.7, -2.3, 3.1) as number;
    for (const { id, level } of CASES.filter((c) => c.id === 'expressions' || c.id === 'quadratics'))
      for (const q of sample(id, level)) {
        if (q.kind !== 'text' || !/^(Simplify|Expand|Factorise) /.test(q.prompt)) continue;
        const start = q.prompt.replace(/^(Simplify|Expand|Factorise) | fully$/g, '');
        expect(at(q.answer), q.prompt).toBeCloseTo(at(start), 9);
        for (const w of q.wrong) if (!q.prompt.endsWith('fully') || Math.abs(at(w.label) - at(start)) > 1e-6) expect(Math.abs(at(w.label) - at(start)), `${q.prompt}: ${w.label}`).toBeGreaterThan(1e-6);
          else expect(w.why, `${q.prompt}: ${w.label}`).toMatch(/still|more|further|bigger/i);
      }
  });

  it('finds the rule that makes the pattern', () => {
    for (const q of sample('sequences', 7)) {
      if (q.kind !== 'text') throw new Error(q.prompt);
      const list = q.prompt.match(/-?\d+/g)!.map(Number);
      const made = (rule: string): number[] => [1, 2, 3, 4].map((n) => Function('n', `return ${rule.replace(/(\d)n/, '$1*n')}`)(n) as number);
      expect(made(q.answer), q.prompt).toEqual(list);
      for (const w of q.wrong) expect(made(w.label), `${q.prompt} ${w.label}`).not.toEqual(list);
    }
  });
});

describe('triangles', () => {
  it('have one true name among the choices', () => {
    const fits: Record<string, (sides: number[], angles: number[]) => boolean> = {
      equilateral: (s) => new Set(s).size === 1,
      isosceles: (s, a) => new Set(s.length ? s : a).size < 3,
      scalene: (s, a) => new Set(s.length ? s : a).size === 3,
      'right-angled': (s, a) => a.includes(90) || (s.length === 3 && s.some((c, i) => 2 * c * c === s.reduce((t, x) => t + x * x, 0) && i >= 0)),
      'obtuse-angled': (_, a) => a.some((x) => x > 90),
    };
    for (const q of sample('shapes', 6)) {
      if (q.kind !== 'text') throw new Error(q.prompt);
      const numbers = q.prompt.match(/\d+/g)!.map(Number);
      const [sides, angles] = q.prompt.includes('sides') ? [numbers, []] : [[], numbers];
      if (angles.length) expect(angles.reduce((a, b) => a + b)).toBe(180);
      else expect(Math.max(...sides) * 2).toBeLessThan(sides.reduce((a, b) => a + b));
      expect(fits[q.answer]!(sides, angles), q.prompt).toBe(true);
      for (const w of q.wrong) expect(fits[w.label]!(sides, angles), `${q.prompt} ${w.label}`).toBe(false);
    }
  });
});

describe('guessing', () => {
  it('does not reward always picking the middle number', () => {
    const rng = makeRng(99);
    for (const { id, level } of CASES) {
      const numeric = sample(id, level, 600).filter((q) => q.kind === 'number');
      if (numeric.length < 100) continue;
      let middle = 0;
      for (const q of numeric) {
        const values = choices(q, 5, rng).map((o) => ({ ...o, value: num(parse(o.label)!) })).sort((a, b) => a.value - b.value);
        if (values[2]!.correct) middle++;
      }
      expect(middle / numeric.length, `${id} ${level}`).toBeLessThan(0.45);
    }
  });
});

describe('typed answers', () => {
  it('reads the ways children write numbers', () => {
    for (const [text, n, d] of [['3/4', 3, 4], ['0.75', 3, 4], ['.5', 1, 2], ['1 1/2', 3, 2], ['-1 1/2', -3, 2], ['x = 4', 4, 1], ['−5', -5, 1], ['$1,200', 1200, 1], ['45°', 45, 1], ['6/8', 3, 4]] as const) {
      expect(same(parse(text)!, rat(n, d)), text).toBe(true);
    }
    for (const text of ['', '-', '.', 'abc', '3/0', '1/2/3', '4 5']) expect(parse(text), text).toBeNull();
  });
});

describe('hints', () => {
  it.each(SKILLS)('never give away the answer for $id', (topic) => {
    const { id } = topic;
    const rng = makeRng(31);
    for (const level of levelsOf(topic)) {
      for (let i = 0; i < 150; i++) {
        const q = makeQuestion(id, level, rng);
        if (q.kind !== 'number') continue;
        const answer = answerText(q).replace(/[^\d./-]/g, '');
        const numbers: string[] = q.hint.replace(/,(?=\d{3})/g, '').match(/-?\d+(?:\.\d+)?(?:\/\d+)?(?![\d%])/g) ?? [];
        if (!q.prompt.includes(answer)) expect(numbers, `${q.prompt} | ${q.hint}`).not.toContain(answer);
      }
    }
  });
});
