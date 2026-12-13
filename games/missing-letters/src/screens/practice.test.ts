import { gameStorage, memoryStorage } from '@shared/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { App } from '../app';
import { loadProgress } from '../progress';
import { missingLettersPractice, wayNow } from './practice';

function app(save: object = {}): App {
  const storage = gameStorage('missing-letters', memoryStorage({ 'missing-letters:v1': JSON.stringify(save) }));
  return {
    root: undefined as never,
    progress: loadProgress(storage),
    start: vi.fn(),
    play: vi.fn(),
    corner: { gear: vi.fn(), open: vi.fn() },
  };
}

/** A screen as wide as a tablet, or not. */
const screen = (wide: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: wide }));
afterEach(() => vi.unstubAllGlobals());

describe("Missing Letters' Practice", () => {
  it('has two Topics, ABC and abc: 26 letters, the song’s three phrases and All, and six Rungs', () => {
    screen(false);
    const { topics } = missingLettersPractice(app());
    expect(topics.map((t) => t.name)).toEqual(['Capitals', 'Lowercase']);
    const [upper, lower] = topics;
    expect(upper!.items).toHaveLength(26);
    expect(upper!.items.slice(0, 3)).toEqual(['A', 'B', 'C']);
    expect(lower!.items.slice(0, 3)).toEqual(['a', 'b', 'c']);
    expect(upper!.ranges.map((r) => r.label)).toEqual(['A–G', 'H–P', 'Q–Z', 'All']);
    expect(lower!.ranges.map((r) => r.label)).toEqual(['a–g', 'h–p', 'q–z', 'All']);
    expect(upper!.ranges[1]!.items.join('')).toBe('HIJKLMNOP');
    expect(upper!.rungs!.chips).toHaveLength(6);
    expect(upper!.rungs!.labels).toHaveLength(6);
  });

  it('offers Keys only where a keyboard fits', () => {
    screen(false);
    expect(missingLettersPractice(app()).topics[0]!.ways.map((w) => w.id)).toEqual(['tiles']);
    screen(true);
    expect(missingLettersPractice(app()).topics[0]!.ways.map((w) => w.id)).toEqual(['tiles', 'keys']);
  });

  it('shows the saved picks and saves new ones, each Topic its own', () => {
    screen(true);
    const a = app();
    const practice = missingLettersPractice(a);
    expect(practice.topic()).toBe(0);
    expect(practice.scope(0).join('')).toBe('ABCDEFG');
    expect(practice.scope(1).join('')).toBe('abcdefg');
    practice.chooseTopic(1);
    practice.setScope(1, ['l', 'm']);
    practice.topics[1]!.rungs!.choose(2);
    expect(a.progress.game.case).toBe('lower');
    expect(a.progress.game.lower).toEqual({ letters: ['l', 'm'], rung: 2, way: 'tiles' });
    expect(a.progress.game.upper.rung).toBe(0);
    practice.setScope(0, ['Q', 'Z']);
    expect(a.progress.game.upper.letters).toEqual(['q', 'z']);
  });

  it('lifts the Rung to four missing letters for Keys, and goes back to Tiles on an easier Rung', () => {
    screen(true);
    const a = app();
    const practice = missingLettersPractice(a);
    practice.chooseWay(0, 'keys');
    expect(a.progress.game.upper).toMatchObject({ way: 'keys', rung: 3 });
    expect(practice.way(0)).toBe('keys');
    practice.topics[0]!.rungs!.choose(5);
    expect(a.progress.game.upper).toMatchObject({ way: 'keys', rung: 5 });
    practice.topics[0]!.rungs!.choose(1);
    expect(a.progress.game.upper).toMatchObject({ way: 'tiles', rung: 1 });
  });

  it('plays a saved Keys as Tiles on a narrow screen', () => {
    const a = app({ format: 1, game: { upper: { letters: ['a'], rung: 4, way: 'keys' } } });
    screen(false);
    expect(wayNow(a, 'upper')).toBe('tiles');
    screen(true);
    expect(wayNow(a, 'upper')).toBe('keys');
  });

  it('plays with the saved picks', () => {
    screen(false);
    const a = app();
    missingLettersPractice(a).play(0);
    expect(a.play).toHaveBeenCalled();
  });
});
