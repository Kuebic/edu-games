import { startGame } from '@shared/shell';
import { grownUpCorner } from '@shared/grownup';
import { loadLetters } from '@shared/letters';
import { gameScreens } from '@shared/screens';
import './style.css';
import type { App } from './app';
import { loadProgress } from './progress';
import { playScreen } from './screens/play';
import { showStart } from './screens/practice';

// No Voice: every sound and Word is recorded, and the shell unlocks the Sound.
const { root, storage } = startGame('sound-out');
const progress = loadProgress(storage);
void loadLetters();
const { show, redraw } = gameScreens(root);

const corner = grownUpCorner(root, progress, {
  levels: false,
  note:
    'The first screen is for you. This Game teaches that two letters can say one sound: sh, ch, ee. It needs the sound on. ' +
    'Sounds comes first. 🔍 Find: the parrot says a sound and your child taps its letters; press the parrot to hear it again. 📦 Sort: each picture says its word and goes in the box whose sound is in it. Tap a picture to hear its word again, or the speaker on a box to hear its sound; the right box only lights up after about twenty seconds, so you have time to ask. ' +
    'Tap the sounds to practise, two at least. Start with two or three that sound nothing alike, such as sh and ee, and add one at a time. First are the ones taught first; Later are ai, oa, wh and ph. Sounds that are easy to mix up, like sh and ch, only share a Round when you pick nothing else. ' +
    '🧱 Words builds a word from its sounds, one box for each sound, so sh takes one box. “abc” is short words with no pairs, such as cat and sun; each sound adds its words. “1” leaves one box empty, “short words” leaves every box empty in words of up to three sounds, and “all words” adds longer ones like brush. Tap a sound that’s already in its box to hear it. When the word is built the Game says each sound, then the word; tap the picture on the card to hear that again. ' +
    'Say the sounds with your child, short and clean: “sh”, not “shuh”. This is early for three: if the pairs don’t stick yet, play Find with two sounds, or come back in a few months. Your picks are kept for next time.',
  closed: redraw,
});

const app: App = {
  root,
  progress,
  start: () => show(() => showStart(app)),
  play: () => show(() => playScreen(app)),
  corner,
};

app.start();
