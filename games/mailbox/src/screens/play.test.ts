// @vitest-environment happy-dom
// Rounds as a keyboard or a switch plays them: Mailboxes and letters pressed with click(). Dragging needs a
// real layout, so where a finger lets go is tested in @shared/sort. There's no audio here, so every Name
// is silent.
import { gameStorage, memoryStorage } from '@shared/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../app';
import { loadProgress, type Save } from '../progress';
import { playScreen } from './play';

function app(picks: Partial<Save> = {}): App {
  const progress = loadProgress(gameStorage('mailbox', memoryStorage()));
  Object.assign(progress.game, picks);
  return {
    root: document.createElement('div'),
    progress,
    start: vi.fn(),
    play: vi.fn(),
    corner: { gear: vi.fn(() => document.createElement('button')), open: vi.fn() },
  };
}

/** A keyboard's press: click() with no pointer, detail 0. */
const press = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
const cheer = (a: App) => a.root.querySelector('.site-sort-cheer');

let leave: () => void;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  leave();
  vi.useRealTimers();
});

describe('Sort', () => {
  const onSpot = (a: App) => a.root.querySelector<HTMLElement>('.site-sort-stage > .card')!.dataset.letter!;
  const box = (a: App, letter: string) => a.root.querySelector(`.mailbox[data-letter="${letter}"]`)!;
  const bag = (a: App) => a.root.querySelectorAll('.site-sort-pile .card').length;
  const other = (letter: string) => (letter === 'o' ? 's' : 'o');

  it('puts out Mailboxes with capitals, no Hint on Same-shape letters, and raises the flag when posted', async () => {
    const a = app();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(500);
    expect([...a.root.querySelectorAll('.mailbox')].map((m) => m.getAttribute('aria-label')).sort()).toEqual(['O', 'S']);
    expect(box(a, 'o').querySelector('.cap')!.textContent).toBe('O');
    expect(a.root.querySelector('.hint')).toBeNull();
    expect(bag(a)).toBe(7);

    const letter = onSpot(a);
    press(box(a, letter));
    await vi.advanceTimersByTimeAsync(700);
    expect(box(a, letter).classList.contains('has-mail')).toBe(true);
    expect(box(a, other(letter)).classList.contains('has-mail')).toBe(false);
    expect(bag(a)).toBe(6);
  });

  it('sends a letter back after a Miss, and into its own Mailbox by itself after two', async () => {
    const a = app();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(500);
    const letter = onSpot(a);
    press(box(a, other(letter)));
    await vi.advanceTimersByTimeAsync(600);
    expect(box(a, letter).classList.contains('site-sort-glow')).toBe(true);
    expect(bag(a)).toBe(7);
    press(box(a, other(letter)));
    await vi.advanceTimersByTimeAsync(1000);
    expect(box(a, letter).classList.contains('has-mail')).toBe(true);
    expect(box(a, other(letter)).classList.contains('has-mail')).toBe(false);
  });

  it('shows a Hint beside an Unlike capital until two clean Rounds, and saves how far it has faded', async () => {
    const a = app({ letters: ['a', 'm'] });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(500);
    expect(box(a, 'a').querySelector('.hint')!.textContent).toBe('a');
    for (let i = 0; i < 8; i++) {
      press(box(a, onSpot(a)));
      await vi.advanceTimersByTimeAsync(700);
    }
    await vi.advanceTimersByTimeAsync(1500);
    expect(cheer(a)?.textContent).toMatch(/in a book together!/);
    expect(a.progress.game.learnt).toEqual({ a: 1, m: 1 });
    // Next waits a moment behind the card (NEXT_MS).
    await vi.advanceTimersByTimeAsync(1000);
    press(cheer(a)!.querySelector('.site-next')!);
    await vi.advanceTimersByTimeAsync(500);
    expect(Number(box(a, 'a').querySelector('.hint')!.getAttribute('opacity'))).toBeLessThan(0.45);
  });
});

describe('Find', () => {
  const asker = (a: App) => a.root.querySelector<HTMLElement>('.mailbox.big')!;
  const wanted = (a: App) => asker(a).dataset.letter!;
  const card = (a: App, letter: string) => a.root.querySelector<HTMLElement>(`.site-sort-stage > .card[data-letter="${letter}"]`)!;
  const find = (picks: Partial<Save> = {}) => app({ way: 'find', ...picks });

  it('lays out the letters, wears the wanted capital on the Mailbox, and raises its flag when picked', async () => {
    const a = find();
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(500);
    expect([...a.root.querySelectorAll('.site-sort-stage > .card')].map((c) => (c as HTMLElement).dataset.letter).sort()).toEqual(['o', 's']);
    const right = wanted(a);
    expect(['o', 's']).toContain(right);
    expect(asker(a).querySelector('.cap')!.textContent).toBe(right.toUpperCase());
    press(card(a, right));
    await vi.advanceTimersByTimeAsync(1700);
    expect(asker(a).classList.contains('has-mail')).toBe(true);
  });

  it('ends after six Asks with a card, and a Miss keeps that letter’s Hint', async () => {
    const a = find({ letters: ['a', 'm'] });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(500);
    const first = wanted(a);
    press(card(a, first === 'a' ? 'm' : 'a'));
    await vi.advanceTimersByTimeAsync(500);
    for (let i = 0; i < 6; i++) {
      press(card(a, wanted(a)));
      await vi.advanceTimersByTimeAsync(1700);
    }
    await vi.advanceTimersByTimeAsync(1500);
    expect(cheer(a)?.textContent).toMatch(/in a book together!/);
    expect(a.progress.game.learnt).toEqual({ [first]: 0, [first === 'a' ? 'm' : 'a']: 1 });
  });
});
