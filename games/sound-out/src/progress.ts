// What Sound Out remembers, on the site's Saved progress (ADR 0012). Practice has no Levels, so there's
// nothing done to keep; its own slot holds each Topic's picks.

import { openProgress, type Progress as SiteProgress } from '@shared/progress';
import type { GameStorage } from '@shared/storage';
import { PICKS, RUNGS, WAYS, type Pick, type Way } from './rounds';
import { SOUNDS, type Sound } from './words';

export type Topic = 'sounds' | 'words';
export const TOPICS: readonly Topic[] = ['sounds', 'words'];

/** What only Sound Out saves. */
export interface Save {
  /** The Topic that's up. */
  topic: Topic;
  /** Sounds' Scope, in SOUNDS order. May be short; then Play waits. */
  sounds: Sound[];
  way: Way;
  /** Words' Scope, in PICKS order. */
  words: Pick[];
  /** Words' Rung, from 0: one box empty, or all of them. */
  rung: number;
}

export type Progress = SiteProgress<Save>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const kept = <T extends string>(all: readonly T[], raw: unknown, or: readonly T[]): T[] =>
  Array.isArray(raw) ? all.filter((item) => (raw as unknown[]).includes(item)) : [...or];

/** Saved as "sound-out:v1": the shell puts the Slug in front. A new save starts on Sounds, Find, with sh, ch and ee. */
export function loadProgress(storage: GameStorage): Progress {
  return openProgress(storage, {
    key: 'v1',
    sizes: [],
    game: {
      read(raw) {
        const r = isRecord(raw) ? raw : {};
        return {
          topic: TOPICS.includes(r.topic as Topic) ? (r.topic as Topic) : 'sounds',
          sounds: kept(SOUNDS, r.sounds, ['sh', 'ch', 'ee']),
          way: WAYS.includes(r.way as Way) ? (r.way as Way) : 'find',
          words: kept(PICKS, r.words, ['abc', 'sh']),
          rung: Number.isInteger(r.rung) && (r.rung as number) >= 0 && (r.rung as number) < RUNGS ? (r.rung as number) : 0,
        };
      },
    },
  });
}
