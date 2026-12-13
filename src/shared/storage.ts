// Where a Game keeps its Saved progress: localStorage in the browser, a Map in tests.
// Every Game shares one origin, so every key is written as "<slug>:<key>".

import { createStatus, type Status } from './status';

/** The two Web Storage calls we need. localStorage in the browser, memoryStorage() in tests. */
export type Backing = Pick<Storage, 'getItem' | 'setItem'>;

export type SaveStatus = 'ok' | 'unavailable' | 'unreadable' | 'failed';

/** One Game's corner of the device's storage. A failure is reported to grown-ups, never thrown. */
export interface GameStorage {
  readonly saveStatus: Status<SaveStatus>;
  /** The JSON value saved under this key, or undefined if there is none or it can't be read. */
  read(key: string): unknown;
  /** Saves a JSON-able value under this key, including all changes since any failed write. */
  write(key: string, value: unknown): void;
}

export function gameStorage(slug: string, backing: Backing | undefined): GameStorage {
  const full = (key: string) => `${slug}:${key}`;
  const { status: saveStatus, set } = createStatus<SaveStatus>(backing ? 'ok' : 'unavailable');
  return {
    saveStatus,
    read(key) {
      try {
        const raw = backing?.getItem(full(key));
        return raw == null ? undefined : (JSON.parse(raw) as unknown);
      } catch (error) {
        set(error instanceof SyntaxError ? 'unreadable' : 'unavailable');
        return undefined;
      }
    },
    write(key, value) {
      if (!backing) return;
      try {
        backing.setItem(full(key), JSON.stringify(value));
        set('ok');
      } catch {
        set('failed');
      }
    },
  };
}

/** localStorage, or undefined where even touching it throws (some private modes). */
export function deviceStorage(): Backing | undefined {
  try {
    return localStorage;
  } catch {
    return undefined;
  }
}

/** An in-memory Backing for tests. Seed it with raw strings to test old or broken saves. */
export function memoryStorage(seed: Record<string, string> = {}): Backing & { dump(): Record<string, string> } {
  const items = new Map(Object.entries(seed));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    dump: () => Object.fromEntries(items),
  };
}
