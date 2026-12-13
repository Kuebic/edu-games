import { gameStorage, memoryStorage } from '@shared/storage';
import { describe, expect, it } from 'vitest';
import { loadProgress } from './progress';

/** What comes back when `game` was what got saved. */
function load(game?: object): unknown {
  const storage = memoryStorage();
  if (game) {
    const progress = loadProgress(gameStorage('sound-out', storage));
    Object.assign(progress.game, game);
    progress.save();
  }
  return loadProgress(gameStorage('sound-out', storage)).game;
}

describe("Sound Out's save", () => {
  it('starts on Sounds, Find, with sh, ch and ee, and Words on abc and sh with one box empty', () => {
    expect(load()).toEqual({ topic: 'sounds', sounds: ['sh', 'ch', 'ee'], way: 'find', words: ['abc', 'sh'], rung: 0 });
  });

  it('keeps picks, in the order they’re taught, and drops what it doesn’t know', () => {
    const game = load({ topic: 'words', sounds: ['oo', 'zz', 'sh'], way: 'sort', words: ['ee', 'abc', 7], rung: 1 });
    expect(game).toEqual({ topic: 'words', sounds: ['sh', 'oo'], way: 'sort', words: ['abc', 'ee'], rung: 1 });
  });

  it('mends a broken save', () => {
    expect(load({ topic: 'songs', way: 'fly', rung: 9, sounds: 'sh', words: null })).toEqual(load());
  });

  it('is saved and read back', () => {
    const storage = memoryStorage();
    const progress = loadProgress(gameStorage('sound-out', storage));
    progress.game.sounds = ['ee', 'oo'];
    progress.game.rung = 1;
    progress.save();
    expect(loadProgress(gameStorage('sound-out', storage)).game).toMatchObject({ sounds: ['ee', 'oo'], rung: 1 });
  });
});
