// Sound Out's noises on the site's Sound: each Tile's sound and each Word, recorded in one voice (ADR 0002),
// and little notes. No Voice: a child hears a sound or a Word, never a sentence. The cheer is the site's.

import { clip, note, type Clip } from '@shared/sound';
import { clipOf, type Tile, type Word } from './words';

/** Each clip's URL by its file name: sh.mp3 is sh. */
export function clipsByName(files: Readonly<Record<string, string>>): Map<string, string> {
  return new Map(Object.entries(files).map(([path, url]) => [/([a-z]+)\.mp3$/.exec(path)![1]!, url]));
}

// Imported like any file (site ADR 0005), so the build hashes each one and ships only what's there.
const soundFiles = import.meta.glob<string>('./assets/sounds/*.mp3', { eager: true, query: '?url', import: 'default' });
const saidFiles = import.meta.glob<string>('./assets/said/*.mp3', { eager: true, query: '?url', import: 'default' });
const clips = (files: Readonly<Record<string, string>>) => new Map([...clipsByName(files)].map(([name, url]) => [name, clip(url)]));
const sounds = clips(soundFiles);
const said = clips(saidFiles);

/** The Round's own words and sounds, before its opening line. */
export function prepareClips(tiles: readonly Tile[], words: readonly Word[] = []): void {
  for (const tile of tiles) void sounds.get(clipOf(tile))?.preload();
  for (const word of words) void said.get(word.word)?.preload();
}

/** Stops every sound and Word, so a new tap never talks over the last one. */
export function hush(): void {
  for (const c of [...sounds.values(), ...said.values()]) c.stop();
}

const play = (c: Clip | undefined): Promise<void> => {
  hush();
  return c?.() ?? Promise.resolve();
};

/** A Tile's sound: "shhh" for sh. Resolves when it ends. */
export const saySound = (tile: Tile): Promise<void> => play(sounds.get(clipOf(tile)));

/** A Word, said: "ship". Resolves when it ends. */
export const sayWord = (word: Word): Promise<void> => play(said.get(word.word));

const tone = (from: number, at: number, length: number, wave: OscillatorType = 'sine', volume = 0.2, to?: number) =>
  note({ from, to, at, length, wave, volume });

/** A Thing lifted. */
export function pickUp(): void {
  tone(520, 0, 0.09, 'triangle', 0.14, 700);
}

/** Into the right place: a soft drop and a little ding, quiet enough to sit under a sound. */
export function drop(): void {
  tone(220, 0, 0.09, 'sine', 0.2, 150);
  tone(1320, 0.08, 0.2, 'triangle', 0.09);
}

/** A Tile into its box: a soft click. */
export function click(): void {
  tone(900, 0, 0.05, 'triangle', 0.1, 600);
}

/** The wrong one: a soft low bump, never a buzz. */
export function bump(): void {
  tone(200, 0, 0.16, 'sine', 0.22, 150);
}

/** A Round's end: a little rising tune. */
export function tune(): void {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.18, 'triangle', 0.16));
}
