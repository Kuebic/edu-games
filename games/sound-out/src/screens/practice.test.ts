import { gameStorage, memoryStorage } from '@shared/storage';
import { describe, expect, it, vi } from 'vitest';
import type { App } from '../app';
import { loadProgress } from '../progress';
import { soundOutPractice } from './practice';

function app(): App {
  return {
    root: undefined as never,
    progress: loadProgress(gameStorage('sound-out', memoryStorage())),
    start: vi.fn(),
    play: vi.fn(),
    corner: { gear: vi.fn(), open: vi.fn() },
  };
}

describe("Sound Out's Practice", () => {
  it('has two Topics: Sounds with Find and Sort, and Words that builds, with three Rungs', () => {
    const { topics } = soundOutPractice(app());
    expect(topics.map((t) => t.name)).toEqual(['Sounds', 'Words']);
    const [sounds, words] = topics;
    expect(sounds!.items).toHaveLength(11);
    expect(sounds!.ways.map((w) => w.id)).toEqual(['find', 'sort']);
    expect(sounds!.fewest).toBe(2);
    expect(sounds!.ranges.map((r) => r.label)).toEqual(['First', 'Later', 'All']);
    expect(words!.items[0]).toBe('abc');
    expect(words!.items).toHaveLength(12);
    expect(words!.ways.map((w) => w.id)).toEqual(['build']);
    expect(words!.rungs!.chips).toEqual(['1', 'short words', 'all words']);
    expect(words!.rungs!.title).toBe('Boxes to fill');
  });

  it('saves each Topic’s own Scope, the Way and the Rung', () => {
    const a = app();
    const game = soundOutPractice(a);
    game.setScope(0, ['ee', 'oo']);
    game.chooseWay(0, 'sort');
    game.chooseTopic(1);
    game.setScope(1, ['abc', 'ee', 'nope']);
    game.topics[1]!.rungs!.choose(1);
    expect(a.progress.game).toEqual({ topic: 'words', sounds: ['ee', 'oo'], way: 'sort', words: ['abc', 'ee'], rung: 1 });
    expect(game.topic()).toBe(1);
    expect(game.way(0)).toBe('sort');
    expect(game.way(1)).toBe('build');
    expect(game.scope(1)).toEqual(['abc', 'ee']);
    expect(game.topics[1]!.rungs!.at()).toBe(1);
  });

  it('plays', () => {
    const a = app();
    soundOutPractice(a).play(0);
    expect(a.play).toHaveBeenCalled();
  });
});
