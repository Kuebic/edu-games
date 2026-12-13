import { startGame } from '@shared/shell';
import { grownUpCorner } from '@shared/grownup';
import { gameScreens } from '@shared/screens';
import { unlockVoice } from '@shared/voice';
import './style.css';
import type { App } from './app';
import { h } from './dom';
import { loadProgress } from './progress';
import { playScreen } from './screens/play';
import { showSelect } from './screens/select';
import { stickersScreen } from './screens/stickers';

// Browsers only start the Voice after a touch.
const { root, storage } = startGame('snack-math', { unlock: unlockVoice });
const progress = loadProgress(storage);
const { show, redraw } = gameScreens(root);

const corner = grownUpCorner(root, progress, {
  voice: true,
  rows: () => [h('p', { text: `Stickers earned: ${progress.game.stickers.length}` })],
  note: 'Every stage is open on the stage list: + is adding, − is taking away and ± is both, up to 5 (one row of dots) or 10 (two rows). A stage’s four rounds open in order, and Next goes on to the next stage.',
  closed: redraw,
});

const app: App = {
  root,
  progress,
  stages: (stage) => show(() => showSelect(app, stage)),
  play: (stage, round) => show(() => playScreen(app, stage, round)),
  stickers: () => show(() => stickersScreen(app)),
  corner,
};

app.stages();
