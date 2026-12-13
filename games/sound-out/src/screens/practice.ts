// Sound Out's first screen, Practice (the site's ADR 0014): two Topics. Sounds has its two Ways, Find and
// Sort, and its Scope of Sounds; Words builds, with a Rung for how much of the word is missing and a Scope
// of plain words (abc) and each Sound's words. All saved in the Game's slot, and the gear.

import { showPractice, type PracticeGame, type PracticeTopic, type PracticeView } from '@shared/practice';
import type { App } from '../app';
import { TOPICS, type Topic } from '../progress';
import { isPick, PICKS, RUNGS, WAYS, type Way } from '../rounds';
import { isSound, RANGES, SOUNDS } from '../words';
import { saySound } from '../sounds';
import { soundsBadge, wordsBadge } from './icons';

/** Sounds is a warm orange; Words the Reading & Writing Shelf's violet. */
export const TOPIC_COLOURS: Readonly<Record<Topic, string>> = { sounds: '#e8662c', words: '#7a6cf0' };

const WAY_CHIPS: Readonly<Record<Way, { text: string; label: string }>> = {
  find: { text: '🔍 Find', label: 'Find: the parrot says a sound, tap its letters' },
  sort: { text: '📦 Sort', label: 'Sort: each picture into the box with its sound' },
};

function topics(app: App): PracticeTopic[] {
  const { game } = app.progress;
  return [
    {
      name: 'Sounds',
      colour: TOPIC_COLOURS.sounds,
      badge: () => soundsBadge,
      items: SOUNDS,
      ranges: [...RANGES.map((r) => ({ label: r.label, items: r.sounds })), { label: 'All', items: SOUNDS }],
      ways: WAYS.map((id) => ({ id, ...WAY_CHIPS[id] })),
      fewest: 2,
    },
    {
      name: 'Words',
      colour: TOPIC_COLOURS.words,
      badge: () => wordsBadge,
      items: PICKS,
      ranges: [...RANGES.map((r) => ({ label: r.label, items: r.sounds })), { label: 'All', items: PICKS }],
      ways: [{ id: 'build', text: '🧱 Build', label: 'Build: put the sounds of the word in its boxes' }],
      rungs: {
        title: 'Boxes to fill',
        chips: ['1', 'short words', 'all words'],
        labels: ['one sound missing', 'every sound missing, in short words', 'every sound missing, in long words too'],
        at: () => game.rung,
        choose(rung) {
          game.rung = Math.min(Math.max(rung, 0), RUNGS - 1);
          app.progress.save();
        },
      },
    },
  ];
}

/** Sound Out as Practice sees it. */
export function soundOutPractice(app: App): PracticeGame {
  const { game } = app.progress;
  const topicOf = (t: number): Topic => TOPICS[t] ?? 'sounds';
  return {
    title: 'Sound Out',
    topics: topics(app),
    topic: () => TOPICS.indexOf(game.topic),
    chooseTopic: (t) => {
      game.topic = topicOf(t);
      app.progress.save();
    },
    scope: (t) => (topicOf(t) === 'sounds' ? game.sounds : game.words),
    setScope: (t, items) => {
      const before: readonly string[] = topicOf(t) === 'sounds' ? game.sounds : game.words;
      if (topicOf(t) === 'sounds') game.sounds = items.filter(isSound);
      else game.words = items.filter(isPick);
      app.progress.save();
      // One Sound turned on says itself, so a grown-up knows which "oo" and which "th" the Game means.
      const added = items.filter((item) => !before.includes(item));
      if (added.length === 1 && isSound(added[0])) void saySound(added[0]);
    },
    way: (t) => (topicOf(t) === 'sounds' ? game.way : 'build'),
    chooseWay: (t, way) => {
      if (topicOf(t) !== 'sounds' || (way !== 'find' && way !== 'sort')) return;
      game.way = way;
      app.progress.save();
    },
    tools: () => [app.corner.gear()],
    play: () => app.play(),
  };
}

export function showStart(app: App): PracticeView {
  return showPractice(app.root, soundOutPractice(app));
}
