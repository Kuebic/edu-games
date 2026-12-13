---
status: accepted
---

# Switch versions at the Hub, not in a Round

One service worker still covers the whole Shelf (ADR 0002). Reloading every page on activation used to take a child out of play. Just suppressing the reload isn't enough: activation also replaces the caches, and a Game in another tab might still need a clip or puzzle from the old build.

Workbox installs the new files in the background and waits. The shell registers the worker directly so the registration helper never reloads a Game. The Hub asks a waiting worker to activate on install, arrival or refocus. The worker checks **all** open windows first. If any is still in a Game, the update waits for another Hub visit or for all tabs to close. Only a previously controlled Hub reloads when its controller changes. The first install requires neither a prompt nor a reload.

The Grown-up Corner reports installation state and the build being played. It also shows when progress is unavailable or a write failed. The session stays playable, and retry writes the current progress, not a stale copy from the failed write. No diagnostics or Saved progress are sent to a server.

The precache covers published files by default, including new asset extensions. The browser manages the worker scripts; Cloudflare directives and source maps aren't play assets. The release check compares files to the actual installed cache, opens the site offline and tests two versions of a scratch Shelf with a Round and a Hub in separate tabs.
