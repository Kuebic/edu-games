// What Sound Out teaches with: the Sounds (two letters that say one sound), the plain letters its words
// also need, and the Words, each with its picture, the Sounds in it, and its spelling in Tiles if a child
// can build it. Pure data: the Rounds (rounds.ts) and the clips task (scripts/clips.ts) both read it.

/** Two letters, one sound. A Sound is its spelling, which is also its clip's file name. */
export type Sound = 'sh' | 'ck' | 'ch' | 'ee' | 'oo' | 'ng' | 'th' | 'ai' | 'oa' | 'wh' | 'ph';

/** Every Sound, in the order they're taught (docs/research/digraph-phonics.md, section 2). */
export const SOUNDS: readonly Sound[] = ['sh', 'ck', 'ch', 'ee', 'oo', 'ng', 'th', 'ai', 'oa', 'wh', 'ph'];
export const isSound = (value: unknown): value is Sound => typeof value === 'string' && (SOUNDS as readonly string[]).includes(value);

/** The Ranges: the Sounds the British and American programmes teach first, and the ones that come later. */
export const RANGES: readonly { label: string; sounds: readonly Sound[] }[] = [
  { label: 'First', sounds: ['sh', 'ck', 'ch', 'ee', 'oo', 'ng', 'th'] },
  { label: 'Later', sounds: ['ai', 'oa', 'wh', 'ph'] },
];

/** Sounds a young child hears as nearly the same: they share a Round only when the Scope leaves no other way. */
const NEAR: readonly (readonly Sound[])[] = [
  ['sh', 'ch'],
  ['sh', 'th'],
  ['th', 'ph'],
  ['ee', 'ai'],
  ['oo', 'oa'],
];
export const near = (a: Sound, b: Sound): boolean => a !== b && NEAR.some((pair) => pair.includes(a) && pair.includes(b));

/** One Tile: a Sound, or a plain letter. */
export type Tile = string;

export interface Word {
  word: string;
  /** Its picture. */
  glyph: string;
  /** The Sounds spelt in it: the Bins it can go into. */
  has: readonly Sound[];
  /** Sounds heard in it but spelt another way (the f of fish sounds like ph): it stays out of a Round with them. */
  like?: readonly Sound[];
  /** Its spelling in Tiles, one per sound box, if every Tile says its usual sound. Words without one are never built. */
  spell?: readonly Tile[];
}

const w = (word: string, glyph: string, has: readonly Sound[], spell?: string, like: readonly Sound[] = []): Word => ({
  word,
  glyph,
  has,
  ...(like.length ? { like } : {}),
  ...(spell ? { spell: spell.split(' ') } : {}),
});

/** Short words of plain letters, for building before any Sound: consonant, short vowel, consonant. */
export const PLAIN_WORDS: readonly Word[] = [
  w('cat', '🐱', [], 'c a t', ['ck']),
  w('dog', '🐶', [], 'd o g'),
  w('sun', '☀️', [], 's u n'),
  w('bus', '🚌', [], 'b u s'),
  w('pig', '🐷', [], 'p i g'),
  w('hat', '🎩', [], 'h a t'),
  w('bed', '🛏️', [], 'b e d'),
  w('cup', '🥤', [], 'c u p', ['ck']),
  w('bug', '🐛', [], 'b u g'),
  w('pen', '🖊️', [], 'p e n'),
  w('map', '🗺️', [], 'm a p'),
  w('web', '🕸️', [], 'w e b', ['wh']),
  w('van', '🚐', [], 'v a n'),
  w('hen', '🐔', [], 'h e n'),
  w('leg', '🦵', [], 'l e g'),
  w('nut', '🥜', [], 'n u t'),
];

