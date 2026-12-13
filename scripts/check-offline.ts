// Release check: serve the actual build via local Wrangler, then exercise a two-version
// upgrade on a throwaway Shelf. No cloud credentials, edits to dist/ or fixed ports.
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { chromium, type Page } from 'playwright';
import { build } from 'vite';
import { unstable_dev } from 'wrangler';
import { discoverGames, filesIn } from '../src/catalog/discover.ts';
import { isBuilt } from '../src/catalog/entry.ts';
import { createGame } from './new-game/create.ts';

const serve = (root: string, port = 0) => unstable_dev('', {
  config: resolve(root, 'wrangler.jsonc'), local: true, port, logLevel: 'error',
  experimental: { disableExperimentalWarning: true },
});

async function installed(page: Page) {
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
}

async function offlinePage(page: Page, path: string, title: string) {
  const response = await page.goto(path);
  assert(response?.ok() && response.fromServiceWorker(), `Not served offline: ${path}`);
  assert.equal(await page.title(), title, path);
  await page.locator('#app > *').first().waitFor();
}

async function checkCorner(page: Page, status: string, buildId: string) {
  await page.bringToFront();
  await page.getByRole('button', { name: 'Grown-ups: press and hold' }).focus();
  await page.keyboard.down('Enter');
  await page.locator(`.site-offline[data-status="${status}"]`).waitFor();
  await page.keyboard.up('Enter');
  assert.equal(await page.locator('.site-build').textContent(), 'Build ' + buildId);
  await page.getByLabel('Close', { exact: true }).click();
}

async function checkRelease(page: Page) {
  const games = discoverGames('games');
  const published = games.filter(isBuilt);
  await page.goto('/');
  await installed(page);
  const urls = await page.evaluate(async () => {
    const names = await caches.keys();
    const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return requests.flat().map((request) => decodeURIComponent(new URL(request.url).pathname.slice(1)));
  });
  // Worker scripts are installed by the browser itself. Everything else a page can
  // request must be available, including file types nobody has used before.
  const files = filesIn('dist').map((file) => relative('dist', file).split(sep).join('/'))
    .filter((file) => !/^(?:_headers|_redirects|sw\.js|update-at-hub\.js|workbox-[\w-]+\.js)$|\.map$/.test(file));
  assert.deepEqual([...new Set(urls)].sort(), files.sort(), 'Precache and published files differ');
  const bytes = files.reduce((n, file) => n + statSync(join('dist', file)).size, 0);
  const mib = bytes / 1024 ** 2;
  const growth = Math.round((bytes - 4_259_228) / 1024); // The first 15-Game release check.
  const summary = `Offline install: ${files.length} files, ${mib.toFixed(2)} MiB (${growth >= 0 ? '+' : ''}${growth} KiB vs baseline; soft budget: 5 MiB).`;
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  if (mib > 5) console.warn('::warning::' + summary);

  for (const game of games.filter((g) => !isBuilt(g))) {
    assert.equal((await page.request.get(`/${game.slug}/`)).status(), 404, game.slug);
    assert(!files.some((file) => file.startsWith(game.slug + '/')), game.slug);
  }
  await page.context().setOffline(true);
  await offlinePage(page, '/', 'Game Shelf');
  const tiles = await page.locator('a.tile').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  assert.deepEqual(tiles.sort(), games.filter((g) => g.shelf === 'on').map((g) => `/${g.slug}/`).sort());
  for (const game of published) await offlinePage(page, `/${game.slug}/`, game.name);
  console.log(`Hub and ${published.length} Games opened offline.`);
}

async function checkUpdate(page: Page, root: string) {
  // Include all three shelf statuses even when every real Game is On.
  for (const file of ['vite.config.ts', 'wrangler.jsonc', 'index.html', 'package.json', 'src', 'public']) {
    cpSync(file, join(root, file), { recursive: true });
  }
  symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'junction');
  const games = join(root, 'games');
  mkdirSync(games);
  createGame(games, ['practice', '--practice']);
  createGame(games, ['levels', '--levels']);
  createGame(games, ['retired', '--levels']);
  for (const { slug, ...entry } of discoverGames(games)) {
    entry.shelf = slug === 'levels' ? 'on' : slug === 'practice' ? 'hidden' : 'off';
    writeFileSync(join(games, slug, 'game.json'), JSON.stringify(entry));
  }
  const bundle = (id: string) => build({
    root, logLevel: 'error', define: { 'import.meta.env.VITE_BUILD_ID': JSON.stringify(id) },
  });
  await bundle('first');
  let server = await serve(root);
  try {
    const base = `http://${server.address}:${server.port}`;
    await page.goto(base + '/practice/');
    await installed(page);
    assert.equal((await page.request.get(base + '/retired/')).status(), 404);
    const hub = await page.context().newPage();
    await page.context().setOffline(true);
    await offlinePage(hub, base + '/', 'Game Shelf');
    assert.deepEqual(await hub.locator('a.tile').allTextContents(), ['Levels']);
    await offlinePage(page, base + '/practice/', 'Practice');
    await page.locator('.site-item').first().click();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.locator('.star').first().click();
    await page.context().setOffline(false);

    const port = server.port;
    await server.stop();
    await bundle('second');
    server = await serve(root, port);
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
    // Even a fresh Hub visit in another tab must leave this round alone.
    await hub.reload();
    await hub.locator('.tile').waitFor();
    await checkCorner(page, 'updating', 'first');
    assert.equal(await page.locator('.star:disabled').count(), 1);
    await page.getByLabel('Back', { exact: true }).click();
    await Promise.all([hub.waitForEvent('load'), page.getByLabel('All games').click()]);
    await hub.waitForFunction(async () => !(await navigator.serviceWorker.ready).waiting);
    await page.context().setOffline(true);
    await offlinePage(page, base + '/practice/', 'Practice');
    assert.equal(await page.locator('.site-item').first().getAttribute('aria-pressed'), 'false');
    await checkCorner(page, 'ready', 'second');
    await offlinePage(page, base + '/levels/', 'Levels');
    await page.locator('.site-group').first().click();
    await page.locator('.site-level').first().click();
    await page.locator('.star').click();
    await page.locator('.site-next').waitFor();
    console.log('Two-tab update, saved progress, diagnostics and both starters passed.');
  } finally {
    await server.stop();
  }
}

const browser = await chromium.launch();
const temp = mkdtempSync(join(tmpdir(), 'shelf-release-'));
try {
  const errors: string[] = [];
  const server = await serve('.');
  try {
    const page = await browser.newPage({ baseURL: `http://${server.address}:${server.port}`, viewport: { width: 390, height: 844 }, hasTouch: true });
    page.on('pageerror', (error) => errors.push(error.message));
    await checkRelease(page);
    await page.close();
  } finally {
    await server.stop();
  }
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
  context.setDefaultTimeout(15000);
  await checkUpdate(await context.newPage(), temp);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  rmSync(temp, { recursive: true, force: true });
}
