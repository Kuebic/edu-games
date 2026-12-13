// Find, on the site's asking screen (@shared/sort, ADR 0017): a parrot at the bottom says a sound, and two
// or three Sounds lie on the table above. The child drags the one that says it into the parrot, or taps it.
// A Sound she hasn't met since Play says itself once as its Round opens, since she can't read it yet (ADR
// 0004). After that the only thing she hears is the sound asked for, once an Ask, again after a Miss, and
// whenever she presses the parrot. Six Asks; then the site's cheer, a card for the grown-up, and Next.

import { askRounds, replay, wait } from '@shared/sort';
import type { App } from '../app';
import { h } from '../dom';
import { exampleOf, findRounds } from '../rounds';
import { bump, drop, hush, pickUp, prepareClips, saySound, tune } from '../sounds';
import type { Sound } from '../words';
import { face, makeStage, soundCard } from './stage';

/** The least a new Sound's card stays up while it says itself. */
const INTRO_MS = 650;

export function findScreen(app: App): () => void {
  const s = makeStage(app, 'find');
  const nextRound = findRounds(app.progress.game.sounds);
  /** What the parrot has just been given: the Sound it asked for, shown once it's right. */
  const got = h('span', { class: 'asker-got' });
  const parrot = h('button', { class: 'asker', label: 'hear the sound again' }, h('span', { class: 'asker-body' }, h('span', { class: 'asker-face', text: '🦜' }), got));
  let wanted: Sound | undefined;
  /** The Sounds that have said themselves since Play. */
  const met = new Set<Sound>();

  return askRounds<Sound>(s, {
    next() {
      const round = nextRound();
      prepareClips(round.kinds);
      return round;
    },
    asker: { el: parrot },
    thing: (sound) => soundCard(sound),
    async opening(things) {
      for (const [sound, el] of things) {
        if (met.has(sound)) continue;
        if (s.left()) return;
        met.add(sound);
        replay(el, 'say');
        await Promise.all([saySound(sound), wait(INTRO_MS)]);
        await wait(120);
      }
    },
    ask(sound) {
      if (sound !== wanted) {
        wanted = sound;
        got.replaceChildren();
      }
      replay(parrot, 'talk');
      void saySound(sound);
    },
    answered: () => (wanted = undefined),
    lifted: () => pickUp(),
    landed(sound) {
      got.replaceChildren(face(sound));
      drop();
    },
    missed: () => bump(),
    nudged: (_sound, n) => {
      if (n === 1) replay(parrot, 'talk');
    },
    hush,
    async finish() {
      got.replaceChildren();
      tune();
      replay(parrot, 'dance');
      await wait(1100);
    },
    card(round) {
      const sound = round.kinds[Math.floor(Math.random() * round.kinds.length)]!;
      const word = exampleOf(sound);
      return {
        tapped: () => void saySound(sound),
        art: h('span', { class: 'card-art' }, face(sound)),
        text: `These two letters say one sound, as in “${word.word}” ${word.glyph}. Can you think of another word with it?`,
      };
    },
  });
}
