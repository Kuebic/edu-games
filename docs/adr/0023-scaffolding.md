---
status: accepted
---

# Start a Game from a playable example

`npm run new-game <slug> -- --practice` or `--levels` creates one Game folder (ADR 0003). Copying another Game also copied its assets, old Slug, tests and decisions. Instead, both starters count stars: one saves a Scope, the other saves Done Levels. They start Hidden on Math. The author edits the generated files like any other Game; nothing regenerates them at build time.

The command validates the Slug through the Catalog before using it as a path. `hub` is reserved because it names the Hub in the build's inputs. The command never reuses a folder, and writes `game.json` last so the dev server discovers a complete Game.

A Game still decides where Back and Next go. `gameScreens(root)` from `@shared/screens` handles only what the repeated screen wrappers did: leave the old screen before clearing the page, show the new one, and let the Grown-up Corner redraw the current view. Pass `closed: redraw` to the Corner and `show(() => …)` a function returning Practice, a level select, a cleanup function, or nothing. Closing the Corner during play doesn't restart a Round.
