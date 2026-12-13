---
status: accepted
---

# One filling screen

Missing Letters puts letters back into gaps in the alphabet, and Sound Out builds a word in sound boxes. Both are rows of places, some empty, and a heap of Tiles to fill them from, and neither is sorting (ADR 0016) or asking (ADR 0017): there's an order, and each Tile has one place. So filling is `fillRounds` in `src/shared/fill.ts`, on the sorting screen's stage, so a Round ends with the same cheer, card and Next. A Game gives its Rounds (rows of Slots, each given or a Gap, the Tiles in the Tray, and seats if the Tray is laid out like a keyboard), a Tile's face, an optional picture above the rows, and hooks for its sounds.

The screen owns the turns. The next Gap, reading left to right, glows, and a tapped Tile is tried there: a young child fills in order, and one glowing place is something to look at. A tap acts at once, without waiting for the last Tile to land, since a child who knows the next three letters taps them fast. A Tile can be dragged up too, and one let go right on another empty Gap goes in there if that is where it belongs: she knew, and a bounce would tell her she was wrong. A wrong Tile shakes and stays; after two on one Gap the right Tile lights, says its name and goes in by itself, as on the other screens. After 7 seconds still the Gap nudges, and the third nudge lights its Tile.

A tapped Tile says its name, right or wrong, the one thing the screen makes a Game say. A tap on a Slot that shows something says it too, with a hop and no turn taken, so a child and a grown-up can say along a row up to the Gap. `finish` is told the Misses and the Gaps it had to fill, for a Game that gets harder by them.

We rejected free placement by tap into any Gap, which lets a child fill by elimination and makes the last Tiles no choice at all, and reusing the sorting screen with each Gap a Bin, which caps at three.
