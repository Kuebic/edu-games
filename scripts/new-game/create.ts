import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { discoverGames } from '../../src/catalog/discover.ts';
import { parseEntry } from '../../src/catalog/entry.ts';

/** Writes a new, playable Game. The build and Hub pick it up once game.json is in place. */
export function createGame(gamesDir: string, args: readonly string[]): string {
  const [slug, mode] = args;
  if (args.length !== 2 || !slug || (mode !== '--practice' && mode !== '--levels')) {
    throw new Error('Usage: npm run new-game <slug> -- --practice (or --levels)');
  }

  const name = slug.replace(/(^|-)[a-z]/g, (part) => part.toUpperCase()).replaceAll('-', ' ');
  const entry = { name, category: 'math', tile: 'icon.svg', shelf: 'hidden', added: new Date().toISOString().slice(0, 10) };
  // Validate the Slug with the Catalog before using it in any path, HTML or code.
  parseEntry(slug, entry);
  if (discoverGames(gamesDir).some((g) => g.name === name)) throw new Error(`A Game named "${name}" already exists.`);

  const template = (file: string) =>
    readFileSync(new URL(`./${file}.tpl`, import.meta.url), 'utf8')
      .replaceAll('{{slug}}', slug)
      .replaceAll('{{name}}', name);
  const files = {
    'README.md': template('README.md'),
    'CONTEXT.md': template('CONTEXT.md'),
    'index.html': template('index.html'),
    'public/icon.svg': template('icon.svg'),
    'src/main.ts': template(mode === '--practice' ? 'practice.ts' : 'levels.ts'),
    'src/play.ts': template('play.ts'),
    'src/play.test.ts': template('play.test.ts'),
    'src/style.css': template('style.css'),
    'game.json': JSON.stringify(entry, null, 2) + '\n',
  };

  const dir = join(gamesDir, slug);
  // Non-recursive: even an empty existing folder belongs to someone else.
  mkdirSync(dir);
  mkdirSync(join(dir, 'public'));
  mkdirSync(join(dir, 'src'));
  for (const [file, source] of Object.entries(files)) writeFileSync(join(dir, file), source, { flag: 'wx' });
  return slug;
}
