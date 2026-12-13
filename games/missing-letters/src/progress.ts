// What Missing Letters remembers, on the site's Saved progress (ADR 0012). Practice has no Levels, so
// there's nothing done to keep; its own slot holds each Topic's picks and the Rung it has climbed to.

import { isLetter, LETTERS, type Letter } from '@shared/letters';
import { openProgress, type Progress as SiteProgress } from '@shared/progress';
import type { GameStorage } from '@shared/storage';
import { CASES, PHRASES, TOP_RUNG, WAYS, type Case, type Way } from './rows';

/** One Topic's picks. */
export interface Picks {
  /** The Scope: the letters that may go missing, a to z order. May be empty; then Play waits. */
  letters: Letter[];
  /** The Rung it's on, from 0. A Round moves it. */
  rung: number;
  way: Way;
}

/** What only Missing Letters saves. */
export interface Save {
  /** The Topic that's up. */
  case: Case;
  upper: Picks;
  lower: Picks;
}

export type Progress = SiteProgress<Save>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function picksFrom(raw: unknown): Picks {
  const r = isRecord(raw) ? raw : {};
  return {
    letters: Array.isArray(r.letters) ? LETTERS.filter((l) => (r.letters as unknown[]).some((x) => isLetter(x) && x === l)) : [...PHRASES[0]!],
    rung: Number.isInteger(r.rung) && (r.rung as number) >= 0 && (r.rung as number) <= TOP_RUNG ? (r.rung as number) : 0,
    way: WAYS.includes(r.way as Way) ? (r.way as Way) : 'tiles',
  };
}

/** Saved as "missing-letters:v1": the shell puts the Slug in front. A new save starts on ABC, A to G, one Gap, Tiles. */
export function loadProgress(storage: GameStorage): Progress {
  return openProgress(storage, {
    key: 'v1',
    sizes: [],
    game: {
      read(raw) {
        const r = isRecord(raw) ? raw : {};
        return { case: CASES.includes(r.case as Case) ? (r.case as Case) : 'upper', upper: picksFrom(r.upper), lower: picksFrom(r.lower) };
      },
    },
  });
}
