# Game Shelf

One phone-first site of gentle learning games for little kids, grouped on Shelves by Category: Math, Reading & Writing, Logic, Strategy. It's one Vite build deployed as one static-assets Cloudflare Worker. Install it once with "Add to Home Screen" and every Game works offline.

Each Game is one folder in [`games/`](./games), which the build finds on its own, with its own README, CONTEXT.md and, where it has them, ADRs. Site vocabulary is in [CONTEXT.md](./CONTEXT.md), site decisions in [docs/adr](./docs/adr), and the specs the larger changes were built from in [docs/specs](./docs/specs).

## Run

```sh
# Use the Node version in .nvmrc
npm ci
npx playwright install --only-shell chromium  # once for release checks, and after Playwright updates
npm run dev        # also serves on your LAN, so you can open it on a phone
npm test           # every Game's tests and the site's
npm run build      # typecheck, then the whole site into dist/
npm run check      # tests, build, and layout, offline and upgrade checks in Chromium
npm run game       # list each Game's tasks; run one with npm run game <slug> <task> [args]
```

## Add a Game

Start with one of these playable examples. Both count stars, start Hidden on Math and refuse to overwrite a folder.

```sh
npm run new-game missing-numbers -- --practice  # saved Scope, endless Rounds
npm run new-game shape-builder -- --levels      # one Group, five Levels
```

