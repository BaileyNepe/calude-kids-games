import type { Rat } from './rational';

export type Level = 1 | 2 | 3;
export type Strand = 'Number' | 'Fractions' | 'Proportion' | 'Algebra' | 'Shape' | 'Data';

export type Picture =
  | { type: 'bar'; parts: number; shaded: number; label?: string }
  | { type: 'line'; min: number; max: number; marks: { at: number; label: string }[] }
  | { type: 'angles'; shape: 'line' | 'triangle' | 'parallel'; labels: string[] }
  | { type: 'grid'; size: number; points: [number, number][]; line?: { m: number; c: number } }
  | { type: 'right-triangle'; a: string; b: string; c: string }
  | { type: 'ratio'; parts: number[]; each: string };

export interface Mistake {
  value: Rat;
  why: string;
}

export interface TextOption {
  label: string;
  why: string;
}

export type Format = 'plain' | 'fraction';

interface Shared {
  prompt: string;
  hint: string;
  steps: string[];
  picture?: Picture;
}

export type Draft = Shared &
  (
    | { kind: 'number'; answer: Rat; mistakes: Mistake[]; format?: Format; unit?: string; simplest?: boolean; signed?: boolean }
    | { kind: 'text'; answer: string; wrong: TextOption[] }
    | { kind: 'line'; min: number; max: number; target: Rat; tolerance: number }
    | { kind: 'order'; items: { label: string; value: Rat }[] }
    | { kind: 'point'; size: number; target: [number, number] }
    | { kind: 'mistake'; lines: string[]; wrongLine: number; why: string }
  );

export type Question = Draft & { skill: string; level: Level };

export interface Skill {
  id: string;
  name: string;
  strand: Strand;
  ages: readonly [number, number, number];
  make(level: Level, rng: () => number): Draft;
}

export interface Choice {
  label: string;
  correct: boolean;
  why: string;
}

export type Reply = string | number | number[] | [number, number];

export interface Verdict {
  correct: boolean;
  message: string;
}
