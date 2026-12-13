import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { capital, clipsByLetter, isLetter, LETTERS, letterArt, lookAlike } from './letters';

describe('the letters', () => {
  it('are a to z, each with a capital', () => {
    expect(LETTERS).toHaveLength(26);
    expect(capital('g')).toBe('G');
    expect(isLetter('q')).toBe(true);
    expect(isLetter('Q')).toBe(false);
    expect(isLetter('sh')).toBe(false);
  });

  it('look alike when a child mixes them up: the mirror letters, and capitals as My Letter keeps them apart', () => {
    for (const [a, b] of ['bd', 'pq', 'bp', 'nu', 'mw', 'il', 'ft', 'kx', 'ef', 'co']) expect(lookAlike(a!, b!), a! + b!).toBe(true);
    for (const [a, b] of ['ab', 'os', 'xz', 'kh']) expect(lookAlike(a!, b!), a! + b!).toBe(false);
    expect(lookAlike('b', 'b')).toBe(false);
  });

  it('are drawn on one baseline, in the letter font’s classes', () => {
    const art = letterArt('g');
    expect(art).toContain('class="site-letter"');
    expect(art).toContain('class="site-baseline"');
    expect(art).toContain('>g</text>');
  });
});

describe('the name clips', () => {
  it('are found by file name, one letter each', () => {
    const clips = clipsByLetter({ './assets/letters/names/a.mp3': '/assets/a-1a2b.mp3', './assets/letters/names/z.mp3': '/assets/z-3c4d.mp3' });
    expect([...clips.keys()].sort()).toEqual(['a', 'z']);
    expect(clips.get('a')).toBe('/assets/a-1a2b.mp3');
  });

  it('are there for every letter, since nothing else says them', () => {
    const shipped = readdirSync(new URL('./assets/letters/names/', import.meta.url));
    for (const l of LETTERS) expect(shipped).toContain(`${l}.mp3`);
  });

  it('come with the letter font', () => {
    expect(readdirSync(new URL('./assets/letters/font/', import.meta.url))).toEqual(['mailbox-letters.woff2']);
  });
});
