---
status: accepted
---

# Clips in one generated voice, kept in the Game

A phonics game is its sounds, and no free recording set has clean isolated sounds for the pairs and the letters, in one voice, with the 79 Words to match. The browser's speech can't say "shhh" at all. The user tried a generated voice, OpenAI's GPT Audio through OpenRouter, liked it, and asked for it. So `npm run game sound-out clips` asks that model for each Tile's sound and each Word, in the voice `alloy`, and builds MP3s as Mailbox's `names` task does.

The model is unreliable alone: it answers with silence, a letter's name, a neighbouring vowel or a hum. So the task measures each clip (level, length, gaps), has a second model listen and say what it heard, and asks again up to five times; `scripts/raw/report.json` lists what never passed. Three sounds it can't make by itself, short i, short u and r, are cut from the middle of Words it said well and stretched. The listener still doubts short i and short u, and a person should hear every clip before the Game goes on the Shelf ([credits](../credits.md)).

The Word clips live in this Game's folder, as `assets/said/`, and not with the site's Words (site ADR 0018). The site's are many speakers from Wikimedia Commons; here a Word is heard straight after its sounds, and "sh", "i", "p", "ship" in two voices would sound like two things. Tiles that say one sound share a clip (c, k and ck), so a child hears that they're the same.
