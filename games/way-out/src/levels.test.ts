import { describe, expect, it } from 'vitest';
import { canonical } from './game/board';
import { measure } from './game/measure';
import { LEVELS } from './levels';
import { LEVELS_PER_PACK, PACKS, puzzleProblems, showsNeed } from './packs';
import { POOLS } from './pools';

describe('levels', () => {
  it('has every Pack, each with its full set of Levels in order', () => {
    PACKS.forEach((_, i) => {
      const pack = LEVELS.filter((l) => l.pack === i + 1);
      expect(pack.map((l) => l.index)).toEqual(Array.from({ length: LEVELS_PER_PACK }, (_, n) => n + 1));
      for (const l of pack) expect(l.id).toBe(`p${l.pack}-${String(l.index).padStart(2, '0')}`);
    });
    expect(LEVELS).toHaveLength(PACKS.length * LEVELS_PER_PACK);
  });

  it.each(PACKS.map((spec, i) => [i + 1, spec.name, spec, i] as const))(
    'pack %i (%s) levels and pool keep to the pack',
    (_, __, spec, i) => {
      const levels = LEVELS.filter((l) => l.pack === i + 1);
      const problems = levels.flatMap((level) =>
        puzzleProblems(level.board, level.par, spec).map((p) => `level ${level.index}: ${p}`),
      );
      expect(problems).toEqual([]);
      if (spec.needs) {
        expect(levels.some((l) => showsNeed(measure(l.board), spec.needs!)), `needs ${spec.needs}`).toBe(true);
      }
      const pool = POOLS[i]!;
      expect(pool.length).toBeGreaterThanOrEqual(100);
      const bad = pool.flatMap(([board, par], index) =>
        puzzleProblems(board, par, spec).map((problem) => `pool puzzle ${index + 1}: ${problem}`),
      );
      expect(bad).toEqual([]);
    },
    // The bonus Pack solves a hundred 26–60 move puzzles, even under coverage.
    60_000,
  );

  it('starts with one car in the way', () => {
    const first = measure(LEVELS[0]!.board);
    expect(first).toMatchObject({ par: 2, vehicles: 2, depth: 1 });
  });

  it('never repeats a board, in the Levels or the Pools', () => {
    const boards = [...LEVELS.map((l) => l.board), ...POOLS.flat().map(([board]) => board)].map(canonical);
    expect(new Set(boards).size).toBe(boards.length);
  });
});
