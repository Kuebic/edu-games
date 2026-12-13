# Missing Letters

A phone-first touch game for three to six-year-olds: the alphabet with some letters missing, and the child puts each one back where it goes. Capitals and lowercase letters are separate Topics, and it leaves out more letters as she gets them right.

From the research in [docs/research/alphabet-order-fill-in.md](../../docs/research/alphabet-order-fill-in.md). Vocabulary lives in [CONTEXT.md](./CONTEXT.md); design decisions in [docs/adr](./docs/adr); the spec it was built from in [docs/spec.md](./docs/spec.md).

## Run

From the repo root:

```sh
npm run dev                              # then open /missing-letters/; serves on your LAN too, for testing on a phone
npx vitest run games/missing-letters     # the Rounds, the Rungs, Saved progress, Practice and play
npm run build                            # whole site, into dist/
```

The page is `index.html`; its icons are in `public/`, served at `/missing-letters/`. The letters, their font and their recorded names are the site's (`src/shared/letters.ts`, site ADR 0019), and the play screen is the site's filling screen (`src/shared/fill.ts`, site ADR 0020). Every other noise is a note.

## For grown-ups

The first screen is yours.

- **ABC** plays with capitals, **abc** with lowercase letters. Each keeps its own picks.
- Tap the letters that may go missing, or a Range. **A–G**, **H–P** and **Q–Z** are the three lines of the ABC song, and each is a row on the screen.
- The row of numbers is how many letters are missing: **1**, **2**, **3**, **4+**, **½** (more than half) and **all**. Start anywhere. Two Rounds in a row with no mistakes move up one; a Round with many mistakes, or where the game had to fill a gap, moves down one. The dots at the top of the play screen show where it is.
- ⌨️ **Keys** puts the letters to pick from where a keyboard has them, with only the missing ones lit. It starts at 4 missing letters and needs a tablet or bigger; on a phone it isn't offered.

The next gap glows, left to right, and your child taps its letter or drags it up; a letter dragged straight onto its own gap goes in too. A wrong letter shakes and stays; after two the right one lights up, says its name and goes in by itself. Tap any letter in the rows to hear its name, so you can say along together up to the gap: "h, i, j, k…". The game only ever says the name of a letter that's tapped or put in. When the rows are full each letter lights in turn with a rising note, and a card gives you a question to ask: "What comes after F?" It shows F and an empty place, not the answer, and the green arrow waits a moment so you can ask.

Knowing the order is a small skill next to knowing the letters and their sounds. This is mostly good practice with lowercase letters, and with pulling "L M N O P" apart.
