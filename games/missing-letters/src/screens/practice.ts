// Missing Letters' first screen, Practice (the site's ADR 0014): two Topics, ABC and abc, each with its Way,
// its Rung, its Ranges (the ABC song's three phrases) and its Scope, saved in the Game's slot, and the gear.

import { showPractice, type PracticeGame, type PracticeTopic, type PracticeView } from '@shared/practice';
import { LETTERS } from '@shared/letters';
import type { App } from '../app';
import { CASES, KEYS_FROM, PHRASES, RUNGS, show, type Case, type Way } from '../rows';
import { lowerBadge, upperBadge } from './icons';

/** ABC is the Reading & Writing Shelf's violet; abc a teal, so the tab tells the two apart at a glance. */
export const TOPIC_COLOURS: Readonly<Record<Case, string>> = { upper: '#7a6cf0', lower: '#1f9e8f' };

const WAY_CHIPS: Readonly<Record<Way, { text: string; label: string }>> = {
  tiles: { text: '🔤 Tiles', label: 'Tiles: the missing letters in a jumble' },
  keys: { text: '⌨️ Keys', label: 'Keys: the missing letters where a keyboard has them' },
};

const RUNG_CHIPS = ['1', '2', '3', '4+', '½', 'all'];
const RUNG_LABELS = ['1 letter missing', '2 letters missing', '3 letters missing', '4 or more missing', 'more than half missing', 'every letter missing'];
const KEYBOARD_SIZE = '(min-width: 600px) and (min-height: 480px)';

/**
 * Whether the screen has room for a keyboard's ten keys in a row at a size a small finger can hit: a tablet
 * or bigger. On a phone the Keys chip isn't offered, and a saved Keys plays as Tiles.
 */
export function roomForKeys(): boolean {
  return typeof matchMedia === 'function' && matchMedia(KEYBOARD_SIZE).matches;
}

/** The Way a Topic plays now: Keys only where there's room and from its Rung up. */
export function wayNow(app: App, kase: Case): Way {
  const picks = app.progress.game[kase];
  return picks.way === 'keys' && picks.rung >= KEYS_FROM && roomForKeys() ? 'keys' : 'tiles';
}

function topic(app: App, kase: Case): PracticeTopic {
  const picks = app.progress.game[kase];
  const items = LETTERS.map((l) => show(l, kase));
  const range = (letters: readonly string[]) => letters.map((l) => show(l, kase));
  return {
    name: kase === 'upper' ? 'Capitals' : 'Lowercase',
    colour: TOPIC_COLOURS[kase],
    badge: () => (kase === 'upper' ? upperBadge : lowerBadge),
    items,
    ranges: [
      ...PHRASES.map((p) => ({ label: `${show(p[0]!, kase)}–${show(p.at(-1)!, kase)}`, items: range(p) })),
      { label: 'All', items },
    ],
    ways: (roomForKeys() ? (['tiles', 'keys'] as const) : (['tiles'] as const)).map((id) => ({ id, ...WAY_CHIPS[id] })),
    rungs: {
      title: 'Letters missing',
      chips: RUNG_CHIPS,
      labels: RUNG_LABELS,
      at: () => picks.rung,
      choose(rung) {
        picks.rung = Math.min(Math.max(rung, 0), RUNGS - 1);
        // Keys starts at four missing letters: an easier Rung is played with Tiles.
        if (picks.rung < KEYS_FROM) picks.way = 'tiles';
        app.progress.save();
      },
    },
  };
}

/** Missing Letters as Practice sees it. The Topics are read again on every draw, since a turned tablet changes the Ways. */
export function missingLettersPractice(app: App): PracticeGame {
  const { game } = app.progress;
  const kaseOf = (t: number): Case => CASES[t] ?? 'upper';
  return {
    title: 'Missing Letters',
    get topics() {
      return CASES.map((kase) => topic(app, kase));
    },
    topic: () => CASES.indexOf(game.case),
    chooseTopic: (t) => {
      game.case = kaseOf(t);
      app.progress.save();
    },
    scope: (t) => game[kaseOf(t)].letters.map((l) => show(l, kaseOf(t))),
    setScope: (t, items) => {
      game[kaseOf(t)].letters = items.map((i) => i.toLowerCase());
      app.progress.save();
    },
    way: (t) => wayNow(app, kaseOf(t)),
    chooseWay: (t, way) => {
      const picks = game[kaseOf(t)];
      picks.way = way as Way;
      if (way === 'keys') picks.rung = Math.max(picks.rung, KEYS_FROM);
      app.progress.save();
    },
    tools: () => [app.corner.gear()],
    play: () => app.play(),
  };
}

export function showStart(app: App): PracticeView {
  const view = showPractice(app.root, missingLettersPractice(app));
  if (typeof matchMedia !== 'function') return view;
  // Update the Keys choice on rotation, not just on the next tap.
  const size = matchMedia(KEYBOARD_SIZE);
  size.addEventListener('change', view.redraw);
  return {
    redraw: view.redraw,
    leave() {
      size.removeEventListener('change', view.redraw);
      view.leave();
    },
  };
}
