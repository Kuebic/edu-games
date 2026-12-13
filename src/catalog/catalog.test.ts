// The contract every Game folder keeps. A copied folder that still points at the
// Game it came from fails here, with the folder named.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GAMES } from './catalog.ts';
import { discoverGames, filesIn } from './discover.ts';
import { parseEntry } from './entry.ts';

const gamesDir = new URL('../../games/', import.meta.url);
const inGames = (path: string) => new URL(path, gamesDir);
const folders = readdirSync(gamesDir, { withFileTypes: true })
  .filter((dir) => dir.isDirectory())
  .map((dir) => dir.name);

/** A module's first import statement. Imports run in order, and so does the CSS they bring in. */
const firstImport = (code: string) => /^import\b[^;]*;/m.exec(code)?.[0];

const entry = { name: 'X', category: 'logic', tile: 'icon.svg', shelf: 'on', added: '2026-01-01' };

const gameData = GAMES.map((game) => {
  const dir = join(fileURLToPath(gamesDir), game.slug);
  const code = filesIn(join(dir, 'src')).filter((f) => /\.(ts|css)$/.test(f) && !f.endsWith('.test.ts'));
  const files = code.map((f) => ({ path: f, rel: relative(dir, f), text: readFileSync(f, 'utf8') }));
  return {
    game,
    dir,
    file: (path: string) => inGames(`${game.slug}/${path}`),
    files,
    scripts: files.filter((f) => f.path.endsWith('.ts')),
    styles: files.filter((f) => f.path.endsWith('.css')),
    main: files.find((f) => f.path === join(dir, 'src/main.ts'))?.text ?? '',
  };
});

