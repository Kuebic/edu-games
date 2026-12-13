// What Missing Letters asks: the alphabet in its three song phrases, the six Rungs from one Gap to an empty
// row, which letters go missing, and the Tiles to pick from. Pure, with the random source passed in, so
// it's tested as data. A Letter is its lowercase form; a Topic draws it as a capital or as it is.

import type { FillRound, FillSlot } from '@shared/fill';
import { LETTERS, lookAlike, type Letter } from '@shared/letters';
import { shuffle, type Rng } from '@shared/sort';

/** ABC shows capitals, abc lowercase letters. The two Topics, in tab order. */
export type Case = 'upper' | 'lower';
export const CASES: readonly Case[] = ['upper', 'lower'];
export const show = (letter: Letter, kase: Case): string => (kase === 'upper' ? letter.toUpperCase() : letter);

/**
 * The alphabet as the ABC song phrases it: A to G, H to P, Q to Z. Each is a row on the screen and a Range
 * on Practice, so the run "L M N O P", which the song blurs into one word, sits at the end of its own row.
 */
export const PHRASES: readonly (readonly Letter[])[] = [[...'abcdefg'], [...'hijklmnop'], [...'qrstuvwxyz']];
export const phraseOf = (letter: Letter): number => PHRASES.findIndex((p) => p.includes(letter));

/** The first and last letters and the two in the middle: a child's anchors, so they go missing last. */
export const ANCHORS: readonly Letter[] = ['a', 'm', 'n', 'z'];

/** A keyboard's rows, for the Keys Way. */
export const KEY_ROWS: readonly (readonly Letter[])[] = [[...'qwertyuiop'], [...'asdfghjkl'], [...'zxcvbnm']];

/** Tiles: the missing letters in a jumble. Keys: every letter where a keyboard has it, the missing ones lit. */
export type Way = 'tiles' | 'keys';
export const WAYS: readonly Way[] = ['tiles', 'keys'];

/** The Rungs, counting from 0: one Gap, two, three, four or more, more than half, every letter. */
export const RUNGS = 6;
export const TOP_RUNG = RUNGS - 1;
/** The first Rung Keys is played on: below it a Round is mostly a hunt for one key. */
export const KEYS_FROM = 3;

/** How many Gaps a Rung leaves among `shown` letters, before the Scope cuts it down. */
export function gapsAt(rung: number, shown: number): number {
  const wanted = rung <= 2 ? rung + 1 : rung === 3 ? Math.max(4, Math.round(shown * 0.4)) : rung === 4 ? Math.max(5, Math.round(shown * 0.65)) : shown;
  return Math.min(wanted, shown);
}

/** Spare Tiles beside the missing ones: with one Gap or two there'd be nothing to choose between. */
export const sparesAt = (rung: number): number => (rung === 0 ? 2 : rung === 1 ? 1 : 0);

/** Rounds with no Miss, one after another, before the Rung climbs: one could be luck, or a grown-up's finger. */
export const CLEAN_TO_CLIMB = 2;

/**
 * The Rung after a Round, and how many clean Rounds in a row it has had there. Up one after CLEAN_TO_CLIMB
 * Rounds with no Miss; down one if the screen had to fill a Gap, or she missed more often than half the
 * Gaps; else the same, and a Miss starts the count again.
 */
export function afterRound(rung: number, clean: number, result: { misses: number; helped: number }, gaps: number): { rung: number; clean: number } {
  if (result.helped > 0 || result.misses > gaps / 2) return { rung: Math.max(rung - 1, 0), clean: 0 };
  if (result.misses > 0) return { rung, clean: 0 };
  return clean + 1 >= CLEAN_TO_CLIMB ? { rung: Math.min(rung + 1, TOP_RUNG), clean: 0 } : { rung, clean: clean + 1 };
}

/** The rows a Scope shows: every phrase with one of its letters in it. */
export const rowsFor = (scope: readonly Letter[]): Letter[][] => PHRASES.filter((p) => p.some((l) => scope.includes(l))).map((p) => [...p]);

const next = (letter: Letter): Letter | undefined => LETTERS[LETTERS.indexOf(letter) + 1];
const besides = (a: Letter, b: Letter): boolean => Math.abs(LETTERS.indexOf(a) - LETTERS.indexOf(b)) === 1;

/** One Round: its rows, the letters missing from them, and what's in the Tray. */
export interface Round extends FillRound<Letter> {
  /** The missing letters, a to z order. */
  gaps: Letter[];
}

