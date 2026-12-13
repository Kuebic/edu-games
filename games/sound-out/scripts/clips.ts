// Makes Sound Out's clips, all in one voice (ADR 0002): src/assets/sounds/<sound>.mp3, each Tile's sound, and
// src/assets/said/<word>.mp3, each Word said. The voice is OpenAI's GPT Audio, asked through OpenRouter
// (credits: docs/credits.md). Each raw clip is cut to where its sound starts and stops, levelled, faded, and
// starts with LEAD_MS of silence, as Mailbox's Names are; a held sound that runs long is cut to its steady end.
//
// Usage: npm run game sound-out clips [fetch|check|build] [names...]
//   fetch  asks for every raw clip that isn't in scripts/raw/ yet (gitignored). The model sometimes answers
//          with silence, a letter name or the wrong vowel, so each clip is measured and then heard by a
//          second model, and asked for again if it's wrong; scripts/raw/report.json says which never passed.
//          It needs a key, in OPENROUTER_API_KEY or in the file OPENROUTER_API_KEY_FILE names, and costs
//          about two cents a clip.
//   check  measures and hears the raw clips that are there but haven't passed, and moves the ones that
//          fail to scripts/raw/rejected/, so the next fetch asks for them again. Needs the key too.
//   build  makes the shipped MP3s from the raw clips. Needs ffmpeg.
// With none of them, it fetches and builds. Names pick clips: `sounds/sh`, `said/ship`.
// To ask for one again, delete its raw file. Change the words in src/words.ts, never here.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clipOf, TILES, WORDS } from '../src/words.ts';

const MODEL = 'openai/gpt-audio';
const VOICE = 'alloy';
const SYSTEM =
  'Generate one clean audio clip for an American English phonics lesson for young children. Perform only the requested sound or word, in a warm, clear voice, with no commentary or introduction.';

/** How to ask for each sound clip: its sound in IPA, a word it's in, and whether it can be held. */
const SOUND: Readonly<Record<string, { ipa: string; as: string; held: boolean }>> = {
  a: { ipa: 'æ', as: "the short a in 'cat'", held: true },
  b: { ipa: 'b', as: "the first sound in 'bat'", held: false },
  d: { ipa: 'd', as: "the first sound in 'dog'", held: false },
  e: { ipa: 'ɛ', as: "the short e in 'bed'", held: true },
  f: { ipa: 'f', as: "the first sound in 'fish'", held: true },
  g: { ipa: 'ɡ', as: "the first sound in 'goat'", held: false },
  h: { ipa: 'h', as: "the breath at the start of 'hat'", held: false },
  i: { ipa: 'ɪ', as: "the short i in 'pig', 'ih' as in 'it'", held: true },
  j: { ipa: 'dʒ', as: "the first sound in 'jeep'", held: false },
  k: { ipa: 'k', as: "the last sound in 'duck'", held: false },
  l: { ipa: 'l', as: "the first sound in 'leg', 'lll' with the tongue tip up and no vowel before it", held: true },
  m: { ipa: 'm', as: "the first sound in 'moon'", held: true },
  n: { ipa: 'n', as: "the first sound in 'nut'", held: true },
  o: { ipa: 'ɑ', as: "the short o in 'dog'", held: true },
  p: { ipa: 'p', as: "the last sound in 'ship'", held: false },
  r: { ipa: 'ɹ', as: "the first sound in 'ring', a smooth American 'rrr', never rolled or growled", held: true },
  s: { ipa: 's', as: "the first sound in 'sun'", held: true },
  t: { ipa: 't', as: "the last sound in 'boot'", held: false },
  u: { ipa: 'ʌ', as: "the short u in 'sun', 'uh' as in 'up', not 'ah'", held: true },
  v: { ipa: 'v', as: "the first sound in 'van'", held: true },
  // A glide can't be held: held, the model sings "oo".
  w: { ipa: 'w', as: "the first sound in 'web', a quick 'wuh'", held: false },
  sh: { ipa: 'ʃ', as: "the first sound in 'ship'", held: true },
  ch: { ipa: 'tʃ', as: "the first sound in 'chick'", held: false },
  ee: { ipa: 'iː', as: "the vowel in 'bee'", held: true },
  oo: { ipa: 'uː', as: "the vowel in 'moon'", held: true },
  ng: { ipa: 'ŋ', as: "the last sound in 'ring', a hum through the nose with the back of the tongue up, as at the end of 'sing'", held: true },
  th: { ipa: 'θ', as: "the voiceless first sound in 'thin'", held: true },
  ai: { ipa: 'eɪ', as: "the vowel in 'rain'", held: true },
  oa: { ipa: 'oʊ', as: "the vowel in 'boat'", held: true },
};

