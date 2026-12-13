// Practice's Rounds, on the site's filling screen (@shared/fill): the Scope's phrases of the alphabet as
// rows, some letters missing, and the missing letters as Tiles underneath, or as lit keys on a keyboard.
// The next Gap glows and the child taps its letter. A tapped Tile says its letter's name and nothing else
// speaks (ADR 0003). When the rows are full every letter lights up in turn with a rising note, then the
// site's cheer, a card for the grown-up, and Next. A Round with no Miss climbs a Rung. Until Back.

import { fillRounds } from '@shared/fill';
import { letterArt, prepareNames, type Letter } from '@shared/letters';
import { playStage, replay, wait, type Card } from '@shared/sort';
import type { App } from '../app';
import { afterRound, askAbout, cueFor, rounds, RUNGS, show, type Case, type Round } from '../rows';
import { bump, click, hushNames, ping, say } from '../sounds';
import { wayNow } from './practice';

/** Between one letter lighting up and the next, as the finished rows are read off. */
const READ_MS = 70;

/** A letter's face: in a Slot, on a Tile, on a key. */
function face(letter: Letter, kase: Case): HTMLElement {
  const el = document.createElement('span');
  el.className = 'face';
  el.dataset.letter = letter;
  el.innerHTML = letterArt(show(letter, kase));
  return el;
}

/**
 * The grown-up's card: the letter beside one of the Round's Gaps, an empty place where the Gap's letter
 * goes, and the question to ask. The answer isn't on it. A tap on the picture says the letter shown.
 */
function card(round: Round, kase: Case): Card {
  const letter = round.gaps[Math.floor(Math.random() * round.gaps.length)]!;
  const { cue, after } = cueFor(letter);
  const art = document.createElement('span');
  art.className = 'card-art';
  art.innerHTML =
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    `<text class="site-letter" x="${after ? 29 : 71}" y="67" text-anchor="middle">${show(cue, kase)}</text>` +
    `<rect class="card-gap" x="${after ? 54 : 12}" y="30" width="34" height="44" rx="8"/>` +
    '</svg>';
  return { art, text: askAbout(letter, kase), tapped: () => void say(cue) };
}

/** The Rung it's on, as a row of dots for a grown-up's eye: it moves by itself, and this is where it shows. */
function rungDots(): { el: HTMLElement; show(rung: number, moved: boolean): void } {
  const el = document.createElement('div');
  el.className = 'rung-dots';
  el.setAttribute('role', 'img');
  for (let i = 0; i < RUNGS; i++) el.append(document.createElement('i'));
  return {
    el,
    show(rung, moved) {
      el.setAttribute('aria-label', `Step ${rung + 1} of ${RUNGS}`);
      [...el.children].forEach((dot, i) => dot.classList.toggle('on', i <= rung));
      if (moved) replay(el, 'moved');
    },
  };
}

export function playScreen(app: App): () => void {
  const { progress } = app;
  const kase = progress.game.case;
  const picks = progress.game[kase];
  const dots = rungDots();
  const s = playStage(app.root, {
    className: `case-${kase}`,
    back: () => app.start(),
    tools: [app.corner.gear()],
    middle: dots.el,
    confetti: { glyphs: ['🔤', '✨', '⭐'] },
    sparkles: ['✨', '💛', '⭐'],
  });
  const nextRound = rounds(picks.letters);
  let round: Round;
  /** Rounds with no Miss in a row on this Rung, since Play. */
  let clean = 0;
  let shownRung: number | undefined;

  return fillRounds<Letter>(s, {
    next() {
      round = nextRound(picks.rung, wayNow(app, kase));
      prepareNames(round.tiles);
      dots.show(picks.rung, shownRung !== undefined && shownRung !== picks.rung);
      shownRung = picks.rung;
      s.stage.classList.toggle('way-keys', Boolean(round.seats));
      return round;
    },
    face: (letter) => face(letter, kase),
    tapped: (letter) => void say(letter),
    placed: () => click(),
    missed: () => bump(),
    hush: hushNames,
    async finish(result) {
      ({ rung: picks.rung, clean } = afterRound(picks.rung, clean, result, round.gaps.length));
      progress.save();
      const slots = [...s.stage.querySelectorAll<HTMLElement>('.site-fill-slot')];
      slots.forEach((slot, i) => {
        slot.style.setProperty('--read', `${i * READ_MS}ms`);
        slot.classList.add('read');
        const letter = slot.querySelector<HTMLElement>('.face')?.dataset.letter;
        if (letter) ping(letter, (i * READ_MS) / 1000);
      });
      await wait(slots.length * READ_MS + 500);
    },
    card: () => card(round, kase),
  });
}
