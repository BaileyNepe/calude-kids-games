import * as THREE from 'three';
import { Cell } from '../engine/cell';
import { sound } from '../engine/sound';
import type { World } from '../engine/stage';
import { topicsOn } from '../maths/learner';
import type { Level, Question } from '../maths/types';
import { askAbout, nextTopic } from '../save/ask';
import type { SaveBox } from '../save/save';
import { gameLevel, openIn, type GameLevels } from './levels';

export interface Puzzle {
  skill: string;
  level: Level;
  order: string;
  hint: string;
  steps: string[];
}

export interface Verdict {
  correct: boolean;
  message: string;
}

export interface RoundView<P extends Puzzle> {
  phase: 'work' | 'cheer' | 'done';
  round: number;
  puzzle: P | null;
  question: Question | null;
  misses: number;
  hinted: boolean;
  message: string;
  right: boolean | null;
  coins: number;
  clean: number;
}

export const CLEAN_COINS = 15;
export const OTHER_COINS = 10;

export abstract class Rounds<P extends Puzzle> implements World {
  abstract readonly scene: THREE.Scene;
  abstract readonly camera: THREE.Camera;
  readonly view = new Cell<RoundView<P>>({ phase: 'work', round: 0, puzzle: null, question: null, misses: 0, hinted: false, message: '', right: null, coins: 0, clean: 0 });
  onDone: ((coins: number, clean: number, rounds: number) => void) | null = null;
  private lastSkill: string | undefined;
  private wait: { left: number; then: () => void } | null = null;

  constructor(
    protected readonly save: SaveBox,
    readonly total: number,
    private readonly levels: GameLevels<P['skill']>,
    private readonly make: (skill: P['skill'], level: Level, rng: () => number) => P,
    private readonly pause = 1.8,
  ) {}

  protected abstract show(puzzle: P | null): void;
  protected abstract celebrate(last: boolean): void;
  abstract update(dt: number, time: number): void;
  abstract resize(w: number, h: number): void;
  abstract dispose(): void;

  protected isLast(round: number): boolean {
    return round + 1 === this.total;
  }

  protected get played(): number {
    return this.total;
  }

  protected begin(round: number): void {
    const { learner } = this.save.get();
    const open = openIn(learner, this.levels);
    const skill = nextTopic(this.save.get(), open.length ? open : topicsOn(learner), this.lastSkill);
    this.lastSkill = skill;
    const puzzle = open.length ? this.make(skill, gameLevel(learner, this.levels, skill, Math.random), Math.random) : null;
    this.view.patch({ phase: 'work', round, puzzle, question: puzzle ? null : askAbout(this.save.get(), skill), misses: 0, hinted: false, message: '', right: null });
    this.show(puzzle);
  }

  hint(): void {
    this.view.patch({ hinted: true });
  }

  protected settle({ correct, message }: Verdict): void {
    const { phase, puzzle, misses, hinted } = this.view.get();
    if (phase !== 'work' || !puzzle) return;
    if (misses === 0) this.save.answer(puzzle.skill, correct, hinted);
    if (correct) {
      if (misses === 1) this.save.mend();
      return this.cheer(misses === 0 && !hinted, message);
    }
    sound.play('wrong');
    this.view.patch({ misses: misses + 1, message, right: false });
  }

  questionDone(clean: boolean): void {
    this.cheer(clean, 'Well done!');
  }

  private cheer(clean: boolean, message: string): void {
    const { coins, clean: before, round } = this.view.get();
    const last = this.isLast(round);
    sound.play('right');
    this.view.patch({ phase: 'cheer', question: null, message, right: true, coins: coins + (clean ? CLEAN_COINS : OTHER_COINS), clean: before + (clean ? 1 : 0) });
    this.celebrate(last);
    this.after(this.pause, () => (this.isLast(round) ? this.wrapUp() : this.begin(round + 1)));
  }

  protected stopEarly(message: string): void {
    if (this.view.get().phase !== 'work') return;
    this.view.patch({ phase: 'cheer', puzzle: null, question: null, message, right: true });
    this.after(this.pause, () => this.wrapUp());
  }

  private wrapUp(): void {
    this.view.patch({ phase: 'done', message: '' });
    sound.play('win');
    this.after(2.2, () => this.onDone?.(this.view.get().coins, this.view.get().clean, this.played));
  }

  protected after(seconds: number, then: () => void): void {
    this.wait = { left: seconds, then };
  }

  protected tick(dt: number): void {
    if (!this.wait || (this.wait.left -= dt) > 0) return;
    const { then } = this.wait;
    this.wait = null;
    then();
  }
}
