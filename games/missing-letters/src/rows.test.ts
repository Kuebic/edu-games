import { LETTERS, lookAlike } from '@shared/letters';
import { describe, expect, it } from 'vitest';
import { ANCHORS, askAbout, gapsAt, jumble, KEY_ROWS, PHRASES, rounds, rowsFor, afterRound, cueFor, RUNGS, show, sparesAt } from './rows';

/** A seeded random, so every run deals the same Rounds. */
function seeded(seed = 7): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const at = (l: string) => LETTERS.indexOf(l);
const touching = (gaps: readonly string[]) => gaps.some((g, i) => i > 0 && at(g) - at(gaps[i - 1]!) === 1);
const AG = PHRASES[0]!;

describe('the alphabet', () => {
  it('is the ABC song’s three phrases, every letter once', () => {
    expect(PHRASES.map((p) => p.join(''))).toEqual(['abcdefg', 'hijklmnop', 'qrstuvwxyz']);
    expect(PHRASES.flat()).toEqual([...LETTERS]);
  });

  it('is drawn as capitals in ABC and as it is in abc', () => {
    expect(show('g', 'upper')).toBe('G');
    expect(show('g', 'lower')).toBe('g');
  });

  it('has a keyboard’s three rows for Keys', () => {
    expect(KEY_ROWS.map((r) => r.join(''))).toEqual(['qwertyuiop', 'asdfghjkl', 'zxcvbnm']);
    expect([...KEY_ROWS.flat()].sort()).toEqual([...LETTERS]);
  });

  it('shows every phrase the Scope touches, whole', () => {
    expect(rowsFor(['c']).map((r) => r.join(''))).toEqual(['abcdefg']);
    expect(rowsFor(['c', 'z']).map((r) => r.join(''))).toEqual(['abcdefg', 'qrstuvwxyz']);
    expect(rowsFor(LETTERS)).toHaveLength(3);
  });
});

describe('the Rungs', () => {
  it('go from one Gap to every letter, more each time', () => {
    for (const shown of [7, 9, 10, 16, 26]) {
      const gaps = Array.from({ length: RUNGS }, (_, rung) => gapsAt(rung, shown));
      expect(gaps.slice(0, 3)).toEqual([1, 2, 3]);
      expect(gaps.at(-1)).toBe(shown);
      for (let i = 1; i < gaps.length; i++) expect(gaps[i], `${shown} letters, Rung ${i}`).toBeGreaterThan(gaps[i - 1]!);
    }
    expect(gapsAt(3, 26)).toBe(10);
    expect(gapsAt(4, 26)).toBe(17);
  });

  it('never ask for more Gaps than there are letters', () => {
    expect(gapsAt(4, 3)).toBe(3);
  });

  it('give spare Tiles only where there would be nothing to choose', () => {
    expect([0, 1, 2, 3, 4, 5].map(sparesAt)).toEqual([2, 1, 0, 0, 0, 0]);
  });

  it('climb after two Rounds with no Miss, and a Miss starts the count again', () => {
    expect(afterRound(2, 0, { misses: 0, helped: 0 }, 3)).toEqual({ rung: 2, clean: 1 });
    expect(afterRound(2, 1, { misses: 0, helped: 0 }, 3)).toEqual({ rung: 3, clean: 0 });
    expect(afterRound(2, 1, { misses: 1, helped: 0 }, 3)).toEqual({ rung: 2, clean: 0 });
    expect(afterRound(5, 1, { misses: 0, helped: 0 }, 7)).toEqual({ rung: 5, clean: 0 });
  });

  it('come down when the screen had to help, or she missed more often than half the Gaps', () => {
    expect(afterRound(2, 1, { misses: 3, helped: 1 }, 3)).toEqual({ rung: 1, clean: 0 });
    expect(afterRound(3, 0, { misses: 3, helped: 0 }, 4)).toEqual({ rung: 2, clean: 0 });
    expect(afterRound(3, 0, { misses: 2, helped: 0 }, 4)).toEqual({ rung: 3, clean: 0 });
    expect(afterRound(0, 0, { misses: 2, helped: 1 }, 1)).toEqual({ rung: 0, clean: 0 });
  });
});

