// npm run new-game <slug> -- --practice  (or --levels)
import { fileURLToPath } from 'node:url';
import { createGame } from './new-game/create.ts';

try {
  const slug = createGame(fileURLToPath(new URL('../games/', import.meta.url)), process.argv.slice(2));
  console.log(`Created games/${slug}/ (Hidden, Math). Open /${slug}/ with npm run dev. See games/${slug}/README.md to customize it.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
