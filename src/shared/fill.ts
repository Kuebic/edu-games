// Filling (site ADR 0020): rows of Slots at the top, some of them Gaps, and a Tray of Tiles under them. The
// next Gap, reading left to right, glows, and the child taps the Tile that goes in it, or drags it up. The
// screen, the fingers, the Miss rule, the nudges and the end of a Round are the same in every Game that
// fills; a Game gives its Rounds, its drawings and its sounds. Missing Letters fills the alphabet's Gaps,
// and Sound Out builds a word in sound boxes. The stage, the cheer and the card are the sorting screen's
// (sort.ts), so a Round ends the same way everywhere.

import './fill.css';
import { IDLE_MS, MAX_NUDGES, MISSES_BEFORE_HELP, replay, wait, type Card, type PlayStage } from './sort';
import { buzz } from './sound';

/** One place in a row: what belongs there, and whether it's there already or a Gap to fill. */
export interface FillSlot<K> {
  key: K;
  given: boolean;
}

export interface FillRound<K> {
  /** The Slots, row by row, read left to right and top to bottom. */
  rows: readonly (readonly FillSlot<K>[])[];
  /** The Tiles in the Tray, in the order they lie: one for each Gap, and any spares. */
  tiles: readonly K[];
  /**
   * Seats, for a Tray laid out like a keyboard: every key here gets a place, row by row, and the ones that
   * aren't among `tiles` are drawn faint and take no tap. Left out, the Tiles lie in a heap in their order.
   */
  seats?: readonly (readonly K[])[];
}

/** How a Round went, for a Game that gets harder or easier by it. */
export interface FillResult {
  /** Wrong Tiles given. */
  misses: number;
  /** Gaps the screen filled by itself, after MISSES_BEFORE_HELP on one. */
  helped: number;
}

/** What a Game gives the filling screen. The screen owns the turns; the Game owns how they look and sound. */
export interface FillGame<K> {
  next(): FillRound<K>;
  /** A Tile's face, drawn fresh each time: in the Tray, and in its Slot. */
  face(key: K): HTMLElement;
  /** Something above the rows, drawn fresh each Round: the picture of the word being built. */
  prompt?(round: FillRound<K>): HTMLElement | undefined;
  /** Before the first Gap glows, e.g. the word said slowly. Tiles take no tap until it's done. */
  opening?(round: FillRound<K>): Promise<void>;
  /**
   * A Tile tapped or let go, right or wrong: its name. Also a tap on a Slot that shows one, so a child can
   * say along the row up to the Gap, and the Tile the screen puts in by itself. The only word the screen
   * makes a Game say.
   */
  tapped(key: K): void;
  /** The Tile has gone into its Gap: its sound. `last` when the rows are full. */
  placed(key: K, last: boolean): void;
  /** A Tile that doesn't go in the glowing Gap, as it shakes. */
  missed(key: K): void;
  /** The nudge after 7 seconds still, `n` from 1, for the Gap that glows. The screen lights its Tile from the third. */
  nudged?(key: K, n: number): void;
  /** Stops any word playing, for a new tap. */
  hush(): void;
  /** The rows are full: the Game's own motion and sound, before the card. */
  finish(result: FillResult, round: FillRound<K>): Promise<void>;
  /** The grown-up's card for this Round. */
  card(round: FillRound<K>): Card;
}

/** How far a finger may move and still tap. */
const TAP_SLOP = 12;
/** A Tile let go this far above or below a Gap still counts as on it. */
const GAP_REACH = 24;
/** How long a Tile takes to fly into its Gap. */
export const FLY_MS = 260;
/** How long the right Tile is lit before it goes in by itself. */
export const HELP_MS = 700;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, label?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  if (label) e.setAttribute('aria-label', label);
  if (tag === 'button') e.setAttribute('type', 'button');
  return e;
}

/**
 * Plays filling Rounds on the stage until the screen goes. A Tile taps at once, even while the last one is
 * still flying, so a child who knows what comes next needn't wait. Returns the leave function.
 */