describe('a Round', () => {
  it('shows the Scope’s phrase with one letter missing, two letters before it, and two spare Tiles', () => {
    const next = rounds(AG, seeded());
    for (let i = 0; i < 30; i++) {
      const round = next(0, 'tiles');
      expect(round.rows).toHaveLength(1);
      expect(round.rows[0]!.map((s) => s.key)).toEqual(AG);
      expect(round.gaps).toHaveLength(1);
      expect(AG.indexOf(round.gaps[0]!)).toBeGreaterThanOrEqual(2);
      expect(round.rows[0]!.filter((s) => !s.given).map((s) => s.key)).toEqual(round.gaps);
      expect(round.tiles).toHaveLength(3);
      expect(round.tiles).toContain(round.gaps[0]);
      expect(round.seats).toBeUndefined();
    }
  });

  it('keeps spare Tiles away from a Gap’s neighbours and look-alikes', () => {
    const next = rounds(LETTERS, seeded(3));
    for (let i = 0; i < 60; i++) {
      const round = next(i % 2, 'tiles');
      for (const spare of round.tiles.filter((t) => !round.gaps.includes(t))) {
        for (const gap of round.gaps) {
          expect(lookAlike(spare, gap), `${spare} beside ${gap}`).toBe(false);
          expect(Math.abs(at(spare) - at(gap)), `${spare} beside ${gap}`).toBeGreaterThan(1);
        }
      }
    }
  });

  it('takes spare Tiles from the rows that aren’t showing, so none is a letter she can see', () => {
    const next = rounds(AG, seeded(9));
    for (let i = 0; i < 40; i++) {
      const round = next(i % 2, 'tiles');
      for (const spare of round.tiles.filter((t) => !round.gaps.includes(t))) expect(AG, spare).not.toContain(spare);
    }
  });

  it('keeps Gaps apart on the first three Rungs', () => {
    const next = rounds(LETTERS, seeded(5));
    for (let i = 0; i < 60; i++) expect(touching(next(1 + (i % 2), 'tiles').gaps)).toBe(false);
  });

  it('takes each letter of the Scope once before any again, the Anchors last', () => {
    const next = rounds(AG, seeded(11));
    // A to G at one Gap a Round, the first two never (they'd have no two letters before them): c to g.
    const first = Array.from({ length: 5 }, () => next(0, 'tiles').gaps[0]!);
    expect([...first].sort()).toEqual([...'cdefg']);
    // All 26: the 17 that aren't Anchors or a row's first two come up before any Anchor does.
    const all = rounds(LETTERS, seeded(2));
    const seen = Array.from({ length: 20 }, () => all(0, 'tiles').gaps[0]!);
    expect(seen.slice(0, 17).filter((l) => ANCHORS.includes(l))).toEqual([]);
    expect(new Set(seen.slice(0, 17)).size).toBe(17);
    expect([...seen.slice(17)].sort()).toEqual(['m', 'n', 'z']);
  });

  it('only ever takes letters of the Scope, however high the Rung', () => {
    const scope = [...'lmnop'];
    const round = rounds(scope, seeded())(5, 'tiles');
    expect(round.rows[0]!.map((s) => s.key).join('')).toBe('hijklmnop');
    expect(round.gaps).toEqual(scope);
    expect([...round.tiles].sort()).toEqual(scope);
  });

  it('leaves every row empty on the last Rung, with every letter a Tile', () => {
    const round = rounds(LETTERS, seeded())(5, 'tiles');
    expect(round.rows.flat().every((s) => !s.given)).toBe(true);
    expect([...round.tiles].sort()).toEqual([...LETTERS]);
  });

  it('with Keys, seats every letter where a keyboard has it and lights only the missing ones', () => {
    const round = rounds(LETTERS, seeded())(3, 'keys');
    expect(round.seats).toBe(KEY_ROWS);
    expect(round.tiles).toEqual(round.gaps);
    expect(round.gaps).toHaveLength(10);
  });

  it('needs a Scope', () => {
    expect(() => rounds([])).toThrow(/Scope/);
  });
});

describe('the Tiles', () => {
  it('never lie in a to z order', () => {
    const rng = seeded(9);
    for (let i = 0; i < 100; i++) {
      const out = jumble(['b', 'e', 'k'], rng);
      expect(out.join('')).not.toBe('bek');
      expect([...out].sort()).toEqual(['b', 'e', 'k']);
    }
    expect(jumble(['a', 'b'], () => 0.99)).toEqual(['b', 'a']);
    expect(jumble(['q'])).toEqual(['q']);
  });
});

describe('the grown-up’s card', () => {
  it('asks what comes after the letter before, or before B for A', () => {
    expect(askAbout('g', 'upper')).toBe('Ask: what comes after F?');
    expect(askAbout('g', 'lower')).toBe('Ask: what comes after f?');
    expect(askAbout('a', 'upper')).toBe('Ask: what comes before B?');
    expect(cueFor('g')).toEqual({ cue: 'f', after: true });
    expect(cueFor('a')).toEqual({ cue: 'b', after: false });
  });
});
