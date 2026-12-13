import { startGame } from '@shared/shell';
import { grownUpCorner } from '@shared/grownup';
import { showLevelSelect } from '@shared/level-select';
import { openProgress } from '@shared/progress';
import { gameScreens } from '@shared/screens';
import { playScreen } from './play';
import './style.css';

const { root, storage } = startGame('{{slug}}');
const { show, redraw } = gameScreens(root);
const progress = openProgress(storage, { key: 'v1', sizes: [5] });
const corner = grownUpCorner(root, progress, { closed: redraw, note: 'Tap the stars and count aloud together.' });

function select(group?: number): void {
  show(() => showLevelSelect(root, {
    title: '{{name}}',
    groups: () => [{ name: 'Stars', colour: '#365a9c', badge: () => '⭐', levels: progress.marks(0) }],
    everyLevelOpen: () => progress.settings.everyLevelOpen,
    tools: () => [corner.gear()],
    play,
  }, group));
}

function play(group: number, level: number): void {
  show(() => playScreen(root, level + 1, {
    corner,
    back: () => select(group),
    finish: () => progress.finish(group, level),
    next() {
      const after = progress.after(group, level);
      if (after) play(after.group, after.level);
      else select(group);
    },
  }));
}

select();
