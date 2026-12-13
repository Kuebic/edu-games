import { describe, expect, it } from 'vitest';
import { ASKS, binOf, buildRounds, findRounds, fits, gapsOf, PICKS, SHORT, sortRounds, wordsFor } from './rounds';
import { clipOf, isSound, near, SOUND_WORDS, SOUNDS, WORDS, type Sound } from './words';

/** A repeatable rng. */
function seeded(seed = 1): () => number {
  let x = seed;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}
const word = (name: string) => WORDS.find((w) => w.word === name)!;

describe('Find', () => {
  it('asks six times for the Sounds on the table, never the same twice running', () => {
    const next = findRounds(['sh', 'ee', 'oo', 'ng'], seeded());
    for (let i = 0; i < 20; i++) {
      const { kinds, asks } = next();
      expect(kinds).toHaveLength(3);
      expect(asks).toHaveLength(ASKS);
      for (const kind of kinds) expect(asks).toContain(kind);
      asks.forEach((a, j) => j && expect(a).not.toBe(asks[j - 1]));
    }
  });

  it('keeps sh and ch apart while the Scope allows', () => {
    const next = findRounds(['sh', 'ch', 'ee'], seeded(3));
    for (let i = 0; i < 20; i++) {
      const { kinds } = next();
      expect(kinds.some((a) => kinds.some((b) => near(a, b))) && kinds.length < 3).toBe(false);
    }
    expect([...findRounds(['sh', 'ch'], seeded())().kinds].sort()).toEqual(['ch', 'sh']);
  });
});

describe('Sort', () => {
  it('keeps a picture out of a Round where it could go in two boxes', () => {
    expect(fits(word('sheep'), 'sh', ['sh', 'oo'])).toBe(true);
    expect(fits(word('sheep'), 'sh', ['sh', 'ee'])).toBe(false);
    expect(fits(word('fish'), 'sh', ['sh', 'ph'])).toBe(false);
    expect(fits(word('cheese'), 'ch', ['ch', 'ee'])).toBe(false);
    expect(binOf(word('chick'), ['ch', 'oo'])).toBe('ch');
  });

  it('has a picture for every box, whichever two or three Sounds are out', () => {
    for (const a of SOUNDS)
      for (const b of SOUNDS)
        for (const c of [undefined, ...SOUNDS]) {
          const bins = [...new Set([a, b, c].filter(Boolean))] as Sound[];
          if (bins.length < 2) continue;
          for (const bin of bins) expect(SOUND_WORDS.some((w) => fits(w, bin, bins)), `${bin} in ${bins}`).toBe(true);
        }
  });

  it('piles up to four pictures a box for two boxes, each once, never three for one box running', () => {
    const next = sortRounds(['sh', 'ee'], seeded(5));
    for (let i = 0; i < 10; i++) {
      const { bins, pile } = next();
      expect([...bins].sort()).toEqual(['ee', 'sh']);
      expect(new Set(pile).size).toBe(pile.length);
      for (const bin of bins) expect(pile.filter((w) => binOf(w, bins) === bin)).toHaveLength(4);
      pile.forEach((_w, j) => j > 1 && expect(new Set(pile.slice(j - 2, j + 1).map((x) => binOf(x, bins))).size).toBeGreaterThan(1));
    }
  });

  it('piles three a box for three boxes, or as many as there are', () => {
    const { bins, pile } = sortRounds(['wh', 'ee', 'ai'], seeded())();
    expect(pile.filter((w) => binOf(w, bins) === 'ee')).toHaveLength(3);
    expect(pile.filter((w) => binOf(w, bins) === 'wh').map((w) => w.word)).toEqual(['white']);
  });
});

describe('the Words a Scope builds', () => {
  it('are plain ones for abc, and a Sound adds its own', () => {
    expect(wordsFor(['abc']).every((w) => w.has.length === 0)).toBe(true);
    expect(wordsFor(['abc']).length).toBeGreaterThan(10);
    expect(wordsFor(['sh']).map((w) => w.word)).toEqual(['ship', 'fish', 'brush']);
    expect(wordsFor(['sh', 'ee']).map((w) => w.word)).toContain('sheep');
    expect(wordsFor([])).toEqual([]);
  });

  it('are never none for a Sound: ch brings chick, with its ck', () => {
    for (const pick of PICKS) expect(wordsFor([pick]).length, pick).toBeGreaterThan(0);
    expect(wordsFor(['ch']).map((w) => w.word)).toEqual(['chick', 'check', 'chain']);
  });
});