/** The Words with a Sound in them. */
export const SOUND_WORDS: readonly Word[] = [
  // sh
  w('ship', '🚢', ['sh'], 'sh i p'),
  w('fish', '🐟', ['sh'], 'f i sh', ['ph']),
  w('shell', '🐚', ['sh']),
  w('sheep', '🐑', ['sh', 'ee'], 'sh ee p'),
  w('brush', '🖌️', ['sh'], 'b r u sh'),
  w('shirt', '👕', ['sh']),
  w('shark', '🦈', ['sh'], undefined, ['ck']),
  // ck
  w('duck', '🦆', ['ck'], 'd u ck'),
  w('sock', '🧦', ['ck'], 's o ck'),
  w('rock', '🪨', ['ck'], 'r o ck'),
  w('lock', '🔒', ['ck'], 'l o ck'),
  w('clock', '🕐', ['ck'], 'c l o ck'),
  w('truck', '🚚', ['ck'], 't r u ck'),
  w('brick', '🧱', ['ck'], 'b r i ck'),
  // ch
  w('chick', '🐥', ['ch', 'ck'], 'ch i ck'),
  w('check', '✅', ['ch', 'ck'], 'ch e ck'),
  w('cheese', '🧀', ['ch'], undefined, ['ee']),
  w('chair', '🪑', ['ch']),
  w('cherry', '🍒', ['ch'], undefined, ['ee']),
  w('peach', '🍑', ['ch'], undefined, ['ee']),
  // ee
  w('bee', '🐝', ['ee'], 'b ee'),
  w('tree', '🌳', ['ee'], 't r ee'),
  w('feet', '👣', ['ee'], 'f ee t', ['ph']),
  w('green', '🟩', ['ee'], 'g r ee n'),
  w('jeep', '🚙', ['ee'], 'j ee p'),
  w('sleep', '😴', ['ee'], 's l ee p'),
  w('queen', '👸', ['ee'], undefined, ['ck', 'wh']),
  // oo
  w('moon', '🌙', ['oo'], 'm oo n'),
  w('spoon', '🥄', ['oo'], 's p oo n'),
  w('boot', '🥾', ['oo'], 'b oo t'),
  w('broom', '🧹', ['oo'], 'b r oo m'),
  w('balloon', '🎈', ['oo']),
  // ng
  w('ring', '💍', ['ng'], 'r i ng'),
  w('king', '🤴', ['ng'], 'k i ng', ['ck']),
  w('song', '🎵', ['ng'], 's o ng'),
  w('sing', '🎤', ['ng'], 's i ng'),
  w('bang', '💥', ['ng'], 'b a ng'),
  // th
  w('bath', '🛁', ['th'], 'b a th'),
  w('three', '3️⃣', ['th', 'ee'], 'th r ee'),
  w('tooth', '🦷', ['oo', 'th'], 't oo th'),
  w('thumb', '👍', ['th']),
  w('mouth', '👄', ['th']),
  w('earth', '🌍', ['th']),
  // ai
  w('rain', '🌧️', ['ai'], 'r ai n'),
  w('snail', '🐌', ['ai'], 's n ai l'),
  w('train', '🚆', ['ai'], 't r ai n'),
  w('chain', '⛓️', ['ch', 'ai'], 'ch ai n'),
  w('mail', '✉️', ['ai'], 'm ai l'),
  w('paint', '🎨', ['ai'], 'p ai n t'),
  // oa
  w('boat', '⛵', ['oa'], 'b oa t'),
  w('goat', '🐐', ['oa'], 'g oa t'),
  w('soap', '🧼', ['oa'], 's oa p'),
  w('coat', '🧥', ['oa'], 'c oa t', ['ck']),
  w('road', '🛣️', ['oa'], 'r oa d'),
  // wh
  w('wheel', '🛞', ['wh', 'ee'], 'wh ee l'),
  w('whale', '🐋', ['wh'], undefined, ['ai']),
  w('white', '⬜', ['wh']),
  w('wheat', '🌾', ['wh'], undefined, ['ee']),
  // ph
  w('phone', '📱', ['ph'], undefined, ['oa']),
  w('dolphin', '🐬', ['ph'], 'd o l ph i n'),
  w('elephant', '🐘', ['ph']),
  w('trophy', '🏆', ['ph'], undefined, ['ee']),
  w('graph', '📈', ['ph'], 'g r a ph'),
];

export const WORDS: readonly Word[] = [...PLAIN_WORDS, ...SOUND_WORDS];

/** Every Word a child can build. */
export const BUILD_WORDS: readonly Word[] = WORDS.filter((word) => word.spell);

/** The plain letters the built Words need, a to z order: each has a sound clip. */
export const PLAIN_LETTERS: readonly Tile[] = [...new Set(BUILD_WORDS.flatMap((word) => word.spell!).filter((t) => t.length === 1))].sort();

/**
 * The sound clip each Tile plays. Most have their own; c, k and ck say one sound, as do f and ph, and w and
 * wh, so they share a clip and a child hears that they're the same.
 */
const SHARED: Readonly<Record<Tile, string>> = { c: 'k', ck: 'k', ph: 'f', wh: 'w' };
export const clipOf = (tile: Tile): string => SHARED[tile] ?? tile;

/** Every Tile there is: the plain letters, then the Sounds. */
export const TILES: readonly Tile[] = [...PLAIN_LETTERS, ...SOUNDS];
