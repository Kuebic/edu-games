---
status: accepted
---

# One set of letters for every Game

Mailbox drew its letters in a font of its own, Andika cut down and renamed (its ADR 0002), and said each letter's name from a recorded clip (its ADR 0003). Missing Letters shows the same alphabet and says the same names, and Sound Out draws its sounds in the same font, since a child should meet one a and one g on the whole Shelf. Copying the font and 26 clips twice more would have been the drift ADR 0018 stopped for pictures. So the letters are `src/shared/letters.ts`, with `letters.css` and `src/shared/assets/letters/`: the 26 Letters, the font and its loader, a letter as SVG text on a baseline, which letters look alike, and each Name clip with `sayName` and `hushNames`. Mailbox's `font` and `names` tasks still make the files, writing to the shared folder, and its `docs/credits.md` still credits them, as Tidy Up's does the Words. A Game sizes its letters with `--site-letter-size` or its own rule on `.site-letter`. `catalog.test.ts` fails a Game that loads a font of its own or globs a folder of names.
