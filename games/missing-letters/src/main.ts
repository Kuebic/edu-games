import { startGame } from '@shared/shell';
import { grownUpCorner } from '@shared/grownup';
import { loadLetters } from '@shared/letters';
import { gameScreens } from '@shared/screens';
import './style.css';
import type { App } from './app';
import { loadProgress } from './progress';
import { playScreen } from './screens/play';
import { showStart } from './screens/practice';

// No Voice: every word is a letter's recorded name, and the shell unlocks the Sound.
const { root, storage } = startGame('missing-letters');
const progress = loadProgress(storage);
void loadLetters();
const { show, redraw } = gameScreens(root);

const corner = grownUpCorner(root, progress, {
  levels: false,
  note:
    'The first screen is for you. This Game shows the alphabet with some letters missing, and your child puts each one back, left to right. ' +
    'ABC plays with capitals and abc with lowercase letters. Tap the letters that may go missing, or a Range: A–G, H–P and Q–Z are the lines of the ABC song. ' +
    'The row of numbers is how many letters are missing: 1, 2, 3, 4 or more, over half, and all of them. Start anywhere. Two Rounds in a row with no mistakes move up one by itself, and a Round with many mistakes, or where the Game had to fill a gap, moves down one; the dots at the top of the play screen show where it is. ' +
    'With Keys the letters to pick from sit where a keyboard has them. It starts at 4 missing letters and needs a wide screen, a tablet or bigger. ' +
    'Tap any letter in the rows to hear its name, and say along together up to the gap. The Game only ever says the name of a letter. Knowing the order is a small skill next to knowing the letters and their sounds; this is mostly good practice with lowercase letters and with pulling "L M N O P" apart. Your picks are kept for next time.',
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
