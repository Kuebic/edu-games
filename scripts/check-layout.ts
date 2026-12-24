// Check real layout, including nested scrollers and controls covered by other
// elements. Playwright's click() alone would scroll an offscreen button into view.
import assert from 'node:assert/strict';
import { chromium, type Page } from 'playwright';
import { preview } from 'vite';
import { discoverGames } from '../src/catalog/discover.ts';
import { isBuilt } from '../src/catalog/entry.ts';

const sizes = [
  [320, 568], [360, 640], [412, 780], [412, 915],
  [568, 320], [640, 360], [844, 390], [768, 1024], [1280, 720],
] as const;

async function checkShelf(page: Page) {
  const session = await page.context().newCDPSession(page);
  let screens = 0;
  async function check(label: string) {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      const insets = width === 412 && height === 780 ? { top: 32, bottom: 24 }
        : width === 844 ? { left: 40, right: 40, bottom: 20 } : {};
      await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
      const problems = await page.evaluate(async (safe) => {
        await document.fonts.ready;
        // Give resize listeners and board ResizeObservers a chance to run.
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const root = document.querySelector<HTMLElement>('[role="dialog"]') ?? document.querySelector<HTMLElement>('#app')!;
        const issues: string[] = [];
        const doc = document.documentElement;
        if (doc.scrollWidth > innerWidth + 1 || doc.scrollHeight > innerHeight + 1) issues.push('page scrolls');
        for (const el of root.querySelectorAll<HTMLElement>('.tiles, .site-groups, .site-levels, .site-practice-body, .rp-program')) {
          if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) issues.push(el.className + ' scrolls');
        }
        const controls = 'a, button, input, summary, [role="button"]';
        const pieces = '.site-sort-thing, .site-fill-row, .rp-board, .snack, .sum, .track';
        for (const el of root.querySelectorAll<HTMLElement>(controls + ', ' + pieces)) {
          if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
          const box = el.getBoundingClientRect();
          const name = el.getAttribute('aria-label') || el.innerText || el.className;
          if (box.left < (safe.left ?? 0) - 1 || box.top < (safe.top ?? 0) - 1 ||
              box.right > innerWidth - (safe.right ?? 0) + 1 || box.bottom > innerHeight - (safe.bottom ?? 0) + 1) {
            issues.push(name + ' outside safe area');
          }
          if (!el.matches(controls)) continue;
          if (Math.min(box.width, box.height) < 24) issues.push(name + ' too small to tap');
          if (!el.matches(':disabled') && !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))) {
            issues.push(name + ' covered');
          }
        }
        return issues;
      }, insets);
      assert.deepEqual(problems, [], `${label} at ${width}×${height}: ${problems.join(', ')}`);
      if (label === 'missing-letters' && (width === 412 || width === 768)) {
        assert.equal(await page.locator('.site-way').count(), width === 412 ? 1 : 2, 'Keys should only appear with room for a keyboard');
      }
    }
    screens++;
  }

  async function open(path: string) {
    await page.goto(path);
    await page.locator('#app > *').first().waitFor();
    // Measure the resting positions, not the middle of a pop-in or a hop.
    await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
  }

  await open('/');
  await check('Hub');
  for (const { slug } of discoverGames('games').filter(isBuilt)) {
    await open(`/${slug}/`);
    if (await page.getByRole('dialog').count()) {
      await check(slug + ' first visit');
      await page.getByLabel('Close', { exact: true }).tap();
    }
    await check(slug);
    if (slug === 'my-letter') {
      await page.getByLabel('Letter board', { exact: true }).tap();
      await check(slug + ' Letter board');
      await page.getByLabel('Back', { exact: true }).tap();
    }
    const groups = page.locator('.site-group');
    if (await groups.count()) {
      // Exercise Big mazes' long program, not just the four slots in the tutorial.
      const group = slug === 'robot-path' ? page.getByRole('button', { name: /^Big mazes:/ }) : groups.first();
      await group.tap();
      await check(slug + ' levels');
      await page.locator('.site-level').first().tap();
    } else {
      const topics = page.locator('.site-topic');
      for (let i = 1; i < await topics.count(); i++) {
        await topics.nth(i).tap();
        await check(slug + ' topic ' + i);
      }
      // Rotate Sound Out while the opening prompt is still playing.
      if (slug === 'sound-out') await topics.first().tap();
      if (slug === 'missing-letters') {
        await page.locator('.site-rung').last().tap();
        const all = page.locator('.site-range').last();
        if (await all.getAttribute('aria-pressed') !== 'true') await all.tap();
      }
      await page.locator('.site-practice-play').tap();
    }
    await page.locator('.site-select, .site-practice').waitFor({ state: 'detached' });
    // These Games deal their first choices after the screen appears.
    if (slug === 'find-it' || slug === 'my-letter') await page.locator('.choice').first().waitFor();
    if (slug === 'snack-math') await page.locator('.snack').first().waitFor();
    await check(slug + ' play');
  }
  console.log(`Layout: ${screens} screens × ${sizes.length} viewports passed.`);
}

const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 0 } });
try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      baseURL: server.resolvedUrls!.local[0], hasTouch: true, isMobile: true, serviceWorkers: 'block',
    });
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await checkShelf(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
