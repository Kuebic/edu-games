import { describe, expect, it } from 'vitest';
import { levelProblems } from './game/check';
import { LEVELS_PER_WORLD, WORLDS } from './levels';

describe('levels', () => {
  it(`has ${WORLDS.length} Worlds of ${LEVELS_PER_WORLD} Levels, numbered in order`, () => {
    WORLDS.forEach((world, w) => {
      expect(world.levels).toHaveLength(LEVELS_PER_WORLD);
      world.levels.forEach((level, i) => expect([level.world, level.index]).toEqual([w + 1, i + 1]));
    });
  });

  it.each(WORLDS.map((world) => [world.levels[0]!.world, world.name, world] as const))(
    'world %i (%s) levels pass the validator',
    (_, __, world) => {
      const problems = world.levels.flatMap((level) => levelProblems(level).map((p) => `${level.id}: ${p}`));
      expect(problems).toEqual([]);
    },
  );

  it('never repeats a Level', () => {
    const boards = WORLDS.flatMap((world) => world.levels.map((level) => JSON.stringify([level.grid, level.items, level.start])));
    expect(new Set(boards).size).toBe(boards.length);
  });
});
