// Practice's Rounds: Words builds, and Sounds plays in its saved Way. Until Back.

import type { App } from '../app';
import { buildScreen } from './build';
import { findScreen } from './find';
import { sortScreen } from './sort';

export function playScreen(app: App): () => void {
  const { game } = app.progress;
  if (game.topic === 'words') return buildScreen(app);
  return game.way === 'sort' ? sortScreen(app) : findScreen(app);
}