describe('Build', () => {
  it('leaves the Sound’s box empty on the first Rung, with two other Sounds to pick from', () => {
    const next = buildRounds(['sh'], seeded(2));
    for (let i = 0; i < 12; i++) {
      const { word: w, rows, tiles } = next(0);
      const row = rows[0]!;
      expect(row.map((s) => s.key)).toEqual(w.spell);
      expect(row.filter((s) => !s.given).map((s) => s.key)).toEqual(['sh']);
      expect(tiles).toHaveLength(3);
      expect(tiles).toContain('sh');
      expect(tiles.every(isSound)).toBe(true);
      expect(tiles.filter((t) => t !== 'sh').some((t) => ['ch', 'th', 'ph'].includes(t))).toBe(false);
    }
  });

  it('takes a Sound’s spares from the Scope first, then from the Sounds taught first', () => {
    const next = buildRounds(['sh', 'ee', 'oo', 'ng'], seeded(8));
    for (let i = 0; i < 20; i++) {
      const { rows, tiles } = next(0);
      const gap = rows[0]!.find((slot) => !slot.given)!.key;
      for (const spare of tiles.filter((t) => t !== gap)) expect(['sh', 'ee', 'oo', 'ng'], `${spare} beside ${gap}`).toContain(spare);
    }
    const alone = buildRounds(['sh'], seeded(8));
    for (let i = 0; i < 20; i++) for (const tile of alone(0).tiles) expect(['ai', 'oa', 'wh', 'ph'], tile).not.toContain(tile);
  });

  it('leaves a plain word’s first letter out, or its last, with consonants that sound nothing like it', () => {
    expect(gapsOf(word('cat'))).toEqual([0, 2]);
    expect(gapsOf(word('fish'))).toEqual([2]);
    expect(gapsOf(word('bee'))).toEqual([1]);
    const next = buildRounds(['abc'], seeded(4));
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      const { rows, tiles } = next(0);
      const gaps = rows[0]!.map((slot, at) => (slot.given ? -1 : at)).filter((at) => at >= 0);
      expect(gaps).toHaveLength(1);
      expect([0, 2]).toContain(gaps[0]);
      seen.add(gaps[0]!);
      expect(tiles).toHaveLength(3);
      expect(new Set(tiles.map(clipOf)).size).toBe(3);
      expect(tiles.some((t) => 'aeiou'.includes(t))).toBe(false);
    }
    expect(seen.size).toBe(2);
  });

  it('leaves every box of a short Word empty on the second Rung, with one spare that isn’t in the Word', () => {
    const next = buildRounds(['abc', 'sh', 'ee'], seeded(6));
    for (let i = 0; i < 30; i++) {
      const { word: w, rows, tiles } = next(1);
      expect(w.spell!.length).toBeLessThanOrEqual(SHORT);
      expect(rows[0]!.every((s) => !s.given)).toBe(true);
      expect(tiles).toHaveLength(w.spell!.length + 1);
      for (const t of w.spell!) expect(tiles).toContain(t);
      expect(new Set(tiles.map(clipOf)).size).toBe(tiles.length);
    }
  });

  it('builds long Words too on the third Rung, and on the second when the Scope has no short one', () => {
    const next = buildRounds(['abc', 'sh', 'ee'], seeded(6));
    const lengths = Array.from({ length: 40 }, () => next(2).word.spell!.length);
    expect(Math.max(...lengths)).toBeGreaterThan(SHORT);
    expect(Math.min(...lengths)).toBeLessThanOrEqual(SHORT);
    expect(buildRounds(['ph'], seeded())(1).word.spell!.length).toBeGreaterThan(SHORT);
  });

  it('goes through every Word before any comes again', () => {
    const words = wordsFor(['abc']);
    const next = buildRounds(['abc'], seeded(7));
    const seen = Array.from({ length: words.length }, () => next(0).word.word);
    expect(new Set(seen).size).toBe(words.length);
  });
});
