# Sound Out

Status: built and put On the Shelf 2026-12-09. From the pitch "Phonics: this may be super early, but the teaching of sounds when certain letters are together, like ph, oo, sh. Then incorporate it into simple words", after the research in [digraph-phonics.md](../../../docs/research/digraph-phonics.md). Vocabulary is in [CONTEXT.md](../CONTEXT.md); decisions in [adr](./adr).

## The problem

The Shelf teaches letter names and first sounds (Find It, My Letter). Reading needs the next step: some sounds are spelt with two letters. The research says it is early for three, that programmes teach sh, ch, th, ck, ee, oo and ng first, that a pair should be met as one unit, by ear before by eye, and then used in words built sound by sound.

## The Game

- Slug `sound-out`, name "Sound Out", Category `reading`, Shelf status On.
- One folder `games/sound-out/`, on the shared platform: the shell, `showPractice` with Rungs, `askRounds` and `sortRounds` (site ADRs 0016, 0017), `fillRounds` (site ADR 0020), `@shared/letters` for the font, `@shared/progress`, `@shared/grownup` (`levels: false`), `@shared/sound`.
- **No Voice.** Every sound and Word is a clip in one generated voice (ADR 0002).
- Eleven Sounds, 63 Words with a Sound and 16 plain ones, each with an emoji picture (`src/words.ts`).

## Practice

Two Topics (ADR 0001).

- **Sounds**. Scope: the eleven Sounds, two at least. Ranges: First (sh ck ch ee oo ng th), Later (ai oa wh ph), All. Ways: 🔍 Find, 📦 Sort. New save: sh, ch, ee, Find.
- **Words**. Scope: abc and the eleven Sounds. One Way, 🧱 Build. Rungs: 1, short words, all words. New save: abc and sh, one box empty.
- A Sound turned on says itself, in either Topic.

## Find

The site's asking screen. Two or three Sounds on cards, Near ones apart while the Scope allows; six Asks, taking turns, never the same twice running. As a Round opens, each Sound that hasn't come up since Play pops and says itself (ADR 0004). The parrot says the Sound clip at each Ask, after a Miss and when pressed. When it's given the right card, the Sound shows at its shoulder.

## Sort

The site's sorting screen. Two or three boxes; up to four pictures a box with two boxes, three with three, only pictures that Fit. As the Round opens each box says its Sound. A picture says its Word as it comes onto the Spot (`served`), when tapped, after a Miss, and from the second nudge. The first picture into a box, and any put in by a tap on the box, hears the box's Sound. A speaker at each box's corner says its Sound without a turn. The right box lights only from the third nudge, about 21 seconds (ADR 0004).

## Build

The site's filling screen. A Scope's Words are the plain ones if abc is on, and those whose Sounds are all on; a Sound with no Word that way brings the Words it's in (ch brings chick, with its ck). Each Word comes up before any does again.

- **Rung 1**: one sound box empty, the Word's first Sound, or a plain Word's first or last letter, and three Tiles: the right one and two Spares.
- **Rung 2**: every box empty, in Words of three boxes at most, and the Word's Tiles with one Spare. A Scope with no short Word plays its long ones.
- **Rung 3**: every box empty, in any Word.
- A Spare is never a Tile of the Word, nor one that sounds close to the Tile it's offered against. A Sound's Spares are other Sounds, from the Scope first, then the ones taught first; a letter's are consonants.
- The picture says the Word as the Round opens and when tapped. A tapped Tile says its Sound clip, and so does a tapped box that has its sound in. The first nudge says the Word again, later ones the sound the glowing box wants.
- **End**: Sounded out (ADR 0003), the site's cheer, a card ("ship is sh · i · p") whose picture sounds the Word out again when tapped, and Next.

## Checked

- `words.test.ts`: every Word spells itself in its Tiles, and a clip is there for every Tile and Word.
- `rounds.test.ts`: Asks, Near apart, Fits, a picture for every box whichever Sounds are out, the Words a Scope builds, Spares.
- `progress.test.ts`, `screens/practice.test.ts`, `screens/play.test.ts`: the save, Practice's picks, a Round of each by keyboard presses.
- Screenshots at 390×844, 320×568 and 844×390.
- The clips: see [credits.md](./credits.md). A person hasn't listened to them all.

## Open, for the playtest

- Can she tell sh from ee by ear at all yet? If not, the game waits.
- Do the short i and short u clips sound right? A listening model doubted both.
- Are the emoji clear as words? 🟩 for green, ⬜ for white, ✅ for check and 3️⃣ for three are the weakest.
- Is one empty box with three Sounds to pick from a good first step, or just Find again?
- Does Sounded out hold her, at about half a second a sound?
