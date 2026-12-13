# Missing Letters

Status: built and put On the Shelf 2026-12-09. From the pitch "fill in the alphabet, using upper and lower letters (separately), going from few and progressively leaving out more and more to fill in; bonus if, once more and more letters need to be filled, to have it in keypad arrangement", after the research in [alphabet-order-fill-in.md](../../../docs/research/alphabet-order-fill-in.md). Vocabulary is in [CONTEXT.md](../CONTEXT.md); decisions in [adr](./adr).

## The problem

The Shelf teaches naming letters (Find It, My Letter) and matching case (Mailbox). Nothing asks which letter comes next. The research finds order a small skill beside names and sounds, learnt mostly from the song, with two known weak spots: "L M N O P" sung as one word, and lowercase letters. A fill-in game works on both, and is practice with lowercase that isn't one more matching game.

## The Game

- Slug `missing-letters`, name "Missing Letters", Category `reading`, Shelf status On.
- One folder `games/missing-letters/`, on the shared platform: the shell, `showPractice` with Rungs (site ADR 0014), `fillRounds` (site ADR 0020), `@shared/letters` (site ADR 0019), `@shared/progress`, `@shared/grownup` (`levels: false`), `@shared/sound`.
- **No Voice.** The only word is the Name of the Tile tapped (ADR 0003).

## Practice

Two Topics, ABC and abc. Each has its picks, one tap each, saved in the Game's slot:

- **Scope**: the letters that may go missing. Play waits for one.
- **Ranges**: the song's Phrases, A–G, H–P, Q–Z, and All.
- **Rung**: 1, 2, 3, 4+, ½, all.
- **Way**: 🔤 Tiles, and ⌨️ Keys where the screen is at least 600 by 480.
- **New save**: ABC, A–G, one Gap, Tiles.

## A Round

- **Rows.** Every Phrase with a Scope letter in it, whole, in order.
- **Gaps.** As many as the Rung says, from the Scope: 1, 2, 3, then about 40% of the letters shown (4 at least), about 65% (5 at least), and all. Letters go round in a bag, so each goes missing before any does again; Anchors wait until the others have had a turn.
- **Tray.** One Tile for each Gap, jumbled, and 2 Spares on the first Rung, 1 on the second, from rows that aren't showing.
- **Keys.** From the fourth Rung, all 26 keys in a keyboard's rows; only the missing letters are lit and take a tap.
- **Turns.** The filling screen's: the next Gap glows, a tap or a drag fills it, a Tile dragged onto its own Gap goes in out of turn, a wrong Tile shakes, two Misses and the screen fills it, saying the Name. A tap on a letter in the rows says its Name.
- **End.** Each letter lights in turn with a rising note, the site's cheer, a card with a question for the grown-up ("What comes after F?"), showing F and an empty place and never the answer, and Next.
- **After.** Two Rounds running with no Miss: up a Rung. A Gap the screen filled, or more Misses than half the Gaps: down a Rung. Saved, and shown as dots at the top of the play screen.

## Checked

- `rows.test.ts`: Gaps by Rung, Spares, Anchors last, the bag, the Rung after a Round.
- `progress.test.ts`, `screens/practice.test.ts`, `screens/play.test.ts`: the save, Practice's picks, a Round by keyboard presses.
- Screenshots at 390×844, 320×568, 844×390 and a tablet with Keys.

## Open, for the playtest

- Is one Gap in seven letters too easy to hold her, or right for a start?
- Does she read the rows left to right, or hunt by shape?
- Tiles on the fifth and sixth Rungs are small on a phone. Too small?
- Does Keys help, or is the keyboard's order just a second puzzle?
