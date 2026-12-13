// Sound Out's Rounds, as data: which Sounds a Find asks for, which pictures a Sort puts on the Pile, and
// which Word a Build makes with which boxes empty. No screen, no sound: the screens (screens/) play them.

import { binsFrom, MOST_BINS, PER_BIN, pileOf, shuffle, type Rng } from '@shared/sort';
import { BUILD_WORDS, clipOf, isSound, near, PLAIN_LETTERS, RANGES, SOUND_WORDS, SOUNDS, type Sound, type Tile, type Word } from './words';

// ---- Sounds: Find and Sort ----------------------------------------------------------------------------

export type Way = 'find' | 'sort';
export const WAYS: readonly Way[] = ['find', 'sort'];

/** Asks in a Find Round. */
export const ASKS = 6;

export interface FindRound {
  kinds: readonly Sound[];
  asks: readonly Sound[];
}

/**
 * Find's Rounds from a Scope: two or three Sounds on the table, near ones (sh and ch) kept apart while the
 * Scope allows, and six Asks that take turns, never the same Sound twice running.
 */
export function findRounds(scope: readonly Sound[], rng: Rng = Math.random): () => FindRound {
  const nextKinds = binsFrom(scope, rng, MOST_BINS, near);
  return () => {
    const kinds = nextKinds();
    const asks: Sound[] = [];
    while (asks.length < ASKS) {
      const turn = shuffle(kinds, rng);
      if (kinds.length > 1 && turn[0] === asks.at(-1)) turn.push(turn.shift()!);
      asks.push(...turn);
    }
    return { kinds, asks: asks.slice(0, ASKS) };
  };
}

/**
 * Whether a Word's picture can go on the Pile for `bin` among `bins`: the Sound is spelt in it, and no
 * other Bin's Sound is spelt or heard in it. Sheep has sh and ee, so it stays out when both are Bins, and
 * fish stays out of a Round with ph.
 */
export function fits(word: Word, bin: Sound, bins: readonly Sound[]): boolean {
  const others = bins.filter((b) => b !== bin);
  return word.has.includes(bin) && !others.some((b) => word.has.includes(b) || word.like?.includes(b));
}

/** The Bin a Word on the Pile goes into. */
export const binOf = (word: Word, bins: readonly Sound[]): Sound => bins.find((bin) => fits(word, bin, bins))!;

export interface SortRound {
  bins: readonly Sound[];
  pile: readonly Word[];
}

/**
 * Sort's Rounds from a Scope: two or three Sounds as Bins, and for each up to four pictures (three with
 * three Bins) that belong in it and in no other. A Sound's pictures go round in a bag, so every one of them
 * comes up before any comes again.
 */
export function sortRounds(scope: readonly Sound[], rng: Rng = Math.random): () => SortRound {
  const nextBins = binsFrom(scope, rng, MOST_BINS, near);
  const bags = new Map<Sound, Word[]>();
  const draw = (bin: Sound, bins: readonly Sound[], count: number): Word[] => {
    const all = SOUND_WORDS.filter((word) => fits(word, bin, bins));
    const out: Word[] = [];
    let bag = (bags.get(bin) ?? []).filter((word) => all.includes(word));
    while (out.length < Math.min(count, all.length)) {
      if (!bag.some((word) => !out.includes(word))) bag = [...bag, ...shuffle(all, rng)];
      out.push(bag.splice(bag.findIndex((word) => !out.includes(word)), 1)[0]!);
    }
    bags.set(bin, bag);
    return out;
  };
  return () => {
    const bins = nextBins();
    const things = bins.flatMap((bin) => draw(bin, bins, PER_BIN[bins.length] ?? 3));
    return { bins, pile: pileOf(things, (word) => binOf(word, bins), rng) };
  };
}

/** A Word that shows a Sound off, for the grown-up's card: its first. */
export const exampleOf = (sound: Sound): Word => SOUND_WORDS.find((word) => word.has[0] === sound)!;

// ---- Words: Build -------------------------------------------------------------------------------------

/** The Words Topic's Scope: plain three-letter words, and each Sound's words. */
export const PLAIN = 'abc';
export type Pick = typeof PLAIN | Sound;
export const PICKS: readonly Pick[] = [PLAIN, ...SOUNDS];
export const isPick = (value: unknown): value is Pick => value === PLAIN || isSound(value);

/** How much of a Word is missing: one sound; all of a short Word; all of any Word. */
export const RUNGS = 3;
/** A short Word has this many sound boxes at most: cat, ship, moon. Longer ones (brush, train) wait for the last Rung. */
export const SHORT = 3;

const soundsIn = (word: Word): Sound[] => word.spell!.filter(isSound);

/**
 * The Words a Scope builds: plain ones if `abc` is on, and those whose Sounds are all on. A Sound with no
 * Word of its own that way (ch: chick needs ck too) brings the Words it's in, with their other Sound.
 */
