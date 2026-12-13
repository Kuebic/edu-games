// Sort, on the site's sorting screen (@shared/sort): a Pile of pictures at the top, two or three boxes
// along the bottom, each wearing a Sound. Each box says its sound as the Round opens. A picture says its
// Word as it comes out, and again when tapped; the child drags it to the box whose sound is in the Word, or
// taps the box. The first picture into a box, and any put in by a tap on the box, hears the box's sound.
// A box's speaker says its sound without putting anything in, so nobody has to guess which box says "ee".
// A box lights up only from the third nudge, so a grown-up has time to ask first.
// When the Pile is empty the boxes dance, the site's cheer, a card for the grown-up, and Next. Until Back.

import { replay, sortRounds as sortScreenRounds, wait, type BinView } from '@shared/sort';
import type { App } from '../app';
import { h } from '../dom';
import { binOf, exampleOf, sortRounds } from '../rounds';
import { bump, drop, hush, pickUp, prepareClips, saySound, sayWord, tune } from '../sounds';
import type { Sound, Word } from '../words';
import { face, makeStage, picture } from './stage';

/**
 * A box as a button: its Sound on the front, the pictures that have gone in showing over the rim, and at
 * its corner a speaker that says its sound and takes no turn.
 */
function box(sound: Sound): BinView {
  const hear = h('span', { class: 'box-hear', label: `hear ${sound.split('').join(' ')}`, text: '🔊' });
  hear.setAttribute('role', 'button');
  // Stopped here, so the stage never sees a press on the box under it.
  hear.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    replay(el, 'say');
    void saySound(sound);
  });
  const el = h('button', { class: 'box', label: `${sound.split('').join(' ')} box` }, h('span', { class: 'box-body' }, h('span', { class: 'box-got' }), h('span', { class: 'box-front' }, face(sound)), hear));
  el.dataset.tile = sound;
  return { el };
}

export function sortScreen(app: App): () => void {
  const s = makeStage(app, 'sort');
  const nextRound = sortRounds(app.progress.game.sounds);
  let bins: readonly Sound[] = [];
  /** A sound or Word, and at least `ms`, so with the sound off the screen still takes its time. */
  const heard = (said: Promise<void>, ms: number) => Promise.all([said, wait(ms)]).then(() => {});

  return sortScreenRounds<Word, Sound>(s, {
    next() {
      const round = nextRound();
      bins = round.bins;
      prepareClips(bins, round.pile);
      return round;
    },
    binOf: (word) => binOf(word, bins),
    bin: box,
    thing(word) {
      const el = picture(word);
      el.classList.add('site-hear');
      return el;
    },
    glowFrom: 3,
    piled(word) {
      const el = picture(word);
      el.classList.add('piled');
      return el;
    },
    land: (bin, word) => bin.el.querySelector('.box-got')!.append(h('span', { text: word.glyph })),
    async opening(views, keys) {
      for (const [i, view] of views.entries()) {
        if (s.left()) return;
        replay(view.el, 'say');
        await heard(saySound(keys[i]!), 650);
      }
    },
    served: (word) => void sayWord(word),
    lifted: () => pickUp(),
    async landed(word, first, pressed) {
      drop();
      if (first || pressed) await saySound(binOf(word, bins));
    },
    missed: () => bump(),
    helped: (word) => void sayWord(word),
    tapped(word, el) {
      replay(el, 'site-sort-wiggle');
      void sayWord(word);
    },
    nudged: (word, n) => {
      if (n > 1) void sayWord(word);
    },
    hush,
    async finish(views) {
      tune();
      for (const view of views) view.el.classList.add('dance');
      await wait(1100);
    },
    card(round) {
      const sound = round.bins[Math.floor(Math.random() * round.bins.length)]!;
      const word = exampleOf(sound);
      return {
        tapped: () => void saySound(sound),
        art: h('span', { class: 'card-art' }, face(sound)),
        text: `These two letters say one sound, as in “${word.word}” ${word.glyph}. What else could go in this box?`,
      };
    },
  });
}
