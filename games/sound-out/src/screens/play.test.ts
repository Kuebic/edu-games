// @vitest-environment happy-dom
// Rounds as a keyboard or a switch plays them: things pressed with click(). There's no audio here, so
// every sound and Word is silent.
import { gameStorage, memoryStorage } from '@shared/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../app';
import { loadProgress, type Save } from '../progress';
import { playScreen } from './play';

function app(save: Partial<Save> = {}): App {
  const progress = loadProgress(gameStorage('sound-out', memoryStorage()));
  Object.assign(progress.game, save);
  return {
    root: document.createElement('div'),
    progress,
    start: vi.fn(),
    play: vi.fn(),
    corner: { gear: vi.fn(() => document.createElement('button')), open: vi.fn() },
  };
}

const press = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
const all = (a: App, selector: string) => [...a.root.querySelectorAll<HTMLElement>(selector)];

let leave: () => void;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  leave();
  vi.useRealTimers();
});

describe('Find', () => {
  it('puts two Sounds on the table and a parrot to ask', async () => {
    const a = app({ sounds: ['sh', 'ee'], way: 'find' });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(1500);
    expect(all(a, '.card').map((c) => c.dataset.tile).sort()).toEqual(['ee', 'sh']);
    expect(all(a, '.asker')).toHaveLength(1);
  });
});

describe('Find, opening', () => {
  it('has each Sound say itself before the first Ask, and only the first time since Play', async () => {
    const a = app({ sounds: ['sh', 'ee'], way: 'find' });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(600);
    expect(all(a, '.card.say')).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(800);
    expect(all(a, '.card.say')).toHaveLength(2);
  });
});

describe('Sort', () => {
  it('puts out a box for each Sound and eight pictures', async () => {
    const a = app({ sounds: ['sh', 'ee'], way: 'sort' });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(300);
    expect(all(a, '.box').map((b) => b.dataset.tile).sort()).toEqual(['ee', 'sh']);
    expect(all(a, '.site-sort-pile .pic')).toHaveLength(8);
  });

  it('has a speaker on each box that says its sound and takes no turn', async () => {
    const a = app({ sounds: ['sh', 'ee'], way: 'sort' });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(3000);
    expect(all(a, '.box .box-hear')).toHaveLength(2);
    all(a, '.box-hear')[0]!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(1500);
    expect(all(a, '.box-got > *')).toHaveLength(0);
    expect(all(a, '.site-sort-pile .pic')).toHaveLength(7);
  });

  it('takes the picture on the Spot into its box by a press, and shows it there', async () => {
    const a = app({ sounds: ['sh', 'ee'], way: 'sort' });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(3000);
    const thing = a.root.querySelector<HTMLElement>('.site-sort-thing')!;
    expect(thing).toBeTruthy();
    const sh = ['ship', 'fish', 'shell', 'brush', 'shirt', 'shark'].includes(thing.dataset.word!);
    const box = all(a, '.box').find((b) => b.dataset.tile === (sh ? 'sh' : 'ee'))!;
    press(box);
    await vi.advanceTimersByTimeAsync(1500);
    expect(box.querySelector('.box-got')!.children).toHaveLength(1);
    expect(all(a, '.site-sort-pile .pic')).toHaveLength(6);
  });
});

describe('Build', () => {
  const tiles = (a: App) => all(a, '.site-fill-tile:not(.site-fill-used):not(.site-fill-off)');
  const wanted = (a: App) => {
    return a.root.querySelector<HTMLElement>('.prompt')!.getAttribute('aria-label')!;
  };

  it('shows a picture, the word’s boxes with the Sound’s empty, and three Sounds to pick from', async () => {
    const a = app({ topic: 'words', words: ['sh'], rung: 0 });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(1500);
    expect(['ship', 'fish', 'brush']).toContain(wanted(a));
    expect(all(a, '.site-fill-gap')).toHaveLength(1);
    expect(tiles(a).map((t) => t.textContent)).toContain('sh');
    expect(tiles(a)).toHaveLength(3);
  });

  it('takes the Sound, sounds the word out, and ends the Round', async () => {
    const a = app({ topic: 'words', words: ['sh'], rung: 0 });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(1500);
    const word = wanted(a);
    press(tiles(a).find((t) => t.textContent === 'sh')!);
    await vi.advanceTimersByTimeAsync(400);
    expect(all(a, '.site-fill-slot').map((s) => s.textContent).join('')).toBe(word);
    await vi.advanceTimersByTimeAsync(8000);
    expect(a.root.textContent).toContain(`“${word}”`);
  });

  it('says a sound that’s already in its box when it’s tapped', async () => {
    const a = app({ topic: 'words', words: ['sh'], rung: 0 });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(1500);
    const given = all(a, '.site-fill-slot').find((slot) => slot.textContent)!;
    given.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(given.classList.contains('site-fill-hop')).toBe(true);
    expect(all(a, '.site-fill-gap')).toHaveLength(1);
  });

  it('builds a whole word on the second Rung, box by box', async () => {
    const a = app({ topic: 'words', words: ['abc'], rung: 1 });
    leave = playScreen(a);
    await vi.advanceTimersByTimeAsync(1500);
    const word = wanted(a);
    expect(all(a, '.site-fill-gap')).toHaveLength(3);
    expect(tiles(a)).toHaveLength(4);
    for (const letter of word) {
      press(tiles(a).find((t) => t.textContent === letter)!);
      await vi.advanceTimersByTimeAsync(400);
    }
    expect(all(a, '.site-fill-slot').map((s) => s.textContent).join('')).toBe(word);
  });
});
