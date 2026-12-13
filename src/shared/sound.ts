// The Sound: every noise a Game makes goes through here, on one Web Audio context (ADR 0011).
// A Game keeps its clips and its jingle recipes; this keeps the context, the unlock, the switch and the decoding.

import cheerUrl from './assets/cheer.ogg';

/** One note: a frequency glide with a quick fade in and out. Times are seconds. */
export interface Note {
  from: number;
  /** Glides to this by the end; `from` if left out. */
  to?: number;
  /** Seconds from now. */
  at?: number;
  length?: number;
  volume?: number;
  wave?: OscillatorType;
}

export interface Sound {
  /** The Grown-up Corner's Sound switch. Off also stops the buzz. Saved progress saves it. */
  setSoundEnabled(on: boolean): void;
  /**
   * Call from inside a touch or key press. Browsers only start audio after one, and may suspend it
   * again later, so this runs every time: it makes the context once, then resumes it while it isn't running (suspended, or iOS's interrupted).
   * The shell calls it for every Game; a Game never has to.
   */
  unlockAudio(): void;
  /** The context, for a Game's own recipes, when sound is on and the context is running; else undefined. */
  audio(): AudioContext | undefined;
  note(note: Note): void;
  /** A lightweight handle. Nothing is fetched or decoded until a preload or play after unlock. */
  clip(url: string): Clip;
  /** The site's cheer jingle (Kenney's CC0), for a Level done. */
  cheer(): void;
  /** A little vibration, where the device can, and only while sound is on. */
  buzz(ms: number): void;
}

/** A registered clip: play it, or ask first whether it would be heard. */
export interface Clip {
  /** Plays it. Resolves when it ends, or at once when it's silent. */
  (): Promise<void>;
  /** Prepare a clip for the current Round. Loading and playing the same URL share one decode. */
  preload(): Promise<void>;
  /** True when a play can start immediately: decoded, with sound on and the context running. */
  ready(): boolean;
  /** Stops every play of it at once; each resolves. For a long clip, like a song, that's left partway. */
  stop(): void;
  /** Seconds into its latest play that are being heard now, the output's delay allowed for; undefined while it isn't playing. */
  time(): number | undefined;
}

/** What the Sound uses of the browser. Tests pass fakes; missing pieces mean silence. */
export interface SoundEnv {
  AudioContext?: typeof AudioContext;
  fetch?: typeof fetch;
  vibrate?: (ms: number) => void;
}

const CACHE_LIMIT = 32;

