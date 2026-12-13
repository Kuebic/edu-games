// The letters (site ADR 0019): the 26, the font every letter Game draws them in, the recorded name of each,
// and which ones a young child mixes up. Mailbox matches capitals to lowercase with them and Missing Letters
// puts them in order; a Game adds only what is its own.
//
// The font is Andika Bold's 52 letters, renamed Mailbox Letters, made by `npm run game mailbox font`. It is
// loaded with the FontFace API rather than an @font-face rule, so the page can wait for it: a letter drawn
// first in some other font would show the child an a or a g of the wrong shape. The names are
// `npm run game mailbox names`. Both are credited in games/mailbox/docs/credits.md.

import url from './assets/letters/font/mailbox-letters.woff2?url';
import './letters.css';
import { clip, type Clip } from './sound';

/** A letter is its lowercase form. */
export type Letter = string;
/** Every letter, a to z. Each is also its name clip's file name. */
export const LETTERS: readonly Letter[] = [...'abcdefghijklmnopqrstuvwxyz'];
export const isLetter = (value: unknown): value is Letter => typeof value === 'string' && LETTERS.includes(value);
export const capital = (letter: Letter): string => letter.toUpperCase();

// ---- The font ------------------------------------------------------------------------------------------

/** The family every letter is drawn in; letters.css reads it as --site-letters. */
export const LETTER_FONT = 'Mailbox Letters';

let loading: Promise<void> | undefined;

/** Loads the letter font once. Resolves either way: a font that won't load mustn't stop the Game. */
export function loadLetters(): Promise<void> {
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  loading ??= new FontFace(LETTER_FONT, `url(${url}) format('woff2')`, { weight: '700' })
    .load()
    .then((face) => void document.fonts.add(face))
    .catch(() => {});
  return loading;
}

/**
 * A letter, or a few, drawn on a 100-unit square with its baseline at 66, so p and q hang below the line and
 * b and d rise above it. The classes are letters.css's; a Game sizes the letter with --site-letter-size.
 */
export function letterArt(text: string): string {
  return (
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<line class="site-baseline" x1="12" x2="88" y1="66" y2="66"/>' +
    `<text class="site-letter" x="50" y="66" text-anchor="middle">${text}</text>` +
    '</svg>'
  );
}

// ---- Look-alikes ---------------------------------------------------------------------------------------

/**
 * Letters a young child mixes up, as lowercase letters or as capitals: every two in a group look alike.
 * The lowercase b d p q are mirror images of each other, which children mix up until six or seven.
 */
const LOOK_ALIKES: readonly string[] = [
  // lowercase
  'bdpq', 'gq', 'nu', 'mw', 'hn', 'nr', 'ijl', 'ft', 'ao', 'ad', 'ce', 'uvy', 'vw',
  // capitals, as My Letter keeps apart
  'bdpr', 'cgoq', 'ef', 'mnw', 'uvy', 'ijlt', 'kx',
];

/** Whether two letters look alike, in either case. */
export const lookAlike = (a: Letter, b: Letter): boolean => a !== b && LOOK_ALIKES.some((g) => g.includes(a) && g.includes(b));

// ---- Names ---------------------------------------------------------------------------------------------

/** Each name clip's URL by its letter: a.mp3 is a. */
export function clipsByLetter(files: Readonly<Record<string, string>>): Map<Letter, string> {
  return new Map(Object.entries(files).map(([path, url]) => [/([a-z])\.mp3$/.exec(path)![1]!, url]));
}

// Imported like any file (ADR 0005), so the build hashes each one and ships only what's there.
const files = import.meta.glob<string>('./assets/letters/names/*.mp3', { eager: true, query: '?url', import: 'default' });
const names = new Map([...clipsByLetter(files)].map(([letter, url]) => [letter, clip(url)]));

/** A letter's name clip: the same name for its capital and its lowercase. */
export const nameOf = (letter: Letter): Clip | undefined => names.get(letter);

/** Prepare just the letters in this Round. */
export function prepareNames(letters: readonly Letter[]): void {
  for (const letter of letters) void nameOf(letter)?.preload();
}

/** Says a letter's name, if its clip is there. Resolves when it ends. */
export const sayName = (letter: Letter): Promise<void> => nameOf(letter)?.() ?? Promise.resolve();

/** Stops every name, so a new grab or tap never talks over the last one. */
export function hushNames(): void {
  for (const n of names.values()) n.stop();
}