describe('Catalog', () => {
  it('every Game folder has a game.json, Hub and build agree on order, and names are unique', () => {
    const missing = folders.filter((slug) => {
      const holdsGame = existsSync(inGames(`${slug}/src`)) || existsSync(inGames(`${slug}/index.html`));
      return holdsGame && !existsSync(inGames(`${slug}/game.json`));
    });
    expect(missing).toEqual([]);
    expect(GAMES.map((g) => g.slug)).toEqual(discoverGames(fileURLToPath(gamesDir)).map((g) => g.slug));
    const names = GAMES.map((g) => g.name);
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  // ADR 0005: code imports its files from src/assets/, so the build hashes them and
  // fails if one is missing. Only the Tile and the page's icons need a fixed address.
  it('every Game has its Tile, README, relative asset paths, valid CSS url()s, and clean public/', () => {
    const sitePath = new RegExp(`(?<![\\w-])(${folders.join('|')})/|url\\(\\s*['"]?/|['"\`]/[\\w$.]|BASE_URL`);
    const issues: string[] = [];
    for (const { game, dir, file, files, styles } of gameData) {
      if (!existsSync(file(`public/${game.tile}`))) issues.push(`${game.slug}: missing public/${game.tile}`);
      if (!existsSync(file('README.md'))) {
        issues.push(`${game.slug}: missing README.md`);
      } else if (readFileSync(file('README.md'), 'utf8').split('\n')[0] !== `# ${game.name}`) {
        issues.push(`${game.slug}: README.md first line must be "# ${game.name}"`);
      }
      for (const f of files) {
        if (sitePath.test(f.text)) issues.push(`${game.slug}/${f.rel}: uses a site path`);
      }
      for (const f of styles) {
        for (const [, url] of f.text.matchAll(/url\(\s*['"]?([^'")]+)/g)) {
          if (url!.startsWith('data:')) continue;
          if (!existsSync(join(dirname(f.path), url!))) issues.push(`${game.slug}/${f.rel}: missing url(${url})`);
        }
      }
      const own = `/${game.slug}/`;
      const linked = [...readFileSync(join(dir, 'index.html'), 'utf8').matchAll(/(?:href|src)="([^"]+)"/g)]
        .map(([, url]) => url!)
        .filter((url) => url.startsWith(own))
        .map((url) => url.slice(own.length));
      const allowed = new Set([game.tile, ...linked]);
      for (const f of filesIn(join(dir, 'public'))) {
        const name = relative(join(dir, 'public'), f);
        if (!allowed.has(name)) issues.push(`${game.slug}: unlinked public/${name}`);
      }
    }
    expect(issues).toEqual([]);
  });

  // ADR 0006: every page starts through the shell, imported first, and saves/registers offline only through it.
  it('every Game and the Hub start through the shell, imported first, and save/register offline only through it', () => {
    const issues: string[] = [];
    for (const { game, scripts, main } of gameData) {
      if (!new RegExp(`startGame\\('${game.slug}'[,)]`).test(main)) issues.push(`${game.slug}: main.ts must call startGame('${game.slug}')`);
      if (!/['"]@shared\/shell['"]/.test(firstImport(main) ?? '')) issues.push(`${game.slug}: main.ts must import @shared/shell first`);
      for (const f of scripts) {
        if (/\blocalStorage\b|@shared\/pwa|virtual:pwa-register|\bserviceWorker\b/.test(f.text)) issues.push(`${game.slug}/${f.rel}: touches localStorage or pwa directly`);
      }
    }
    const hub = readFileSync(new URL('../hub/main.ts', import.meta.url), 'utf8');
    if (!/\bstartPage\(\)/.test(hub)) issues.push('hub/main.ts: must call startPage()');
    if (!/['"](@shared|\.\.\/shared)\/shell['"]/.test(firstImport(hub) ?? '')) issues.push('hub/main.ts: must import shell first');
    expect(issues).toEqual([]);
  });

  // ADR 0010 and 0011: Voice and Sound go only through the site modules, and any Voice user unlocks it.
  it('every Game uses only the site Voice (unlocked when imported) and Sound', () => {
    const issues: string[] = [];
    for (const { game, scripts } of gameData) {
      const speaks = scripts.some((f) => /@shared\/voice/.test(f.text));
      const unlocks = scripts.some((f) => /\bunlockVoice\b/.test(f.text.replace(/^import\b[^;]*;/gm, '')));
      if (unlocks !== speaks) issues.push(`${game.slug}: unlockVoice (${unlocks}) must match @shared/voice import (${speaks})`);
      for (const f of scripts) {
        if (/(^|\/)speech\.ts$/.test(f.rel) || /\bspeechSynthesis\b|\bSpeechSynthesisUtterance\b/.test(f.text)) {
          issues.push(`${game.slug}/${f.rel}: bypasses @shared/voice`);
        }
        if (/\bAudioContext\b|\bdecodeAudioData\b|\bvibrate\b/.test(f.text)) {
          issues.push(`${game.slug}/${f.rel}: bypasses @shared/sound`);
        }
      }
    }
    expect(issues).toEqual([]);
  });

  // ADR 0012 and 0013: one Saved progress opened once, and one Grown-up Corner.
  it('every Game opens Saved progress once and has the one Grown-up Corner', () => {
    const issues: string[] = [];
    for (const { game, scripts } of gameData) {
      const opens = scripts.flatMap((f) => f.text.match(/\bopenProgress\(/g) ?? []).length;
      if (opens !== 1) issues.push(`${game.slug}: expected 1 openProgress(), got ${opens}`);
      const corners = scripts.flatMap((f) => f.text.match(/\bgrownUpCorner\(/g) ?? []).length;
      if (corners !== 1) issues.push(`${game.slug}: expected 1 grownUpCorner(), got ${corners}`);
      for (const f of scripts) {
        if (/\bstorage\.(read|write)\(/.test(f.text)) issues.push(`${game.slug}/${f.rel}: touches storage.read/write directly`);
        if (/['"]dialog['"]|\bholdToActivate\([^,]+,\s*3000\b/.test(f.text)) issues.push(`${game.slug}/${f.rel}: draws its own dialog or hold-to-open`);
      }
    }
    expect(issues).toEqual([]);
  });

  // ADR 0016, 0017, 0018 and 0019: shared sorting/asking screens, pictures/Words, and letters.
  it('every Game uses the site sorting screen, pictures/Words, and letters', () => {
    const issues: string[] = [];
    for (const { game, scripts } of gameData) {
      for (const f of scripts) {
        if (/\b(?:function|const)\s+(?:binAt|bankAt|fingers|SEATS)\b|\bMISSES_BEFORE_HELP\s*=/.test(f.text)) {
          issues.push(`${game.slug}/${f.rel}: duplicates sorting/asking screen rules`);
        }
        if (/\b(?:function|const)\s+(?:GROUP_WORDS|COLOUR_THINGS)\b|import\.meta\.glob\([^)]*words/.test(f.text)) {
          issues.push(`${game.slug}/${f.rel}: duplicates site pictures/Words`);
        }
        if (/\bnew FontFace\(|import\.meta\.glob\([^)]*(?:names|font)\//.test(f.text)) {
          issues.push(`${game.slug}/${f.rel}: duplicates site letters/font`);
        }
      }
    }
    expect(issues).toEqual([]);
  });

  it('accepts a good entry', () => {
    expect(parseEntry('x', entry)).toEqual({ slug: 'x', ...entry });
  });

  it('rejects bad folder names, unknown fields, and invalid shelf, category or date', () => {
    expect(() => parseEntry('Bad Slug', entry)).toThrow(/games\/Bad Slug\/game.json: .*folder name/);
    expect(() => parseEntry('assets', entry)).toThrow(/folder name/);
    expect(() => parseEntry('x', { ...entry, icon: 'y' })).toThrow(/unknown field "icon"/);
    const { shelf: _, ...noShelf } = entry;
    expect(() => parseEntry('x', noShelf)).toThrow(/"shelf" must be on, hidden or off/);
    expect(() => parseEntry('x', { ...entry, shelf: 'shelved' })).toThrow(/shelf/);
    expect(() => parseEntry('x', { ...entry, category: 'art' })).toThrow(/category/);
    expect(() => parseEntry('x', { ...entry, added: 'today' })).toThrow(/added/);
  });
});