type Kind = 'held' | 'stop' | 'said';

/** Ways to ask for a sound, tried in turn: the model sometimes answers one with silence or a letter name. */
function soundPrompts(id: string): string[] {
  const s = SOUND[id];
  if (!s) throw new Error(`clips: no way to ask for the sound "${id}"; add it to SOUND`);
  return s.held
    ? [
        `Make only the sound /${s.ipa}/, ${s.as}, held smoothly for about one second. No other sound before or after it, no letter name, no spoken words.`,
        `A phonics teacher is showing a child one sound: /${s.ipa}/, ${s.as}. Make that sound alone and hold it steadily for one second, at a normal speaking loudness. Not a letter name, not a word.`,
      ]
    : [
        `Make only the sound /${s.ipa}/, ${s.as}, once, short and crisp, with as little vowel after it as you can. Do not say a letter name. No other sound, no spoken words.`,
        `A phonics teacher is showing a child one sound: /${s.ipa}/, ${s.as}. Say that sound a single time, clearly and at a normal speaking loudness, clipped short, with barely any "uh" after it. Not the letter's name, not a word.`,
      ];
}

const saidPrompts = (word: string) => [
  `Say the single word '${word}' once at natural speed, with clear General American pronunciation. No other words.`,
  `Say '${word}'. Just that one word, one time, clearly, at a normal speaking loudness.`,
];

interface Clip {
  /** `sounds/sh`: its folder and file name, under scripts/raw/ and under src/assets/. */
  name: string;
  kind: Kind;
  /** Ways to ask for it, tried in turn. */
  prompts: readonly string[];
  /** What a listener is asked to check it against. */
  wanted: string;
}

const sounds = [...new Set(TILES.map(clipOf))];
const CLIPS: readonly Clip[] = [
  ...sounds.map((id): Clip => {
    const s = SOUND[id]!;
    return {
      name: `sounds/${id}`,
      kind: s.held ? 'held' : 'stop',
      prompts: soundPrompts(id),
      wanted: s.held
        ? `only the single speech sound /${s.ipa}/ (${s.as}), held steadily, with no other sound, no letter name and no word`
        : `only the single speech sound /${s.ipa}/ (${s.as}), said once and short, with at most a trace of vowel after it, not a letter name and not a word`,
    };
  }),
  ...WORDS.map(({ word }): Clip => ({ name: `said/${word}`, kind: 'said', prompts: saidPrompts(word), wanted: `the single English word "${word}", said once, clearly, and nothing else` })),
];

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const rawFile = (clip: Clip) => here(`./raw/${clip.name}.wav`);
const outFile = (clip: Clip) => here(`../src/assets/${clip.name}.mp3`);

// ---- fetch ---------------------------------------------------------------------------------------------

function key(): string {
  const file = process.env.OPENROUTER_API_KEY_FILE;
  const value = process.env.OPENROUTER_API_KEY ?? (file ? readFileSync(file, 'utf8') : '');
  if (!value.trim()) throw new Error('clips fetch: set OPENROUTER_API_KEY, or OPENROUTER_API_KEY_FILE to a file holding the key');
  return value.trim();
}