export function fillRounds<K>(s: PlayStage, game: FillGame<K>): () => void {
  let alive = true;
  s.stage.classList.add('site-fill-stage');
  const promptEl = el('div', 'site-fill-prompt');
  const rowsEl = el('div', 'site-fill-rows');
  const trayEl = el('div', 'site-fill-tray');
  s.stage.append(promptEl, rowsEl, trayEl);

  interface Gap {
    key: K;
    el: HTMLElement;
    misses: number;
    done: boolean;
  }
  interface Tile {
    key: K;
    el: HTMLButtonElement;
    used: boolean;
  }

  let round: FillRound<K>;
  let gaps: Gap[] = [];
  let tiles: Tile[] = [];
  /** What each full Slot shows, so a tap on it says it. */
  let shown = new Map<Element, K>();
  let result: FillResult = { misses: 0, helped: 0 };
  /** While a Round opens or ends, or the screen fills a Gap by itself, Tiles take no tap. */
  let busy = true;

  /** The Gap that glows: the first one still empty. */
  const current = (): Gap | undefined => gaps.find((g) => !g.done);
  const tileFor = (key: K): Tile | undefined => tiles.find((t) => !t.used && t.key === key);
  const unlight = () => {
    for (const t of tiles) t.el.classList.remove('site-fill-lit');
  };

  function glow(): void {
    const next = current();
    for (const g of gaps) g.el.classList.toggle('site-fill-next', g === next);
  }

  async function startRound(): Promise<void> {
    round = game.next();
    result = { misses: 0, helped: 0 };
    gaps = [];
    shown = new Map();
    busy = true;

    const prompt = game.prompt?.(round);
    promptEl.replaceChildren(...(prompt ? [prompt] : []));
    promptEl.hidden = !prompt;

    const widest = Math.max(...round.rows.map((r) => r.length));
    rowsEl.style.setProperty('--site-fill-cols', String(widest));
    rowsEl.replaceChildren(
      ...round.rows.map((row) => {
        const rowEl = el('div', 'site-fill-row');
        for (const slot of row) {
          const slotEl = el('div', 'site-fill-slot');
          if (slot.given) {
            slotEl.append(game.face(slot.key));
            shown.set(slotEl, slot.key);
          } else {
            slotEl.classList.add('site-fill-gap');
            gaps.push({ key: slot.key, el: slotEl, misses: 0, done: false });
          }
          rowEl.append(slotEl);
        }
        return rowEl;
      }),
    );

    const inTray = [...round.tiles];
    const make = (key: K, off: boolean): Tile => {
      const tile: Tile = { key, el: el('button', 'site-fill-tile'), used: off };
      tile.el.append(game.face(key));
      if (off) {
        tile.el.classList.add('site-fill-off');
        tile.el.disabled = true;
      }
      // A press from a keyboard or switch; fingers come through the pointer events below.
      tile.el.addEventListener('click', (e) => {
        if (e.detail === 0) give(tile);
      });
      return tile;
    };
    if (round.seats) {
      trayEl.className = 'site-fill-tray site-fill-keys';
      trayEl.style.setProperty('--site-fill-keys', String(Math.max(...round.seats.map((r) => r.length))));
      tiles = [];
      trayEl.replaceChildren(
        ...round.seats.map((seatRow) => {
          const rowEl = el('div', 'site-fill-key-row');
          for (const key of seatRow) {
            const i = inTray.indexOf(key);
            if (i >= 0) inTray.splice(i, 1);
            const tile = make(key, i < 0);
            tiles.push(tile);
            rowEl.append(tile.el);
          }
          return rowEl;
        }),
      );
    } else {
      trayEl.className = 'site-fill-tray';
      trayEl.dataset.size = inTray.length <= 6 ? 'big' : inTray.length <= 12 ? 'middle' : 'small';
      tiles = inTray.map((key) => make(key, false));
      trayEl.replaceChildren(...tiles.map((t) => t.el));
    }

    await wait(350);
    if (!alive) return;
    if (game.opening) await game.opening(round);
    if (!alive) return;
    busy = false;
    glow();
    armIdle();
  }

  /** The Tile into its Gap: its face flies there from where the Tile lay. */
  function place(tile: Tile, gap: Gap): void {
    const from = tile.el.getBoundingClientRect();
    tile.used = true;
    tile.el.classList.add('site-fill-used');
    tile.el.disabled = true;
    unlight();
    const face = game.face(tile.key);
    gap.el.classList.remove('site-fill-gap', 'site-fill-next');
    gap.el.classList.add('site-fill-filled');
    gap.el.append(face);
    gap.done = true;
    shown.set(gap.el, gap.key);
    const to = gap.el.getBoundingClientRect();
    if (to.width > 0 && typeof face.animate === 'function') {
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      face.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` }, { transform: 'none' }], {
        duration: FLY_MS,
        easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)',
      });
    }
    const last = !current();
    game.placed(tile.key, last);
    buzz(30);
    setTimeout(() => {
      if (alive) s.sparkleAt(gap.el);
    }, FLY_MS);
    if (last) void finish();
    else {
      glow();
      armIdle();
    }
  }

  /**
   * A Tile tapped, or dragged up and let go: into the glowing Gap if it's the one, or a Miss. A Tile dragged
   * right onto another empty Gap goes in there if that's where it belongs: she knew, and showed it.
   */
  function give(tile: Tile, onto?: Gap): void {
    const gap = onto && !onto.done && onto.key === tile.key ? onto : current();
    if (!alive || busy || tile.used || !gap) return;
    nudges = 0;
    game.hush();
    game.tapped(tile.key);
    if (tile.key === gap.key) return place(tile, gap);

    gap.misses++;
    result.misses++;
    game.missed(tile.key);
    replay(tile.el, 'site-fill-nope');
    if (gap.misses >= MISSES_BEFORE_HELP) void help(gap);
    else armIdle();
  }

  /** After MISSES_BEFORE_HELP on one Gap, its Tile lights up and goes in by itself. */
  async function help(gap: Gap): Promise<void> {
    const tile = tileFor(gap.key);
    if (!tile) return;
    busy = true;
    clearIdle();
    tile.el.classList.add('site-fill-lit');
    await wait(HELP_MS);
    if (!alive) return;
    result.helped++;
    busy = false;
    // She hears what it was, as she would have had she tapped it.
    game.hush();
    game.tapped(tile.key);
    place(tile, gap);
  }

  async function finish(): Promise<void> {
    busy = true;
    clearIdle();
    const ended = round;
    await wait(FLY_MS + 150);
    if (!alive) return;
    await game.finish(result, ended);
    if (alive) s.end(game.card(ended), () => void startRound());
  }

  // ---- Nudges when she's been still ---------------------------------------
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let nudges = 0;
  function clearIdle(): void {
    clearTimeout(idleTimer);
  }
  function armIdle(): void {
    clearIdle();
    idleTimer = setTimeout(() => {
      const gap = current();
      if (!alive || busy || !gap) return;
      if (nudges < MAX_NUDGES) {
        nudges++;
        replay(gap.el, 'site-fill-nudge');
        game.nudged?.(gap.key, nudges);
        if (nudges >= MAX_NUDGES) tileFor(gap.key)?.el.classList.add('site-fill-lit');
      }
      armIdle();
    }, IDLE_MS);
  }

  // ---- Fingers: a still press taps; a Tile dragged above the Tray and let go is given too ----------------
  let drag: { id: number; tile: Tile; x: number; y: number; moved: boolean } | null = null;
  const tileAt = (target: EventTarget | null): Tile | undefined => {
    const button = (target as Element | null)?.closest?.('.site-fill-tile');
    return tiles.find((t) => t.el === button);
  };
  const onDown = (e: PointerEvent) => {
    nudges = 0;
    if (drag || busy) return;
    const tile = tileAt(e.target);
    if (!tile || tile.used) return;
    e.preventDefault();
    drag = { id: e.pointerId, tile, x: e.clientX, y: e.clientY, moved: false };
    trayEl.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < TAP_SLOP) return;
    drag.moved = true;
    drag.tile.el.classList.add('site-fill-held');
    drag.tile.el.style.translate = `${dx}px ${dy}px`;
  };
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { tile, moved } = drag;
    drag = null;
    tile.el.classList.remove('site-fill-held');
    tile.el.style.translate = '';
    if (e.type !== 'pointerup') return;
    // Let go over the rows, or anywhere above the Tray: given. Let go back on the Tray: put down.
    if (!moved) return give(tile);
    if (e.clientY >= trayEl.getBoundingClientRect().top) return;
    const over = gaps.find((g) => {
      const r = g.el.getBoundingClientRect();
      return !g.done && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - GAP_REACH && e.clientY <= r.bottom + GAP_REACH;
    });
    give(tile, over);
  };

  // A tap on a Slot that shows something says it, with a hop: no turn, no Miss.
  const onSlot = (e: PointerEvent) => {
    const slot = (e.target as Element | null)?.closest?.('.site-fill-slot');
    const key = slot ? shown.get(slot) : undefined;
    if (!alive || busy || !slot || key === undefined) return;
    nudges = 0;
    game.hush();
    game.tapped(key);
    replay(slot, 'site-fill-hop');
    armIdle();
  };
  rowsEl.addEventListener('pointerdown', onSlot);
  trayEl.addEventListener('pointerdown', onDown);
  trayEl.addEventListener('pointermove', onMove);
  trayEl.addEventListener('pointerup', onUp);
  trayEl.addEventListener('pointercancel', onUp);

  void startRound();

  return () => {
    alive = false;
    s.leave();
    clearIdle();
    game.hush();
  };
}
