// Missing Letters' noises on the site's Sound: each letter's name, the site's clip (@shared/letters), and
// little notes. No Voice: the only word the child hears is the name of the letter she tapped (ADR 0003).
// The cheer is the site's.

import { LETTERS, type Letter } from '@shared/letters';
import { note } from '@shared/sound';

export { hushNames, sayName as say } from '@shared/letters';

const tone = (from: number, at: number, length: number, wave: OscillatorType = 'sine', volume = 0.2, to?: number) =>
  note({ from, to, at, length, wave, volume });

/** A letter's note: the alphabet as a scale, low at A and high at Z, so a row filled in order climbs. */
const pitchOf = (letter: Letter): number => 330 * 2 ** ((LETTERS.indexOf(letter) * 2) / 26);

/** A letter into its Gap: a soft click, quiet enough to sit under its name. */
export function click(): void {
  tone(900, 0, 0.05, 'triangle', 0.1, 600);
}

/** A Tile that doesn't go in the glowing Gap: a soft low bump, never a buzz. */
export function bump(): void {
  tone(200, 0, 0.16, 'sine', 0.22, 150);
}

/** A letter lighting up as the finished rows are read off: its note, `at` seconds from now. */
export function ping(letter: Letter, at: number): void {
  tone(pitchOf(letter), at, 0.14, 'triangle', 0.13);
}
