import { describe, expect, it } from 'vitest';
import { CHAPTERS, LEVELS_PER_CHAPTER, levelProblems } from './chapters';
import { LEVELS } from './levels';

describe('levels', () => {
  it('has every Chapter, each with its full set of Levels', () => {
    expect(LEVELS).toHaveLength(CHAPTERS.length);
    for (const levels of LEVELS) expect(levels).toHaveLength(LEVELS_PER_CHAPTER);
  });

  it.each(CHAPTERS.map((spec, c) => [c + 1, spec.name, spec, c] as const))(
    'chapter %i (%s) levels can be cleared and keep to the chapter',
    (_, __, spec, c) => {
      const problems = LEVELS[c]!.flatMap((level, i) =>
        levelProblems(level, spec).map((p) => `level ${i + 1}: ${p}`),
      );
      expect(problems).toEqual([]);
    },
  );

  it('never repeats a Level', () => {
    const seen = LEVELS.flat().map((level) => JSON.stringify(level));
    expect(new Set(seen).size).toBe(seen.length);
  });
});