export function createSound(env: SoundEnv): Sound {
  let context: AudioContext | undefined;
  let enabled = true;
  // The service worker keeps the compressed files for offline play. Keep just the last few
  // decoded buffers here; a source still playing holds its own reference after eviction.
  const buffers = new Map<string, AudioBuffer>();
  const loading = new Map<string, Promise<void>>();
  type Play = { started?: number; source?: AudioBufferSourceNode; end: () => void };
  const playing = new Map<string, Play[]>();

  function cached(url: string): AudioBuffer | undefined {
    const buffer = buffers.get(url);
    if (buffer) {
      // Move to the recent end of the insertion-ordered Map.
      buffers.delete(url);
      buffers.set(url, buffer);
    }
    return buffer;
  }

  function preload(url: string): Promise<void> {
    if (!enabled || !context || !env.fetch || cached(url)) return Promise.resolve();
    const pending = loading.get(url);
    if (pending) return pending;
    // Never hold up a Round indefinitely, even if a fetch or decoder stalls. A later tap can retry.
    const controller = new AbortController();
    const failed = new Promise<undefined>((resolve) => {
      controller.signal.onabort = () => resolve(undefined);
    });
    const guard = setTimeout(() => controller.abort(), 2000);
    const decode = env.fetch(url, { signal: controller.signal })
      .then((response) => response.arrayBuffer())
      .then((data) => context!.decodeAudioData(data))
      .catch(() => undefined);
    const load = Promise.race([decode, failed]).then((buffer) => {
      clearTimeout(guard);
      loading.delete(url);
      if (!buffer) return;
      buffers.set(url, buffer);
      if (buffers.size > CACHE_LIMIT) buffers.delete(buffers.keys().next().value!);
    });
    loading.set(url, load);
    return load;
  }

  const audio = (): AudioContext | undefined => (enabled && context?.state === 'running' ? context : undefined);

  function play(url: string): Promise<void> {
    if (!enabled || !context) return Promise.resolve();
    return new Promise((resolve) => {
      // Track the request before loading: a tap on another word must cancel even a cold play.
      const plays = playing.get(url) ?? [];
      playing.set(url, plays);
      const now: Play = { end };
      plays.push(now);
      let guard: ReturnType<typeof setTimeout>;
      function end() {
        clearTimeout(guard);
        const at = plays.indexOf(now);
        if (at < 0) return;
        plays.splice(at, 1);
        if (!plays.length) playing.delete(url);
        resolve();
      }
      function start(buffer?: AudioBuffer) {
        if (!plays.includes(now)) return;
        const live = audio();
        if (!buffer || !live) return end();
        const source = live.createBufferSource();
        source.buffer = buffer;
        source.connect(live.destination);
        now.started = live.currentTime;
        now.source = source;
        // A context suspended mid-clip never ends it; don't let a Game hang waiting.
        guard = setTimeout(end, buffer.duration * 1000 + 500);
        source.onended = end;
        source.start();
      }
      const buffer = cached(url);
      if (buffer) start(buffer); // The ABC song reads its clock in this same turn.
      else void preload(url).then(() => start(cached(url)));
    });
  }

  function stop(url: string): void {
    for (const play of [...(playing.get(url) ?? [])]) {
      if (play.source) {
        play.source.onended = null;
        try {
          play.source.stop();
        } catch {
          // Already stopped: fine.
        }
      }
      play.end();
    }
  }

  function time(url: string): number | undefined {
    const started = playing.get(url)?.at(-1)?.started;
    if (started === undefined || !context) return undefined;
    return Math.max(0, context.currentTime - started - (context.outputLatency || 0));
  }

  return {
    setSoundEnabled(on) {
      enabled = on;
      if (!on) for (const url of playing.keys()) stop(url);
    },

    unlockAudio() {
      if (!context) {
        if (!env.AudioContext) return;
        try {
          context = new env.AudioContext();
        } catch {
          return;
        }
      }
      if (context.state !== 'running' && context.state !== 'closed') void context.resume();
    },

    audio,

    note({ from, to = from, at = 0, length = 0.12, volume = 0.08, wave = 'sine' }) {
      const live = audio();
      if (!live) return;
      const start = live.currentTime + at;
      const gain = live.createGain();
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);
      gain.connect(live.destination);
      const tone = live.createOscillator();
      tone.type = wave;
      tone.frequency.setValueAtTime(from, start);
      tone.frequency.exponentialRampToValueAtTime(to, start + length);
      tone.connect(gain);
      tone.start(start);
      tone.stop(start + length + 0.02);
    },

    clip(url) {
      return Object.assign(() => play(url), {
        preload: () => preload(url),
        ready: () => buffers.has(url) && audio() !== undefined,
        stop: () => stop(url),
        time: () => time(url),
      });
    },

    cheer() {
      void play(cheerUrl);
    },

    buzz(ms) {
      if (!enabled) return;
      try {
        env.vibrate?.(ms);
      } catch {
        // Not allowed here: fine.
      }
    },
  };
}

const browser = createSound(
  typeof window === 'undefined'
    ? {}
    : {
        AudioContext: window.AudioContext,
        fetch: window.fetch?.bind(window),
        vibrate: navigator.vibrate?.bind(navigator),
      },
);
export const setSoundEnabled = browser.setSoundEnabled;
export const unlockAudio = browser.unlockAudio;
export const audio = browser.audio;
export const note = browser.note;
export const clip = browser.clip;
export const cheer = browser.cheer;
export const buzz = browser.buzz;
