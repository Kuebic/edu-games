import { startGame } from '@shared/shell';
import { grownUpCorner } from '@shared/grownup';
import { showPractice } from '@shared/practice';
import { openProgress } from '@shared/progress';
import { gameScreens } from '@shared/screens';
import { shuffle } from '@shared/sort';
import { playScreen } from './play';
import './style.css';

const { root, storage } = startGame('{{slug}}');
const { show, redraw } = gameScreens(root);
const items = ['1', '2', '3', '4', '5'];
const progress = openProgress(storage, {
  key: 'v1',
  sizes: [],
  game: {
    read(saved) {
      const scope = saved && typeof saved === 'object' && 'scope' in saved ? saved.scope : undefined;
      return { scope: Array.isArray(scope) ? items.filter((item) => scope.includes(item)) : [...items] };
    },
  },
});
const corner = grownUpCorner(root, progress, { levels: false, closed: redraw, note: 'Tap the stars and count aloud together.' });

function start(): void {
  show(() => showPractice(root, {
    title: '{{name}}',
    topics: [{
      name: 'Stars', colour: '#365a9c', badge: () => '⭐', items, columns: 5,
      ranges: [{ label: 'All', items }],
      ways: [{ id: 'tap', label: 'Tap each star', text: '👆 ⭐' }],
    }],
    topic: () => 0,
    chooseTopic: () => {},
    scope: () => progress.game.scope,
    setScope(_, picks) {
      progress.game.scope = [...picks];
      progress.save();
    },
    way: () => 'tap',
    chooseWay: () => {},
    tools: () => [corner.gear()],
    play() {
      let bag: string[] = [];
      function next(): void {
        if (!bag.length) bag = shuffle(progress.game.scope);
        show(() => playScreen(root, Number(bag.pop()), { corner, back: start, next }));
      }
      next();
    },
  }));
}

start();
