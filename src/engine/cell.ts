import { useSyncExternalStore } from 'react';

export class Cell<T> {
  private readonly listeners = new Set<() => void>();
  constructor(private value: T) {}

  readonly get = (): T => this.value;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(value: T): void {
    if (Object.is(value, this.value)) return;
    this.value = value;
    for (const listener of this.listeners) listener();
  }

  patch(part: Partial<T>): void {
    this.set({ ...this.value, ...part });
  }
}

export const useCell = <T>(cell: { get(): T; subscribe(listener: () => void): () => void }): T => useSyncExternalStore(cell.subscribe, cell.get);