/** A WAV file of 24 kHz mono 16-bit PCM, which is what the model streams. */
function wav(pcm: Buffer): Buffer {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(24000, 24);
  head.writeUInt32LE(48000, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

async function ask(prompt: string, apiKey: string): Promise<{ cost: number; pcm: Buffer }> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      modalities: ['text', 'audio'],
      audio: { voice: VOICE, format: 'pcm16' },
      stream: true,
      max_tokens: 400,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const chunks: Buffer[] = [];
  let cost = 0;
  let rest = '';
  const decoder = new TextDecoder();
  for await (const part of response.body as unknown as AsyncIterable<Uint8Array>) {
    rest += decoder.decode(part, { stream: true });
    const lines = rest.split('\n');
    rest = lines.pop()!;
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      const event = JSON.parse(payload) as {
        error?: { code?: unknown };
        usage?: { cost?: number };
        choices?: { delta?: { audio?: { data?: string } } }[];
      };
      if (event.error) throw new Error(`stream error ${String(event.error.code)}`);
      if (event.usage?.cost) cost = event.usage.cost;
      for (const choice of event.choices ?? []) {
        const data = choice.delta?.audio?.data;
        if (data) chunks.push(Buffer.from(data, 'base64'));
      }
    }
  }
  return { cost, pcm: Buffer.concat(chunks) };
}

// The model sometimes answers with silence or says a sound twice.
// So every clip is measured, and then heard by a second model, before it's kept; a clip that fails is asked
// for again, up to TRIES times, and the best one stays. What never passed is listed in scripts/raw/report.json.

const TRIES = 5;
/** Few at once: every request holds back credit for the most it could cost, and a low balance refuses the rest. */
const WORKERS = 2;
const FRAME = 240; // 10 ms at 24 kHz

/** What's in a clip: how loud, where the sound starts, how long it runs, and the longest silence inside it. Seconds. */
export function measure(pcm: Buffer): { peak: number; start: number; span: number; gap: number } {
  const n = Math.floor(pcm.length / 2);
  const frames: number[] = [];
  let peak = 0;
  for (let i = 0; i + FRAME <= n; i += FRAME) {
    let sum = 0;
    for (let j = i; j < i + FRAME; j++) {
      const v = pcm.readInt16LE(j * 2);
      sum += v * v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    frames.push(Math.sqrt(sum / FRAME));
  }
  const loudest = Math.max(0, ...frames);
  const floor = Math.max(loudest * 0.04, 60);
  const on = frames.map((f) => f > floor);
  const first = on.indexOf(true);
  const last = on.lastIndexOf(true);
  let gap = 0;
  let run = 0;
  for (let i = first; i <= last; i++) {
    run = on[i] ? 0 : run + 1;
    if (run > gap) gap = run;
  }
  return { peak: peak / 32768, start: Math.max(first, 0) / 100, span: first < 0 ? 0 : (last - first + 1) / 100, gap: gap / 100 };
}

/** Why a clip can't be right by its measurements alone, or undefined. */
export function wrongShape(kind: Kind, m: { peak: number; span: number; gap: number }): string | undefined {
  if (m.peak < 0.03) return 'silent';
  const limits = {
    held: { least: 0.4, most: 9, gap: 0.08 },
    stop: { least: 0.02, most: 0.6, gap: 0.12 },
    said: { least: 0.18, most: 1.3, gap: 0.22 },
  }[kind];
  if (m.span < limits.least) return `too short (${m.span.toFixed(2)} s)`;
  if (m.span > limits.most) return `too long (${m.span.toFixed(2)} s)`;
  if (m.gap > limits.gap) return `a ${m.gap.toFixed(2)} s silence inside it`;
  return undefined;
}

/** Who listens: a bare sound needs the keener ear; a whole word is easy to hear, so the cheaper one does. */
const JUDGE: Readonly<Record<Kind, string>> = { held: 'google/gemini-4-neon', stop: 'google/gemini-4-neon', said: 'google/gemini-3.8-flash' };

/** A second model listens: what it heard, and whether that's what was asked for. */
async function listen(clip: Clip, audio: Buffer, apiKey: string): Promise<{ ok: boolean; heard: string }> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: JUDGE[clip.kind],
      temperature: 0,
      // Without a cap the request is refused for want of credit; the listener thinks before it answers.
      max_tokens: 3000,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text:
                `Listen closely to this short clip, recorded for a phonics lesson in General American English. It should be ${clip.wanted}. ` +
                'First write exactly what you hear, in IPA and in plain words, including any extra sounds, pauses, wrong vowels or repeats. Then judge it strictly: a child will learn the sound from this clip. ' +
                'Reply with JSON only: {"heard": "<what you hear>", "ok": true or false}.',
            },
            { type: 'input_audio', input_audio: { data: audio.toString('base64'), format: 'wav' } },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(`listener HTTP ${response.status}`);
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content ?? '';
  const parsed = JSON.parse(/\{[\s\S]*\}/.exec(text)?.[0] ?? '{}') as { ok?: unknown; heard?: unknown };
  return { ok: parsed.ok === true, heard: String(parsed.heard ?? text).slice(0, 200) };
}