export function wordsFor(scope: readonly Pick[]): Word[] {
  const sounds = scope.filter(isSound);
  const strict = (word: Word) => (soundsIn(word).length ? soundsIn(word).every((s) => sounds.includes(s)) : scope.includes(PLAIN));
  const lonely = sounds.filter((s) => !BUILD_WORDS.some((word) => strict(word) && soundsIn(word).includes(s)));
  return BUILD_WORDS.filter((word) => strict(word) || soundsIn(word).some((s) => lonely.includes(s)));
}

/** Tiles too close to tell apart by ear, beyond those that share a clip (c, k and ck): never a Word's spare. */
const CLOSE: readonly (readonly Tile[])[] = [
  ['m', 'n', 'ng'],
  ['b', 'p', 'd', 't', 'g', 'k', 'c', 'ck'],
  ['f', 'v', 'th', 'ph', 's', 'sh', 'ch', 'j'],
  ['w', 'wh', 'r', 'l'],
  ['a', 'e', 'i', 'o', 'u', 'ee', 'ai', 'oa', 'oo'],
];
const close = (a: Tile, b: Tile): boolean => clipOf(a) === clipOf(b) || CLOSE.some((set) => set.includes(a) && set.includes(b));

export interface BuildRound {
  word: Word;
  rows: readonly (readonly { key: Tile; given: boolean }[])[];
  tiles: readonly Tile[];
}

/**
 * The boxes of a Word that may be the empty one on the first Rung: its first Sound, or in a plain Word its
 * first letter or its last. Never a short vowel, the hardest sounds to tell apart.
 */
export function gapsOf(word: Word): number[] {
  const spell = word.spell!;
  const sound = spell.findIndex(isSound);
  if (sound >= 0) return [sound];
  return 'aeiou'.includes(spell.at(-1)!) ? [0] : [0, spell.length - 1];
}

/**
 * Build's Rounds from a Scope, a Word each, every Word before any again. On the first Rung one box is empty
 * and two spare Tiles lie beside its Tile; on the second every box of a short Word is, with one spare; on
 * the third, of any Word. A spare is never a Tile of the Word, nor one that sounds close to the Tile it lies
 * beside. A Sound's spares are other Sounds: the Scope's first, then the ones taught first, so a grown-up
 * who picked sh doesn't meet oa as a spare while there's another to show.
 */
export function buildRounds(scope: readonly Pick[], rng: Rng = Math.random): (rung: number) => BuildRound {
  const words = wordsFor(scope);
  if (words.length === 0) throw new Error('Game Shelf: building needs a Scope');
  const short = words.filter((word) => word.spell!.length <= SHORT);
  /** A bag for each list of Words, so every Word of it comes up before any again. */
  const bags = new Map<readonly Word[], Word[]>();
  let last: Word | undefined;
  const draw = (list: readonly Word[]): Word => {
    let bag = bags.get(list) ?? [];
    if (bag.length === 0) {
      bag = shuffle(list, rng);
      if (bag.length > 1 && bag[0] === last) bag.push(bag.shift()!);
    }
    last = bag.shift()!;
    bags.set(list, bag);
    return last;
  };
  const inScope = scope.filter(isSound);
  const pool = (like: Tile): Tile[] => {
    if (!isSound(like)) return shuffle(PLAIN_LETTERS.filter((t) => !'aeiou'.includes(t)), rng);
    const tiers = [inScope, ...RANGES.map((r) => r.sounds)];
    return [...new Set(tiers.flatMap((tier) => shuffle(tier, rng)))];
  };
  const spares = (word: Word, beside: readonly Tile[], count: number): Tile[] => {
    const ok = (t: Tile) => !word.spell!.some((own) => clipOf(own) === clipOf(t)) && !beside.some((b) => close(t, b));
    const out: Tile[] = [];
    for (const t of pool(beside[0]!)) {
      if (out.length < count && ok(t) && !out.some((o) => clipOf(o) === clipOf(t))) out.push(t);
    }
    return out;
  };
  return (rung) => {
    const all = rung >= 1;
    const word = draw(rung === 1 && short.length > 0 ? short : words);
    const spell = word.spell!;
    const open = gapsOf(word);
    const gap = open[Math.floor(rng() * open.length)]!;
    const missing = all ? spell : [spell[gap]!];
    const extra = all ? spares(word, [spell.find((t) => !'aeiou'.includes(t)) ?? spell[0]!], 1) : spares(word, missing, 2);
    let tiles = shuffle([...missing, ...extra], rng);
    // Never lying ready in the Word's own order.
    for (let tries = 0; tries < 20 && missing.length > 1 && missing.every((t, i) => tiles.filter((x) => missing.includes(x))[i] === t); tries++) {
      tiles = shuffle(tiles, rng);
    }
    return { word, rows: [spell.map((key, i) => ({ key, given: !all && i !== gap }))], tiles };
  };
}

/** What a grown-up reads after a Build: the Word in its sounds. */
export const soundsOf = (word: Word): string => word.spell!.join(' · ');
