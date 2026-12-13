# Sound Out

A phone-first touch game for four to six-year-olds about letter pairs that say one sound: sh, ch, ee, oo. The child hears a sound and finds its letters, sorts pictures by the sound in their word, then builds short words from their sounds. A recorded voice says each sound and each word.

From the research in [docs/research/digraph-phonics.md](../../docs/research/digraph-phonics.md). Vocabulary lives in [CONTEXT.md](./CONTEXT.md); design decisions in [docs/adr](./docs/adr); the spec it was built from in [docs/spec.md](./docs/spec.md).

## Run

From the repo root:

```sh
npm run dev                          # then open /sound-out/; serves on your LAN too, for testing on a phone
npx vitest run games/sound-out       # the words, the Rounds, Saved progress, Practice and play
npm run game sound-out clips         # ask for missing clips and build the MP3s (needs ffmpeg and an OpenRouter key)
npm run game sound-out clips build   # only build the MP3s from scripts/raw/
npm run build                        # whole site, into dist/
```

The page is `index.html`; its icons are in `public/`, served at `/sound-out/`. The clips are in `src/assets/sounds/` and `src/assets/said/`, made by the `clips` task and credited in [docs/credits.md](./docs/credits.md). The letters are the site's (`src/shared/letters.ts`). Every other noise is a note.

## For grown-ups

The first screen is yours. The game needs the sound on.

**Sounds** comes first. Tap the sounds to practise, two at least, and a Way:

- 🔍 **Find**: the parrot says a sound and your child taps its letters. Each pair says itself once when it first comes up. Press the parrot to hear the sound again.
- 📦 **Sort**: each picture says its word, and goes in the box whose sound is in it. Tap a picture to hear its word again, and the 🔊 on a box to hear the box's sound; neither takes a turn. The right box lights up only after about twenty seconds, so you have time to ask "fish… do you hear sh or ee?"

Start with two or three that sound nothing alike, such as sh and ee, and add one at a time. **First** are the pairs taught first (sh ck ch ee oo ng th); **Later** are ai, oa, wh and ph. Pairs that are easy to mix up, like sh and ch, only share a Round if you pick nothing else.

**Words** builds a word from its sounds, one box for each sound, so sh takes one box. **abc** is short words with no pairs (cat, sun); each pair adds its words. **1** leaves one box empty: the pair's, or in a plain word the first or last letter. **short words** leaves every box empty in words of up to three sounds (cat, ship, moon), and **all words** adds the longer ones (brush, train). A tapped Tile says its sound, and so does a sound already in its box, so you can say the start of the word together. When the word is built the game says each sound in turn, then the word; tap the picture on the card to hear that again.

Turning a pair on says its sound, so you know which "oo" and which "th" the game means.

Say the sounds with your child, short and clean: "sh", not "shuh". This is early for a three-year-old. If the pairs don't stick, play Find with two sounds, or come back in a few months.
