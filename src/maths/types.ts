import type { Rat } from './rational';
import type { Story } from './story';

export type Year = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type Level = number;
export type Strand = 'Number' | 'Algebra' | 'Measurement' | 'Geometry' | 'Statistics' | 'Probability';
export type Thing = 'shell' | 'star' | 'fish' | 'apple' | 'flower' | 'acorn' | 'snowflake' | 'planet' | 'moon' | 'banana' | 'cactus' | 'sweet' | 'gem' | 'cloud';
export type FlatShape = 'circle' | 'triangle' | 'square' | 'rectangle' | 'pentagon' | 'hexagon' | 'heptagon' | 'octagon' | 'nonagon' | 'decagon';
export type SolidShape = 'cube' | 'cuboid' | 'sphere' | 'cylinder' | 'cone' | 'pyramid' | 'prism';
export type Way = 'up' | 'right' | 'down' | 'left';
export type Move = 'translation' | 'reflection' | 'rotation' | 'enlargement';
export type Paint = 'pink' | 'blue' | 'yellow' | 'green';
export type Spot = [number, number];

export type Chart =
  | { type: 'chart'; kind: 'pictures'; rows: readonly { thing: Thing; count: number }[] }
  | { type: 'chart'; kind: 'bars'; names: readonly string[]; sets: readonly { name: string; values: readonly number[] }[]; step: number }
  | { type: 'chart'; kind: 'dots'; counts: readonly number[]; about: string }
  | { type: 'chart'; kind: 'line'; names: readonly string[]; values: readonly number[]; step: number; about: string }
  | { type: 'chart'; kind: 'scatter'; points: readonly Spot[]; across: string; up: string };

export type Picture =
  | Chart
  | { type: 'bar'; parts: number; shaded: number; label?: string }
  | { type: 'line'; min: number; max: number; marks: { at: number; label: string }[] }
  | { type: 'angle'; degrees: number }
  | { type: 'angles'; shape: 'line' | 'triangle' | 'point'; labels: string[] }
  | { type: 'parallel'; pair: 'corresponding' | 'alternate' | 'co-interior'; labels: [string, string] }
  | { type: 'grid'; size: number; points: Spot[]; line?: { m: number; c: number } }
  | { type: 'right-triangle'; a: string; b: string; c: string }
  | { type: 'slanted'; shape: 'parallelogram' | 'trapezium'; base: string; high: string; top: string }
  | { type: 'similar'; small: [string, string]; big: [string, string] }
  | { type: 'circle'; across: boolean; label: string }
  | { type: 'box'; long: number; wide: number; high: number; labels?: [string, string, string] }
  | { type: 'solid'; shape: 'prism' | 'cylinder' | 'pyramid'; base: string; high: string }
  | { type: 'ratio'; parts: number[]; each: string }
  | { type: 'things'; groups: number[]; thing: Thing; gone?: number }
  | { type: 'row'; things: Thing[] }
  | { type: 'frame'; filled: number; more?: number; size: 5 | 10 | 20 }
  | { type: 'blocks'; tens: number; ones: number }
  | { type: 'shape'; shape: FlatShape | SolidShape }
  | { type: 'clock'; hour: number; minute: number }
  | { type: 'coins'; cents: number[] }
  | { type: 'cut'; parts: number; shaded: number }
  | { type: 'tiles'; wide: number; high: number; labels?: [string, string]; squares?: boolean; missing?: Spot }
  | { type: 'ribbons'; ribbons: { color: Paint; long: number }[] }
  | { type: 'ruler'; long: number; most: number }
  | { type: 'map'; wide: number; high: number; things: { thing: Thing; at: Spot }[]; start?: Spot; names?: boolean; compass?: boolean }
  | { type: 'arrow'; way: Way }
  | { type: 'mirror'; wide: number; high: number; pink: Spot; spots: { letter: string; at: Spot }[] }
  | { type: 'moved'; how: Move }
  | { type: 'spinner'; parts: Paint[] }
  | { type: 'table'; head: string[]; rows: string[][] };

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
  spoken?: string;
}

export type Draft = Shared &
  (
    | { kind: 'number'; answer: Rat; mistakes: Mistake[]; format?: Format; unit?: string; signed?: boolean }
    | { kind: 'text'; answer: string; wrong: TextOption[] }
    | { kind: 'line'; min: number; max: number; target: Rat; tolerance: number }
    | { kind: 'order'; items: { label: string; value: Rat }[] }
    | { kind: 'point'; size: number; target: Spot; from?: Spot }
    | { kind: 'mistake'; lines: string[]; wrongLine: number; why: string }
  );

export type Question = Draft & { skill: string; level: Level };
export type NumberDraft = Extract<Draft, { kind: 'number' }>;
export type TextDraft = Extract<Draft, { kind: 'text' }>;

export type Idea = string | readonly (readonly [when: RegExp, say: string])[];

export interface SkillLevel {
  year: Year;
  idea: Idea;
  make(rng: () => number, story: Story): Draft;
}

export interface Skill {
  id: string;
  name: string;
  strand: Strand;
  levels: readonly SkillLevel[];
}

export interface Choice {
  label: string;
  correct: boolean;
  why: string;
}

export type Reply = string | number | number[] | Spot;

export interface Verdict {
  correct: boolean;
  message: string;
}