/**
 * Rounds from a Scope, one per call: the Scope's phrases as rows, with some of the Scope's letters missing.
 * Each of the Scope's letters goes missing once before any goes missing again, the Anchors last, so no two
 * Rounds are alike. On the first three Rungs no two Gaps touch, and on the first the Gap has two letters
 * before it in its row, so "A B _" asks what comes after, the easier question.
 */
export function rounds(scope: readonly Letter[], rng: Rng = Math.random): (rung: number, way: Way) => Round {
  if (scope.length === 0) throw new Error('Missing Letters: a Round needs a Scope');
  const rows = rowsFor(scope);
  const shown = rows.flat();
  let bag: Letter[] = [];
  /** Tops the bag up with the Scope's letters that aren't waiting in it, the Anchors at the back. */
  const refill = () => {
    const fresh = (l: Letter) => !bag.includes(l);
    const plain = scope.filter((l) => !ANCHORS.includes(l) && fresh(l));
    bag = [...bag, ...shuffle(plain, rng), ...shuffle(scope.filter((l) => ANCHORS.includes(l) && fresh(l)), rng)];
  };

  function pick(count: number, rung: number): Letter[] {
    const taken: Letter[] = [];
    const free = (l: Letter) => !taken.includes(l);
    const fits = (l: Letter) => {
      if (!free(l)) return false;
      if (rung <= 2 && taken.some((t) => besides(l, t))) return false;
      if (rung === 0 && rows.find((r) => r.includes(l))!.indexOf(l) < 2) return false;
      return true;
    };
    while (taken.length < count) {
      if (!bag.some(fits)) refill();
      let i = bag.findIndex(fits);
      // Nothing in the Scope fits (it's two letters side by side, say): the rule gives way.
      if (i < 0) i = bag.findIndex(free);
      taken.push(bag.splice(i, 1)[0]!);
    }
    return taken;
  }

  return (rung, way) => {
    const count = Math.min(gapsAt(rung, shown.length), scope.length);
    const missing = pick(count, rung);
    const gaps = LETTERS.filter((l) => missing.includes(l));
    const slot = (key: Letter): FillSlot<Letter> => ({ key, given: !gaps.includes(key) });
    const round: Round = { gaps, rows: rows.map((r) => r.map(slot)), tiles: [] };
    if (way === 'keys') return { ...round, tiles: gaps, seats: KEY_ROWS };

    // Spares are never a Gap's neighbours or look-alikes: a wrong pick should be about the order, never
    // about telling b from d. They come from the rows that aren't showing, so a spare is never a letter she
    // can see is there already; only when every row shows is there nothing else to take.
    const far = shuffle(LETTERS, rng).filter((l) => !gaps.includes(l) && !gaps.some((g) => lookAlike(l, g) || besides(l, g)));
    const spare = [...far.filter((l) => !shown.includes(l)), ...far.filter((l) => shown.includes(l))];
    const tiles = [...gaps, ...spare.slice(0, sparesAt(rung))];
    return { ...round, tiles: jumble(tiles, rng) };
  };
}

/** A shuffle that never leaves two or more Tiles in a to z order, which would give the answer away. */
export function jumble(tiles: readonly Letter[], rng: Rng = Math.random): Letter[] {
  const inOrder = (list: readonly Letter[]) => list.every((l, i) => i === 0 || LETTERS.indexOf(l) > LETTERS.indexOf(list[i - 1]!));
  let out = shuffle(tiles, rng);
  for (let tries = 0; tries < 50 && out.length > 1 && inOrder(out); tries++) out = shuffle(tiles, rng);
  return out.length > 1 && inOrder(out) ? out.reverse() : out;
}

/**
 * The letter the card's question starts from, for one of the Round's Gaps: the one before it, or for A the
 * one after. The card shows this letter and an empty place, never the answer.
 */
export function cueFor(letter: Letter): { cue: Letter; after: boolean } {
  const before = LETTERS[LETTERS.indexOf(letter) - 1];
  return before ? { cue: before, after: true } : { cue: next(letter)!, after: false };
}

/** The grown-up's card after a Round: the question the Round was about, for one of its Gaps. */
export function askAbout(letter: Letter, kase: Case): string {
  const { cue, after } = cueFor(letter);
  return `Ask: what comes ${after ? 'after' : 'before'} ${show(cue, kase)}?`;
}
