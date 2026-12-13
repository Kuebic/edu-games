// Every page on the site has the same head. A copied index.html that still names the
// Game it came from, or a page missing a tag, fails here with the file named.
// Pages stay hand-written rather than generated from game.json: a template would hide
// about as much as it adds, and a Game needing one extra tag would fork it anyway.
// Extra tags are fine; only a second copy of a required tag, or a manifest, fails.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { discoverGames } from './discover.ts';

const root = new URL('../../', import.meta.url);
const VIEWPORT = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

type Tag = { name: string; attrs: Record<string, string | undefined> };

/** Reads tags and their double-quoted attributes. A single-quoted attribute reads as missing. */
function readPage(html: string) {
  const tags: Tag[] = [...html.matchAll(/<([a-z]+)\b([^>]*)>/g)].map(([, name, rest]) => ({
    name: name!,
    attrs: Object.fromEntries([...rest!.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? ''])),
  }));
  const meta = (name: string) =>
    tags.filter((t) => t.name === 'meta' && t.attrs.name === name).map((t) => t.attrs.content);
  const link = (rel: string) => tags.filter((t) => t.name === 'link' && t.attrs.rel === rel).map((t) => t.attrs.href);
  return {
    lang: tags.find((t) => t.name === 'html')?.attrs.lang,
    charset: tags.some((t) => t.name === 'meta' && t.attrs.charset?.toLowerCase() === 'utf-8'),
    title: /<title>([^<]*)<\/title>/.exec(html)?.[1],
    meta,
    link,
    scripts: tags.filter((t) => t.name === 'script').map((t) => t.attrs.src),
    hasApp: tags.some((t) => t.name === 'div' && t.attrs.id === 'app'),
  };
}

/** A root-relative href is a file in the Game's public/ (/<slug>/…) or in the site's public/. */
const fileFor = (href: string, slug?: string) =>
  slug && href.startsWith(`/${slug}/`)
    ? new URL(`games/${slug}/public/${href.slice(slug.length + 2)}`, root)
    : new URL(`public${href}`, root);

const pages = [
  { file: 'index.html', name: 'Game Shelf', icon: '/icon.svg', script: '/src/hub/main.ts', slug: undefined },
  ...discoverGames(fileURLToPath(new URL('games/', root))).map((g) => ({
    file: `games/${g.slug}/index.html`,
    name: g.name,
    icon: `/${g.slug}/${g.tile}`,
    script: `/games/${g.slug}/src/main.ts`,
    slug: g.slug,
  })),
];

const loadedPages = pages.map((p) => {
  const html = readFileSync(new URL(p.file, root), 'utf8');
  return { ...p, html, page: readPage(html) };
});

it('each page has its own title, description and theme colour', () => {
  const seen = new Map<string, string>();
  for (const { file, name, page } of loadedPages) {
    expect.soft(page.title, file).toBe(name);
    expect.soft(page.meta('apple-mobile-web-app-title'), file).toEqual([name]);
    expect.soft(page.meta('theme-color'), file).toEqual([expect.stringMatching(/^#[0-9a-f]{6}$/)]);
    const descriptions = page.meta('description');
    expect.soft(descriptions, file).toEqual([expect.stringMatching(/\S{3}/)]);
    const [description] = descriptions;
    if (description) {
      expect.soft(seen.get(description), `${file}: duplicate description`).toBeUndefined();
      seen.set(description, file);
    }
  }
});

it('every page has the site head and its own entry script, leaving the manifest to the build', () => {
  for (const { file, page, script } of loadedPages) {
    expect.soft(page.lang, file).toBe('en');
    expect.soft(page.charset, file).toBe(true);
    expect.soft(page.meta('viewport'), file).toEqual([VIEWPORT]);
    expect.soft(page.meta('apple-mobile-web-app-capable'), file).toEqual(['yes']);
    expect.soft(page.link('manifest'), file).toEqual([]);
    expect.soft(page.scripts, file).toEqual([script]);
    expect.soft(page.hasApp, file).toBe(true);
  }
});

// Anything else a Game uses is imported from src/assets/ (ADR 0005).
it('pages link their own icons and only published files', () => {
  for (const { file, page, html, icon, slug, script } of loadedPages) {
    expect.soft(page.link('icon'), file).toEqual([icon]);
    expect.soft(page.link('apple-touch-icon'), file).toEqual([expect.stringMatching(/^\//)]);
    for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (url === script) continue;
      const own = !!slug && url!.startsWith(`/${slug}/`);
      const site = /^\/[^/]+$/.test(url!);
      expect.soft((own || site) && existsSync(fileFor(url!, slug)), `${file}: ${url}`).toBe(true);
    }
  }
});
