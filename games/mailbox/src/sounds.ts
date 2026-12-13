// Mailbox's noises on the site's Sound: each letter's Name, the site's clip (@shared/letters), and little
// notes. No Voice: every word the child hears is a
// letter's name, recorded (ADR 0003). The cheer is the site's.

import { note } from '@shared/sound';

export { hushNames, prepareNames, sayName as say } from '@shared/letters';

const tone = (from: number, at: number, length: number, wave: OscillatorType = 'sine', volume = 0.2, to?: number) =>
  note({ from, to, at, length, wave, volume });

/** A letter lifted off the Spot or the table. */
export function pickUp(): void {
  tone(520, 0, 0.09, 'triangle', 0.14, 700);
}

/** A letter into its Mailbox: the soft thump of the door, then the flag's little ding. */
export function post(at = 0): void {
  tone(180, at, 0.1, 'sine', 0.24, 120);
  tone(1320, at + 0.09, 0.22, 'triangle', 0.1);
}

/** A wrong Mailbox, or the wrong letter: a soft low bump, never a buzz. */
export function bump(): void {
  tone(200, 0, 0.16, 'sine', 0.22, 150);
}

/** A Round's end: every flag up, a little mail-carrier's tune. */
export function delivered(): void {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.18, 'triangle', 0.16));
}
