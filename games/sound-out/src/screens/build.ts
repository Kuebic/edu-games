// Build, on the site's filling screen (@shared/fill): a picture at the top says its Word, and under it the
// Word's sound boxes, one for each sound, so a Sound's two letters share a box. The empty box glows and the
// child taps the Tile that goes in it; a tapped Tile says its sound. When the boxes are full each lights up
// and says its sound in turn, then the picture says the Word: sounded out, then blended. The site's cheer,
// a card for the grown-up, and Next. Until Back.

import { fillRounds } from '@shared/fill';
import { replay, wait } from '@shared/sort';
import type { App } from '../app';
import { h } from '../dom';
import { buildRounds, soundsOf, type BuildRound } from '../rounds';
import { bump, click, hush, prepareClips, saySound, sayWord } from '../sounds';
import type { Tile, Word } from '../words';
import { face, makeStage } from './stage';

/** The least a sound box stays lit as the Word is sounded out, and the gap before the next. */
const BOX_MS = 520;
const GAP_MS = 90;

export function buildScreen(app: App): () => void {
  const { game } = app.progress;
  const s = makeStage(app, 'build');
  const nextRound = buildRounds(game.words);
  let round: BuildRound;
  let prompt: HTMLElement | undefined;
  const heard = (said: Promise<void>, ms: number) => Promise.all([said, wait(ms)]).then(() => {});
  /** A Word sounded out and said, by ear alone: each sound, then the Word. A newer one stops an older one. */
  let saying = 0;
  async function again(word: Word): Promise<void> {
    const mine = ++saying;
    for (const tile of word.spell!) {
      await heard(saySound(tile), BOX_MS);
      if (s.left() || mine !== saying) return;
      await wait(GAP_MS);
    }
    await sayWord(word);
  }

  return fillRounds<Tile>(s, {
    next() {
      saying++;
      round = nextRound(game.rung);
      prepareClips([...round.word.spell!, ...round.tiles], [round.word]);
      return round;
    },
    face,
    prompt() {
      const { word } = round;
      const el = h('button', { class: 'prompt site-hear', label: word.word }, h('span', { class: 'glyph', text: word.glyph }));
      el.addEventListener('click', () => {
        replay(el, 'hop');
        void sayWord(word);
      });
      prompt = el;
      return el;
    },
    async opening() {
      if (prompt) replay(prompt, 'hop');
      await heard(sayWord(round.word), 700);
    },
    tapped: (tile) => void saySound(tile),
    placed: () => click(),
    missed: () => bump(),
    nudged(tile, n) {
      // First the Word again, then the sound the glowing box wants.
      if (n === 1) void sayWord(round.word);
      else void saySound(tile);
    },
    hush,
    async finish() {
      // The last Tile's own sound first.
      await wait(650);
      for (const slot of s.stage.querySelectorAll<HTMLElement>('.site-fill-slot')) {
        if (s.left()) return;
        const tile = slot.querySelector<HTMLElement>('.face')?.dataset.tile;
        slot.classList.add('read');
        await heard(tile ? saySound(tile) : Promise.resolve(), BOX_MS);
        slot.classList.remove('read');
        await wait(GAP_MS);
      }
      if (s.left()) return;
      s.stage.classList.add('blended');
      if (prompt) replay(prompt, 'hop');
      await heard(sayWord(round.word), 900);
      s.stage.classList.remove('blended');
    },
    card: () => ({
      // The boxes are under the card, so a tap on its picture sounds the Word out again.
      tapped: () => void again(round.word),
      art: h('span', { class: 'card-art pic' }, h('span', { class: 'glyph', text: round.word.glyph })),
      text: `“${round.word.word}” is ${soundsOf(round.word)}. Say each sound together, then the whole word.`,
    }),
  });
}