/**
 * Sounds the model won't make alone, however it's asked: a short i comes back silent, a short u as "ah", an
 * r as a hum. Each is cut from the middle of a Word it said well, where that sound is all there is, and
 * stretched to the length of a held sound. The same voice, and heard by the listener like any other clip.
 */
const CUT_FROM: Readonly<Record<string, { words: readonly string[]; seconds: number }>> = {
  // The listener passes neither, calling each cut a different neighbour: a short vowel alone is hard to place.
  // The first Word's cut is kept, and the credits list both as in doubt.
  // A short vowel held long is heard as its long neighbour ("ih" as "ee", "uh" as "ah"), so these stay short.
  i: { words: ['ship', 'fish', 'pig'], seconds: 0.3 },
  u: { words: ['sun', 'cup', 'bug'], seconds: 0.3 },
  r: { words: ['shirt'], seconds: 0.55 },
};

/** The loudest stretch of a word, which is its vowel: where it starts and how long it is, in samples, its edges left off. */
function nucleus(pcm: Buffer): { from: number; length: number } {
  const n = Math.floor(pcm.length / 2);
  const frames: number[] = [];
  for (let i = 0; i + FRAME <= n; i += FRAME) {
    let sum = 0;
    for (let j = i; j < i + FRAME; j++) sum += pcm.readInt16LE(j * 2) ** 2;
    frames.push(Math.sqrt(sum / FRAME));
  }
  const loud = Math.max(...frames) * 0.5;
  let best = { at: 0, run: 0 };
  let run = 0;
  frames.forEach((f, i) => {
    run = f > loud ? run + 1 : 0;
    if (run > best.run) best = { at: i - run + 1, run };
  });
  const edge = Math.floor(best.run * 0.15);
  return { from: (best.at + edge) * FRAME, length: (best.run - 2 * edge) * FRAME };
}

