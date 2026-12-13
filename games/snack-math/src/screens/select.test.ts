import { gameStorage, memoryStorage } from '@shared/storage';
import { describe, expect, it, vi } from 'vitest';
import type { App } from '../app';
import { STAGES } from '../problems';
import { loadProgress } from '../progress';
import { snackMathSelect, STAGE_COLOURS, stageBadge } from './select';

/** An App on a save as the Game wrote it, under its real key. */
function app(save: object): App {
  return {
    root: undefined as never,
    progress: loadProgress(gameStorage('snack-math', memoryStorage({ 'snack-math:v1': JSON.stringify(save) }))),
    stages: vi.fn(),
    play: vi.fn(),
    stickers: vi.fn(),
    corner: { gear: vi.fn(), open: vi.fn() },
  };
}

describe("Snack Math's level select", () => {
  it('shows the six Stages of four Rounds in distinct colours, calls them Rounds, and plays tapped Rounds', () => {
    const a = app({});
    const game = snackMathSelect(a);
    const groups = game.groups();
    expect(groups.map((g) => g.name)).toEqual(STAGES.map((s) => s.label));
    expect(groups.map((g) => g.levels.length)).toEqual([4, 4, 4, 4, 4, 4]);
    expect(new Set(groups.map((g) => g.colour)).size).toBe(STAGE_COLOURS.length);
    expect(game.levelWord).toBe('Round');
    game.play(2, 1);
    expect(a.play).toHaveBeenCalledWith(2, 1);
  });

  it('shows Stages 1 to 3 done from an old Stage 4 save, with no Sparkles (ADR 0001)', () => {
    const groups = snackMathSelect(app({ stage: 3, stickers: ['🦄'] })).groups();
    expect(groups.map((g) => g.levels.filter((l) => l.done).length)).toEqual([4, 4, 4, 0, 0, 0]);
    expect(groups.flatMap((g) => g.levels).some((l) => 'sparkle' in l)).toBe(false);
  });

  it("follows the Grown-up Corner's Every level open", () => {
    const a = app({});
    const game = snackMathSelect(a);
    expect(game.everyLevelOpen()).toBe(false);
    a.progress.set('everyLevelOpen', true);
    expect(game.everyLevelOpen()).toBe(true);
  });

  it('draws each Stage’s sign over 5 or 10 dots', () => {
    const badges = STAGES.map((stage) => stageBadge(stage, '#000'));
    expect(badges.map((b) => b.match(/<circle/g)!.length)).toEqual([5, 5, 5, 10, 10, 10]);
    expect(badges.map((b) => b.match(/<path d="([^"]*)"/)![1]!.split('M').length - 1)).toEqual([2, 1, 3, 2, 1, 3]);
  });
});
