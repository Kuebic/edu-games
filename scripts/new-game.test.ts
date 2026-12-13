import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { discoverGames } from '../src/catalog/discover.ts';
import { createGame } from './new-game/create.ts';

it('creates discoverable Hidden Games and rejects bad arguments or an occupied folder', () => {
  const games = mkdtempSync(join(tmpdir(), 'new-game-'));
  try {
    mkdirSync(join(games, 'mine'));
    for (const slug of ['mine', 'hub', 'assets', 'bad/slug', '../escape']) {
      expect(() => createGame(games, [slug, '--levels']), slug).toThrow();
    }
    expect(() => createGame(games, ['both', '--levels', '--practice'])).toThrow(/Usage/);
    expect(readdirSync(join(games, 'mine'))).toEqual([]);

    createGame(games, ['count-on', '--practice']);
    createGame(games, ['more', '--levels']);
    expect(discoverGames(games)).toMatchObject([
      { slug: 'count-on', name: 'Count On', shelf: 'hidden' },
      { slug: 'more', name: 'More', shelf: 'hidden' },
    ]);
    const main = (slug: string) => readFileSync(join(games, slug, 'src/main.ts'), 'utf8');
    expect(main('count-on')).toContain('showPractice(');
    expect(main('more')).toContain('showLevelSelect(');
  } finally {
    rmSync(games, { recursive: true, force: true });
  }
});
