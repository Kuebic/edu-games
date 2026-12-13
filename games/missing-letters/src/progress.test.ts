import { gameStorage, memoryStorage } from '@shared/storage';
import { describe, expect, it } from 'vitest';
import { loadProgress } from './progress';

const open = (saved?: object) =>
  loadProgress(gameStorage('missing-letters', memoryStorage(saved ? { 'missing-letters:v1': JSON.stringify(saved) } : {})));
const fresh = { letters: [...'abcdefg'], rung: 0, way: 'tiles' };

describe("Missing Letters' Saved progress", () => {
  it('starts on ABC, A to G, one Gap, Tiles, and the same for abc', () => {
    expect(open().game).toEqual({ case: 'upper', upper: fresh, lower: fresh });
  });

  it('keeps each Topic’s Scope, Rung and Way apart', () => {
    const storage = gameStorage('missing-letters', memoryStorage());
    const p = loadProgress(storage);
    p.game.case = 'lower';
    p.game.lower = { letters: ['l', 'm'], rung: 4, way: 'keys' };
    p.game.upper.rung = 2;
    p.save();
    expect(loadProgress(storage).game).toEqual({ case: 'lower', upper: { ...fresh, rung: 2 }, lower: { letters: ['l', 'm'], rung: 4, way: 'keys' } });
  });

  it('reads a damaged slot as a new save, and keeps only real letters, in order, and a real Rung', () => {
    expect(open({ format: 1, game: 'junk' }).game).toEqual({ case: 'upper', upper: fresh, lower: fresh });
    const read = open({ format: 1, game: { case: 'middle', upper: { letters: ['z', 'A', 'ab', 'c'], rung: 9, way: 'swipe' }, lower: { letters: [], rung: 5.5 } } }).game;
    expect(read.case).toBe('upper');
    expect(read.upper).toEqual({ letters: ['c', 'z'], rung: 0, way: 'tiles' });
    expect(read.lower).toEqual({ letters: [], rung: 0, way: 'tiles' });
  });
});
