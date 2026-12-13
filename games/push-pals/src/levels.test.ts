import { describe, expect, it } from 'vitest';
import { parseLevel } from './game/level';
import { isSolved, step } from './game/rules';
import { analyse, needsTrick } from './game/solver';
import { CHAPTERS, MAX_BOARD } from './levels';

describe('chapters', () => {
  it.each(CHAPTERS.map((chapter, i) => [i + 1, chapter] as const))('chapter %i levels are valid and solvable', (_, chapter) => {
    const problems: string[] = [];
    chapter.levels.forEach((text, i) => {
      const tag = `level ${i + 1}`;
      const level = parseLevel(text);
      const analysis = analyse(level);

      if (level.width > MAX_BOARD || level.height > MAX_BOARD) problems.push(`${tag}: exceeds ${MAX_BOARD}x${MAX_BOARD}`);
      if (level.start.boxes.length !== chapter.boxes) problems.push(`${tag}: expected ${chapter.boxes} boxes, got ${level.start.boxes.length}`);
      if (isSolved(level, level.start)) problems.push(`${tag}: starts already solved`);
      if (!analysis.solvable) {
        problems.push(`${tag}: unsolvable`);
        return;
      }
      if (analysis.minPushes < chapter.minPushes || analysis.minPushes > chapter.maxPushes) {
        problems.push(`${tag}: minPushes ${analysis.minPushes} outside ${chapter.minPushes}..${chapter.maxPushes}`);
      }
      if (analysis.forgiving !== (chapter.forgiving === true)) problems.push(`${tag}: forgiving mismatch`);
      if (chapter.trick && !needsTrick(level)) problems.push(`${tag}: does not need a trick`);

      let position = level.start;
      const pushes = new Set<string>();
      for (const dir of analysis.solution) {
        const result = step(level, position, dir);
        if (result.kind === 'blocked') {
          problems.push(`${tag}: solution blocked at ${dir}`);
          return;
        }
        if (result.kind === 'push') pushes.add(dir);
        position = result.position;
      }
      if (!isSolved(level, position)) problems.push(`${tag}: solution does not solve level`);
      if (chapter.straight && pushes.size !== 1) problems.push(`${tag}: straight chapter used ${pushes.size} push directions`);
    });
    expect(problems).toEqual([]);
  });
});

it('has no duplicate levels', () => {
  const all = CHAPTERS.flatMap((c) => c.levels.map((l) => l.trim()));
  expect(new Set(all).size).toBe(all.length);
});
