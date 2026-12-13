---
status: accepted
---

# One sorting screen

Tidy Up sorts blocks into buckets and Piggy Bank sorts coins into pigs, and Piggy Bank was built by copying Tidy Up's screen: a Pile at the top, a Spot, Bins along the bottom, the first finger on a Thing dragging it, a tap on a Bin, a Miss that glides back and lights the right Bin, a second Miss that goes in by itself, nudges after 7 seconds still, and a round end with confetti, a card for the grown-up and Next. Tidy Up's Kinds would have been a third copy. So sorting is `src/shared/sort.ts` and `sort.css`: `playStage` draws the screen and its end, `fingers` owns the drag and press rules, and `sortRounds` plays Rounds turn by turn. A Game gives its Rounds, its drawings of a Thing, a Bin and a landed Thing, and its sounds and Words as hooks (`landed`, `missed`, `helped`, `tapped`, `nudged`, `opening`, `finish`). `binsFrom`, `pileOf` and `binAt` are the shared Round rules, tested as data.

Piggy Bank's Find isn't a sort, so it keeps its own loop, on the shared stage and fingers. We rejected leaving the two copies, which had already drifted in small ways (one flips a coin on a tap, one wiggles), because the Miss rule and the finger rules are the part a child learns, and they should be the same in every Game. A Game's own motion stays its own: Tidy Up's trucks drive off and Piggy Bank's pigs jingle, in the `finish` hook. `catalog.test.ts` fails a Game that defines its own `binAt`, `bankAt`, `fingers` or `MISSES_BEFORE_HELP`; `look.test.ts` counts a Game on the sorting screen as drawing site-screens.

Amended 2026-09-29: `landed(thing, first)` says whether a Thing is the first into its Bin this Round, so a Game says a Bin's Word once, not on every right drop (Tidy Up's ADR 0004).

Amended by 0017: Piggy Bank's Find, and Mailbox's, play on the shared asking screen, `askRounds`.

Amended 2026-11-08: `landed(thing, first, pressed)` also says whether the child tapped the Bin rather than dragging to it, so a Game says the Bin's Word on every tap, the way a tap on anything says what it is, and stays quiet on a repeat drag. A Thing put in by itself after two Misses is not a tap.

Amended: a Game may give `served`, called as each Thing comes out onto the Spot. Sound Out's pictures say their word there, since a child sorts them by a sound she has to hear.

Amended 2026-12-09, after a review of how a child and a grown-up play together:

- The cheer's Next takes no press for its first 0.9 seconds, in every Game on the stage, so the card is seen before an eager finger moves on.
- A card may give `tapped`: its picture becomes a button with a speaker mark, and says the word or sound again.
- A Game may give `glowFrom`, the nudge from which the Thing's own Bin glows. It is the first if left out, as Tidy Up, Mailbox and Piggy Bank play; Sound Out waits for the third.
- The stage takes a `middle`, something small between Back and the gear: Missing Letters shows its Rung there.
