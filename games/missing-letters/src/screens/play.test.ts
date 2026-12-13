// @vitest-environment happy-dom
// Rounds as a keyboard or a switch plays them: Tiles pressed with click(). There's no audio here, so every
// name is silent.
import { FLY_MS } from '@shared/fill';
import { NEXT_MS } from '@shared/sort';
import { gameStorage, memoryStorage } from '@shared/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../app';
import { loadProgress, type Picks } from '../progress';
import { playScreen } from './play';

function app(upper: Partial<Picks> = {}, wide = false): App {
  vi.stubGlobal('matchMedia', () => ({ matches: wide }));
  const progress = loadProgress(gameStorage('missing-letters', memoryStorage()));
  Object.assign(progress.game.upper, upper);
  return {
    root: document.createElement('div'),
    progress,
    start: vi.fn(),
    play: vi.fn(),
    corner: { gear: vi.fn(() => document.createElement('button')), open: vi.fn() },
  };
}

const press = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
const slots = (a: App) => [...a.root.querySelectorAll('.site-fill-slot')];
const text = (a: App) => slots(a).map((s) => s.textContent);
const tiles = (a: App) => [...a.root.querySelectorAll<HTMLButtonElement>('.site-fill-tile:not(.site-fill-used):not(.site-fill-off)')];
const tile = (a: App, letter: string) => tiles(a).find((t) => t.textContent === letter)!;
/** The capital that goes in the Gap that glows. */
const wanted = (a: App) => 'ABCDEFG'[slots(a).indexOf(a.root.querySelector('.site-fill-next')!)]!;

let leave: () => void;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  leave();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a Round', () => {
  it('shows A to G in capitals with one letter missing, and three Tiles to pick from', async () => {
    const a = app();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(400);
    expect(text(a).filter(Boolean)).toHaveLength(6);
    expect(text(a).join('')).toMatch(/^[A-G]{6}$/);
    expect(tiles(a)).toHaveLength(3);
    expect(a.root.querySelectorAll('.site-fill-next')).toHaveLength(1);
  });

  it('shows lowercase letters in abc', async () => {
    const a = app();
    a.progress.game.case = 'lower';
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(400);
    expect(text(a).join('')).toMatch(/^[a-g]{6}$/);
  });

  it('takes the missing letter, ends the Round with a card that doesn’t show the answer, and climbs after two clean Rounds', async () => {
    const a = app();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(400);
    const first = wanted(a);
    press(tile(a, first));
    expect(text(a).join('')).toBe('ABCDEFG');
    await vi.advanceTimersByTimeAsync(FLY_MS + 200 + 7 * 70 + 600);
    expect(a.root.querySelector('.site-sort-cheer')).not.toBeNull();
    expect(a.root.querySelector('.site-sort-look-for')!.textContent).toMatch(/Ask: what comes after [A-F]\?/);
    expect(a.root.querySelector('.site-sort-card-art')!.textContent).not.toContain(first);
    expect(a.progress.game.upper.rung).toBe(0);
    // Next waits a moment behind the card.
    const next = a.root.querySelector<HTMLButtonElement>('.site-next')!;
    expect(next.disabled).toBe(true);
    await vi.advanceTimersByTimeAsync(NEXT_MS);
    next.click();
    await vi.advanceTimersByTimeAsync(400);
    press(tile(a, wanted(a)));
    await vi.advanceTimersByTimeAsync(FLY_MS + 200 + 7 * 70 + 600);
    expect(a.progress.game.upper.rung).toBe(1);
    await vi.advanceTimersByTimeAsync(NEXT_MS);
    a.root.querySelector<HTMLButtonElement>('.site-next')!.click();
    await vi.advanceTimersByTimeAsync(400);
    expect(text(a).filter(Boolean)).toHaveLength(5);
    expect(a.root.querySelectorAll('.rung-dots .on')).toHaveLength(2);
  });

  it('says a letter in the row when it’s tapped, and takes no turn for it', async () => {
    const a = app();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(400);
    const given = slots(a).find((slot) => slot.textContent)!;
    given.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(given.classList.contains('site-fill-hop')).toBe(true);
    expect(text(a).filter(Boolean)).toHaveLength(6);
    expect(tiles(a)).toHaveLength(3);
  });

  it('stays on its Rung after a Miss', async () => {
    const a = app();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(400);
    const right = wanted(a);
    press(tiles(a).find((t) => t.textContent !== right)!);
    expect(text(a).filter(Boolean)).toHaveLength(6);
    press(tile(a, right));
    await vi.advanceTimersByTimeAsync(FLY_MS + 200 + 7 * 70 + 600);
    expect(a.progress.game.upper.rung).toBe(0);
  });

  it('with Keys on a wide screen, lays the Tiles out as a keyboard with only the missing letters lit', async () => {
    const a = app({ rung: 3, way: 'keys' }, true);
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(400);
    expect(a.root.querySelectorAll('.site-fill-key-row')).toHaveLength(3);
    expect(a.root.querySelectorAll('.site-fill-tile')).toHaveLength(26);
    expect(tiles(a)).toHaveLength(4);
    expect(a.root.querySelector('.site-fill-key-row')!.textContent).toBe('QWERTYUIOP');
  });

  it('goes back to Practice from Back', async () => {
    const a = app();
    leave = playScreen(a);
    a.root.querySelector<HTMLButtonElement>('[aria-label="Back"]')!.click();
    expect(a.start).toHaveBeenCalled();
  });
});
