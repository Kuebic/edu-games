// What the three screens draw the same: a Tile's face, a picture on its card, and the stage. Every Tile is
// drawn in the site's letter font (@shared/letters), a Sound's two letters close together on one Tile, so a
// child sees them as one thing.

import { playStage, type PlayStage } from '@shared/sort';
import type { App } from '../app';
import { h } from '../dom';
import type { Tile, Word } from '../words';

/** A Tile's face: on a card, on a box, in a sound box, on the Tray. */
export function face(tile: Tile): HTMLElement {
  const el = h('span', {
    class: tile.length > 1 ? 'face two' : 'face',
    html: `<svg viewBox="0 0 100 100" aria-hidden="true"><text class="site-letter" x="50" y="67" text-anchor="middle">${tile}</text></svg>`,
  });
  el.dataset.tile = tile;
  return el;
}

/** A Sound on its card: the Thing Find moves. */
export function soundCard(tile: Tile): HTMLElement {
  const el = h('button', { class: 'card', label: tile.split('').join(' ') }, face(tile));
  el.dataset.tile = tile;
  return el;
}

/** A Word's picture on its card: the Thing Sort moves. */
export function picture(word: Word, tag: 'div' | 'button' = 'div'): HTMLElement {
  const el = h(tag, { class: 'card pic', label: word.word }, h('span', { class: 'glyph', text: word.glyph }));
  el.dataset.word = word.word;
  return el;
}

/** The play screen for a Way. */
export function makeStage(app: App, way: string): PlayStage {
  return playStage(app.root, {
    className: `way-${way}`,
    back: () => app.start(),
    tools: [app.corner.gear()],
    confetti: { glyphs: ['🔊', '✨', '⭐'] },
    sparkles: ['✨', '🧡', '⭐'],
  });
}