/** A held sound made from the vowel of a Word's raw clip, or undefined if the Word isn't there yet. */
function cutFrom(word: string, seconds: number, work: string): Buffer | undefined {
  const source = here(`./raw/said/${word}.wav`);
  if (!existsSync(source)) return undefined;
  const pcm = pcmOf(source);
  const { from, length } = nucleus(pcm);
  const piece = join(work, `${word}-nucleus.wav`);
  const out = join(work, `${word}-held.wav`);
  writeFileSync(piece, wav(pcm.subarray(from * 2, (from + length) * 2)));
  ffmpeg(['-i', piece, '-af', `rubberband=tempo=${Math.min(1, length / 24000 / seconds)}:formant=preserved:pitchq=quality`, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', out]);
  return pcmOf(out);
}

const reportFile = () => here('./raw/report.json');
type Report = Record<string, { passed: boolean; tries: number; note: string }>;
const readReport = (): Report => (existsSync(reportFile()) ? (JSON.parse(readFileSync(reportFile(), 'utf8')) as Report) : {});

async function fetchAll(clips: readonly Clip[]): Promise<void> {
  const todo = clips.filter((c) => !existsSync(rawFile(c)));
  if (todo.length === 0) return;
  const apiKey = key();
  const report = readReport();
  let spent = 0;
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const clip = todo[next++]!;
      /** The best so far: one that measures right beats one that doesn't. */
      let best: { pcm: Buffer; rank: number; note: string } | undefined;
      let tries = 0;
      let passed = false;
      const cut = clip.name.startsWith('sounds/') ? CUT_FROM[clip.name.slice('sounds/'.length)] : undefined;
      for (const word of cut?.words ?? []) {
        if (passed) break;
        const work = mkdtempSync(join(tmpdir(), 'sound-out-cut-'));
        try {
          const pcm = cutFrom(word, cut!.seconds, work);
          if (!pcm) continue;
          tries++;
          const { ok, heard } = await listen(clip, wav(pcm), apiKey);
          if (ok || !best) best = { pcm, rank: ok ? 2 : 1, note: `cut from "${word}": ${heard}` };
          if (!ok) console.log(`       ${clip.name} from "${word}": ${heard}`);
          passed = ok;
        } catch (error) {
          console.error(`couldn't cut ${clip.name} from "${word}": ${String(error).replace(apiKey, '[key]')}`);
        } finally {
          rmSync(work, { recursive: true, force: true });
        }
      }
      // A cut sound is never asked for: the model has shown it can't make it.
      const most = cut ? 0 : TRIES;
      while (tries < most && !passed) {
        const prompt = clip.prompts[tries % clip.prompts.length]!;
        tries++;
        try {
          const { cost, pcm } = await ask(prompt, apiKey);
          spent += cost;
          const shape = wrongShape(clip.kind, measure(pcm));
          if (shape) {
            if (!best) best = { pcm, rank: 0, note: shape };
            continue;
          }
          const { ok, heard } = await listen(clip, wav(pcm), apiKey);
          if (ok || !best || best.rank < 1) best = { pcm, rank: ok ? 2 : 1, note: heard };
          passed = ok;
        } catch (error) {
          if (!best) best = { pcm: Buffer.alloc(0), rank: -1, note: String(error).replace(apiKey, '[key]') };
        }
      }
      // Kept only if it at least measures right: silence or a broken word is worse than no clip, which the
      // build reports and the Game plays without.
      if (best && best.rank >= 1) {
        mkdirSync(dirname(rawFile(clip)), { recursive: true });
        writeFileSync(rawFile(clip), wav(best.pcm));
      }
      report[clip.name] = { passed, tries, note: best?.note ?? 'nothing came back' };
      console.log(`${passed ? 'ok    ' : 'DOUBT '} ${clip.name}  ${tries} ${tries === 1 ? 'try' : 'tries'}  ${JSON.stringify(best?.note ?? '')}`);
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
  mkdirSync(dirname(reportFile()), { recursive: true });
  writeFileSync(reportFile(), JSON.stringify(Object.fromEntries(Object.entries(report).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n');
  const doubts = todo.filter((c) => !report[c.name]!.passed);
  console.log(`asked for ${todo.length} clips for about $${spent.toFixed(2)}; ${doubts.length} in doubt${doubts.length ? `: ${doubts.map((c) => c.name).join(', ')}` : ''}`);
}

/** A raw WAV's samples, whatever made it: the 44 bytes of header off the front. */
const pcmOf = (file: string): Buffer => readFileSync(file).subarray(44);

/** Hears the raw clips that are there but never passed; a clip that fails moves to raw/rejected/. */
async function checkAll(clips: readonly Clip[]): Promise<void> {
  const report = readReport();
  const todo = clips.filter((c) => existsSync(rawFile(c)) && !report[c.name]?.passed);
  if (todo.length === 0) return;
  const apiKey = key();
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const clip = todo[next++]!;
      const pcm = pcmOf(rawFile(clip));
      let passed = false;
      let note = wrongShape(clip.kind, measure(pcm)) ?? '';
      if (!note) {
        try {
          const heard = await listen(clip, wav(pcm), apiKey);
          passed = heard.ok;
          note = heard.heard;
        } catch (error) {
          console.error(`couldn't hear ${clip.name}: ${String(error).replace(apiKey, '[key]')}`);
          continue;
        }
      }
      report[clip.name] = { passed, tries: report[clip.name]?.tries ?? 1, note };
      if (!passed) {
        const rejected = here(`./raw/rejected/${clip.name}.wav`);
        mkdirSync(dirname(rejected), { recursive: true });
        renameSync(rawFile(clip), rejected);
      }
      console.log(`${passed ? 'ok    ' : 'REJECT'} ${clip.name}  ${JSON.stringify(note)}`);
    }
  };
  await Promise.all(Array.from({ length: WORKERS }, worker));
  writeFileSync(reportFile(), JSON.stringify(Object.fromEntries(Object.entries(report).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n');
}

// ---- build ---------------------------------------------------------------------------------------------

const LOUDNESS = -18; // mean dBFS, as the site's other clips
const PEAK = 0.89;
const FADE = 0.03;
/** Silence in front of every clip: iOS drops the first moments of a clip as its audio wakes. */
const LEAD_MS = 150;
/** A held sound longer than HELD_MOST is cut to its last HELD_S, short of its very end, where it's steadiest. */
const HELD_MOST = 1.2;
const HELD_S = 0.9;
const HELD_END = 0.12;

function ffmpeg(args: string[]): string {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8' });
  if (run.error) throw new Error(`ffmpeg didn't run (is it installed?): ${run.error.message}`);
  if (run.status !== 0) throw new Error(`ffmpeg failed:\n${run.stderr}`);
  return run.stderr;
}

function levels(file: string): { mean: number; max: number } {
  const log = ffmpeg(['-i', file, '-af', 'volumedetect', '-f', 'null', '-']);
  const read = (name: string) => Number(new RegExp(`${name}: (-?[\\d.]+) dB`).exec(log)?.[1] ?? NaN);
  return { mean: read('mean_volume'), max: read('max_volume') };
}

function duration(file: string): number {
  const run = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return Number(run.stdout.trim());
}

/** A little either side of the sound, so a soft start or a stop's release isn't cut. */
const PAD = 0.03;

/**
 * The clip cut to where its sound starts and stops, as a WAV: the model leaves silence and a faint hiss
 * round what it says, which a level threshold alone doesn't find.
 */
function cut(clip: Clip, file: string): void {
  const pcm = pcmOf(rawFile(clip));
  const { start, span } = measure(pcm);
  let from = Math.max(start - PAD, 0);
  let to = Math.min(start + span + PAD, pcm.length / 2 / 24000);
  if (clip.kind === 'held' && to - from > HELD_MOST) {
    to -= HELD_END;
    from = to - HELD_S;
  }
  writeFileSync(file, wav(pcm.subarray(Math.round(from * 24000) * 2, Math.round(to * 24000) * 2)));
}

function build(clip: Clip, work: string): void {
  const flat = clip.name.replace('/', '-');
  const trimmed = join(work, `${flat}-cut.wav`);
  cut(clip, trimmed);
  const held = clip.kind === 'held';
  const fade = held ? 0.06 : FADE;
  const faded = join(work, `${flat}-faded.wav`);
  ffmpeg(['-i', trimmed, '-af', [
    'aformat=channel_layouts=mono,aresample=44100,highpass=f=70',
    `afade=t=in:d=${held ? fade : 0.008}`, 'areverse', `afade=t=in:d=${fade}`, 'areverse',
  ].join(','), faded]);

  const { mean, max } = levels(faded);
  // A stop is a short burst with little in it, so its mean says little: it's set by its peak instead.
  const gain = held || clip.kind === 'said' ? LOUDNESS - mean : -3 - max;
  mkdirSync(dirname(outFile(clip)), { recursive: true });
  ffmpeg(['-i', faded, '-af', `volume=${gain}dB,alimiter=limit=${PEAK}:level=false,adelay=${LEAD_MS}`,
    '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-id3v2_version', '0', outFile(clip)]);
}

function buildAll(clips: readonly Clip[]): void {
  const work = mkdtempSync(join(tmpdir(), 'sound-out-clips-'));
  try {
    for (const clip of clips) {
      if (!existsSync(rawFile(clip))) {
        console.error(`MISSING raw ${clip.name}`);
        process.exitCode = 1;
        continue;
      }
      build(clip, work);
      const { mean, max } = levels(outFile(clip));
      console.log(`${clip.name}.mp3  ${duration(outFile(clip)).toFixed(3)} s  mean ${mean} dB  peak ${max} dB`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

// ---- main ----------------------------------------------------------------------------------------------

const STEPS = ['fetch', 'check', 'build'];
const args = process.argv.slice(2).filter((a) => a !== '--');
const steps = args.filter((a) => STEPS.includes(a));
const names = args.filter((a) => !STEPS.includes(a));
const unknown = names.filter((n) => !CLIPS.some((c) => c.name === n));
if (unknown.length) {
  console.error(`Not a clip: ${unknown.join(', ')}`);
  process.exit(1);
}
const clips = names.length ? CLIPS.filter((c) => names.includes(c.name)) : CLIPS;
if (steps.includes('check')) await checkAll(clips);
if (steps.length === 0 || steps.includes('fetch')) await fetchAll(clips);
if (steps.length === 0 || steps.includes('build')) buildAll(clips);