1. Customize the generated folder, or copy a similar Game. The folder name is the Slug. It's in the Game's address, `/<slug>/`, and names its Saved progress, so it never changes once the Game has been On.
2. Edit `game.json`: the name, the Category (one of `src/catalog/categories.ts`), the Tile picture (a file in the folder's `public/`), today's date as `added`, and `"shelf": "hidden"` until it's ready for a Tile. Tiles sit in the order their Games were added.
3. Fix `index.html`: the name in `<title>` and `apple-mobile-web-app-title`, a description of its own, the theme colour, the icons (the favicon is the Tile picture), and the script, which is `/games/<slug>/src/main.ts`.
4. Replace the rest with your Game, including the README (headed `# <name>`), CONTEXT.md and any ADRs. Its `src/main.ts` imports `startGame` from `@shared/shell` before anything else and starts with `startGame('<slug>')`. That loads the Shared look ahead of the Game's own CSS, registers offline, blocks pinch zoom and the long-press menu, and returns `#app` and the Game's `storage`. Pass `startGame('<slug>', { unlock: unlockVoice })` if it speaks. Open its Saved progress from that `storage` with `openProgress()` from `@shared/progress`, once, with a key like `v1`; the shell stores it as `<slug>:v1` and never throws (ADR 0006). A Game task goes in `scripts/<task>.ts`, with its helpers in `scripts/lib/`.
5. Use `gameScreens(root)` from `@shared/screens` to leave the old screen before opening another. Pass `closed: redraw` to the Corner and return a view or cleanup function from each `show(() => …)` (ADR 0023). Open it on the level select, or on Practice if it has no Levels, and draw the rest in the Shared look (ADRs 0007–0009, 0014):
   - A Game with no Levels, only Finds to go over (Find It), opens on `showPractice(root, game)` from `@shared/practice` instead: its Topics, each with its items, Ranges and Ways, the Topic, Scope and Way it saved in its slot, and a `play(topic)` callback. Back in play goes to Practice again. Its Grown-up Corner passes `levels: false`. The rest of this step is for Games with Levels.
   - Its first screen is `showLevelSelect(root, game)` from `@shared/level-select`. Split your Levels into Groups (your word for them: Pack, Chapter, World, Stage) and give it the title, each Group's name for screen readers, colour, badge picture and which of its Levels are done, and a `play(group, level)` callback. It draws the House button, the Group cards, the Level cards with their locks, and the one unlock rule in `@shared/unlock` (every Group open, its Levels in order), so your Game draws none of these. A Group with no Levels yet (My Letter's My words before there's a Name or a Word) is left off the list but keeps its number, and a Group's `labels` put words or letters on its Level cards in place of numbers, a long one shrinking to fit.
   - Header buttons go in its `tools`, and your own buttons under the cards in `underList` or `underGroup`. A Game with Sparkles marks them on its Levels, and one with an "Every level open" switch passes `everyLevelOpen`. A Game that says Round, not Level, passes its word as `levelWord` for screen readers.
   - Skins go through its `skins` seam: chips on the Group list, with `paintPage()` for the page colours. A Game without Skins leaves it out.
   - Back and "all levels" in play go to that Group's screen, `showLevelSelect(root, game, group)`, and Next goes where `nextLevel()` says: the next Level, then the next Group.
   - Use `site-screen` for screens, `site-bar` for headers, `site-tool` for header buttons and `site-next` for the Next button, and set colours with `--site-*` tokens in your CSS. Never restyle the level select's own classes. The house picture means only the Hub, so going back inside your Game is a back chevron, and a button to all levels shows a levels grid.
   - Saved progress, `@shared/progress`, keeps which Levels are done and have Sparkles, the Grown-up Corner's switches, and a slot for what only your Game saves. Give `openProgress()` your Groups' sizes, `sparkles: true` if you give them, a `game` reader for your slot, and a `legacy` reader if the Game shipped saves before. Its `marks(group)` are what the level select draws, `finish(group, level)` marks a Level done, and `after(group, level)` is where Next goes (ADR 0012).
   - Every noise goes through the Sound, `@shared/sound`: `clip(url)` for a file in `src/assets/`, `note()` for a synthesized note, `cheer()` for the site's jingle, `buzz()` for a vibration, and `audio()` for the context when your own recipe needs it. `setSoundEnabled()` is the Grown-up Corner's Sound switch. The shell unlocks it on every touch, so never make an `AudioContext` yourself. Preload just the current Round’s prompts with `clip(url).preload()`; other clips load when played (ADRs 0011 and 0022).
   - A Game that speaks uses the Voice, `@shared/voice`: `say()`, `hush()`, `setVoiceEnabled()` for the Grown-up Corner's Voice switch, and `canSpeak` to hide that switch and any speaker button where the browser can't speak. Call `unlockVoice()` from a touch, in the `unlock` you pass `startGame` or in the tap that starts play, or iOS never speaks. Never touch `speechSynthesis` yourself. Use `say(generic, { localText })` for names or other personal words: only an explicitly on-device Voice gets `localText` (ADRs 0010 and 0022).
   - The Grown-up Corner is `grownUpCorner(root, progress, spec)` from `@shared/grownup`, made once. Put its `gear()` in the level select's `tools` and your play header. Say `voice: true` if the Game speaks, add your own `rows` with `switchRow()`, `textRow()` and `choiceRow()`, a `note` in words, and in `closed` redraw the level select. It draws the Sound, Voice and Every level open switches and reset itself (ADR 0013).
6. Put sprites and sounds in `src/assets/`, and import them in TS (`import cheerUrl from './assets/sounds/cheer.ogg'`) or use a relative `url()` in CSS. The build hashes them into `assets/`. `public/` is only for the Tile picture and the icons `index.html` links, served at `/<slug>/<file>` (ADR 0005). The precache includes new file types automatically (ADR 0021).
7. Run `npm run check`. The Catalog, page and Shared look tests name anything the copy still gets wrong. When the Game is ready, turn it On.

## Turn a Game on or off

Each Game's `game.json` has a `"shelf"` status:

- `"on"`: a Tile on its Shelf.
- `"hidden"`: built, precached and playable at `/<slug>/`, but no Tile. Use it to try a new Game on a real phone, offline too, before children find it.
- `"off"`: not built or shipped. Its code is still type-checked and tested. To drop a Game for good, delete its folder; git keeps it.

Change the status and deploy. `npm run dev` serves every Game whatever its status, and its Hub shows Hidden and Off Games too, dimmed, with Off ones outlined. `npm run preview` and `npm run cf:dev` show what ships. A Game that goes Off keeps children's Saved progress on their phones, so turning it back On restores it.

## Release checks

GitHub Actions runs `npm run check` on pushes and pull requests. It doesn't deploy. Dependabot proposes tooling updates separately. Linux runners may need `npx playwright install --with-deps --only-shell chromium`.

On an existing build, `npm run check:layout` resizes the Hub, menus and a play screen in every published Game across phone, tablet and desktop sizes. It checks for scrolling menus and controls that are too small, covered or outside the safe area, including after rotation.

`npm run check:offline` compares the installed cache to the published files, opens the Hub and each published Game without a connection via local Wrangler and reports the size, warning above 5 MiB. It also builds both starters in a temporary folder to check On, Hidden and Off, an update with two tabs open, and Saved progress after the update.

On a phone, hold the gear for three seconds. Check **Ready offline** before disconnecting. The Grown-up Corner also shows the build ID (Git revision, or set `VITE_BUILD_ID` when building without Git) and any saving problem. After a failed write, free up space and use **Try saving again** before closing the Game.

The lockfile uses a scoped `glob` override for `workbox-build@7.4.1` because that version still requests the outdated v11 line. Recheck the override when updating Workbox; the installed-cache comparison exercises its file matching.

## Deploy

```sh
npx wrangler login   # once
npm run cf:dev       # build, then serve the way Cloudflare will
npm run deploy       # npm run check, then wrangler deploy (Worker: edu-games)
```

`public/_headers` caches the hashed bundles in `assets/` for a year; everything else revalidates so updates show up.

Updates download in the background. Return every open Game to the Hub or close its tab to switch versions. A device still on the previous auto-update implementation may need all site tabs and the installed app closed once.

### Roll back a release

Run `npx wrangler deployments list` and find the **version ID** of the last good deployment (not its deployment ID or Git revision). Run `npx wrangler rollback <version-id> --message "Reason for rollback"`, check the Worker and version before confirming, then list deployments again. Reconnect, return to the Hub and verify the expected build in the Corner, then open a Game offline. Rolling back the Worker does not undo changes to Saved progress on a device. Keep save readers backward compatible and fix the source before the next deployment.
