import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BUILD_WORDS, clipOf, isSound, near, RANGES, SOUND_WORDS, SOUNDS, TILES, WORDS } from './words';

const asset = (path: string) => fileURLToPath(new URL(`./assets/${path}`, import.meta.url));

describe('the Sounds', () => {
  it('are each in one Range', () => {
    expect(RANGES.flatMap((r) => r.sounds).sort()).toEqual([...SOUNDS].sort());
  });

  it('keep sh and ch apart, and not sh and ee', () => {
    expect(near('sh', 'ch')).toBe(true);
    expect(near('ch', 'sh')).toBe(true);
    expect(near('sh', 'ee')).toBe(false);
    expect(near('sh', 'sh')).toBe(false);
  });

  it('each have four Words at least to sort', () => {
    for (const sound of SOUNDS) expect(SOUND_WORDS.filter((w) => w.has.includes(sound)).length, sound).toBeGreaterThanOrEqual(4);
  });
});

describe('the Words', () => {
  it('are each there once, with a picture', () => {
    expect(new Set(WORDS.map((w) => w.word)).size).toBe(WORDS.length);
    for (const word of WORDS) expect(word.glyph, word.word).toBeTruthy();
  });

  it('spell themselves in their Tiles, each Sound they have on one Tile', () => {
    for (const word of BUILD_WORDS) {
      expect(word.spell!.join(''), word.word).toBe(word.word);
      expect(word.spell!.filter(isSound).sort(), word.word).toEqual([...word.has].sort());
      expect(new Set(word.spell).size, word.word).toBe(word.spell!.length);
    }
  });

  it('share a clip between Tiles that say one sound', () => {
    expect(clipOf('ck')).toBe(clipOf('k'));
    expect(clipOf('c')).toBe(clipOf('k'));
    expect(clipOf('ph')).toBe(clipOf('f'));
    expect(clipOf('sh')).toBe('sh');
  });
});

describe('the clips', () => {
  it('are there for every Tile and every Word', () => {
    for (const tile of TILES) expect(existsSync(asset(`sounds/${clipOf(tile)}.mp3`)), tile).toBe(true);
    for (const word of WORDS) expect(existsSync(asset(`said/${word.word}.mp3`)), word.word).toBe(true);
  });
});
