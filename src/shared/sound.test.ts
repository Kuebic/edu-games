import { describe, expect, it, vi } from 'vitest';
import { createSound, type SoundEnv } from './sound';

/** Just enough of a Web Audio node: what the Sound sets and connects. */
function fakeNode() {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = {
    type: 'sine',
    buffer: undefined as unknown,
    onended: null as null | (() => void),
    gain: param(),
    frequency: param(),
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  node.connect.mockReturnValue(node);
  return node;
}

/** A context that starts suspended, as on iOS, and logs the nodes it makes. */
class FakeContext {
  static made: FakeContext[] = [];
  state: AudioContextState = 'suspended';
  currentTime = 10;
  outputLatency = 0;
  destination = { kind: 'destination' };
  sampleRate = 48000;
  resumes = 0;
  nodes: { kind: string; node: ReturnType<typeof fakeNode> }[] = [];
  constructor() {
    FakeContext.made.push(this);
  }
  resume() {
    this.resumes++;
    this.state = 'running';
    return Promise.resolve();
  }
  createGain() {
    return this.make('gain');
  }
  createOscillator() {
    return this.make('oscillator');
  }
  createBufferSource() {
    return this.make('source');
  }
  decodeAudioData(data: unknown) {
    return Promise.resolve({ decoded: data, duration: 0.5 });
  }
  private make(kind: string) {
    const node = fakeNode();
    this.nodes.push({ kind, node });
    return node;
  }
}

/** A fetch that answers with the URL itself as the bytes, or fails for a URL ending in "!". */
const fakeFetch = vi.fn((url: string) =>
  url.endsWith('!') ? Promise.reject(new Error('404')) : Promise.resolve({ arrayBuffer: () => Promise.resolve(url) }),
);

function soundOver(extra: Partial<SoundEnv> = {}) {
  FakeContext.made = [];
  fakeFetch.mockClear();
  const vibrate = vi.fn();
  const sound = createSound({ AudioContext: FakeContext as unknown as typeof AudioContext, fetch: fakeFetch as unknown as typeof fetch, vibrate, ...extra });
  return { sound, vibrate, context: () => FakeContext.made[0]!, nodes: (kind: string) => FakeContext.made[0]!.nodes.filter((n) => n.kind === kind).map((n) => n.node) };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('the Sound', () => {
  describe('unlocks', () => {
    it('with one context, made on the first touch and resumed while not running', () => {
      const { sound, context } = soundOver();
      expect(sound.audio()).toBeUndefined();
      sound.unlockAudio();
      sound.unlockAudio();
      expect(FakeContext.made).toHaveLength(1);
      expect(context().resumes).toBe(1);
      expect(sound.audio()).toBe(context());
      // Suspended again by the browser: the next touch resumes it.
      context().state = 'suspended';
      expect(sound.audio()).toBeUndefined();
      sound.unlockAudio();
      expect(context().resumes).toBe(2);
      // iOS Safari's own state, after speech or a call: resumed the same way.
      context().state = 'interrupted' as AudioContextState;
      sound.unlockAudio();
      expect(context().resumes).toBe(3);
    });

    it('quietly, where making a context throws', () => {
      const Throws = function () {
        throw new Error('no');
      } as unknown as typeof AudioContext;
      const { sound } = soundOver({ AudioContext: Throws });
      expect(() => sound.unlockAudio()).not.toThrow();
      expect(sound.audio()).toBeUndefined();
    });
  });

  describe('the Sound switch', () => {
    it('off: no context for recipes, no note, no buzz', () => {
      const { sound, vibrate, nodes } = soundOver();
      sound.unlockAudio();
      sound.setSoundEnabled(false);
      expect(sound.audio()).toBeUndefined();
      sound.note({ from: 440 });
      expect(nodes('oscillator')).toEqual([]);
      sound.buzz(20);
      expect(vibrate).not.toHaveBeenCalled();
      sound.setSoundEnabled(true);
      sound.buzz(20);
      expect(vibrate).toHaveBeenCalledWith(20);
    });
  });

  describe('a note', () => {
    it('glides from one frequency to another over its length, faded in and out', () => {
      const { sound, nodes, context } = soundOver();
      sound.unlockAudio();
      sound.note({ from: 300, to: 360, at: 0.5, length: 0.2, volume: 0.05, wave: 'triangle' });
      const [tone] = nodes('oscillator');
      const [gain] = nodes('gain');
      expect(tone!.type).toBe('triangle');
      expect(tone!.frequency.setValueAtTime).toHaveBeenCalledWith(300, 10.5);
      expect(tone!.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(360, 10.7);
      expect(tone!.start).toHaveBeenCalledWith(10.5);
      expect(tone!.stop.mock.calls[0]![0]).toBeCloseTo(10.72);
      expect(gain!.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.05, 10.51);
      expect(gain!.connect).toHaveBeenCalledWith(context().destination);
    });

    it('holds its frequency when given only one', () => {
      const { sound, nodes } = soundOver();
      sound.unlockAudio();
      sound.note({ from: 880 });
      expect(nodes('oscillator')[0]!.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(880, 10.12);
    });
  });

  describe('a clip', () => {
    it('decodes only the requested clip and shares its first load with plays, even across handles', async () => {
      const { sound, nodes } = soundOver();
      const tap = sound.clip('tap.ogg');
      await tap(); // Before a gesture: silence.
      sound.unlockAudio();
      for (let i = 0; i < 120; i++) sound.clip(`word-${i}.mp3`);
      expect(fakeFetch).not.toHaveBeenCalled();

      const prepared = tap.preload();
      const ended = vi.fn();
      const play = sound.clip('tap.ogg')().then(ended);
      expect(tap.ready()).toBe(false);
      await prepared;
      expect(fakeFetch).toHaveBeenCalledOnce();
      expect(nodes('source')).toHaveLength(1);
      const source = nodes('source')[0]!;
      expect(source.buffer).toEqual({ decoded: 'tap.ogg', duration: 0.5 });
      expect(source.start).toHaveBeenCalledOnce();
      expect(ended).not.toHaveBeenCalled();
      source.onended!();
      await play;
      expect(ended).toHaveBeenCalledOnce();
    });

    it('evicts the least recently used buffers without cutting off a playing clip', async () => {
      const { sound, nodes } = soundOver();
      sound.unlockAudio();
      const first = sound.clip('first.mp3');
      const second = sound.clip('second.mp3');
      await first.preload();
      await second.preload();
      for (let i = 0; i < 30; i++) await sound.clip(`${i}.mp3`).preload();
      const play = first();
      await sound.clip('more.mp3').preload();
      expect(first.ready()).toBe(true);
      expect(second.ready()).toBe(false);
      for (let i = 0; i < 32; i++) await sound.clip(`extra-${i}.mp3`).preload();
      expect(first.ready()).toBe(false);
      expect(first.time()).toBe(0);
      expect(nodes('source')[0]!.stop).not.toHaveBeenCalled();
      first.stop();
      await play;
      await second.preload();
      expect(second.ready()).toBe(true);
    });

    it('cancels waiting plays on stop or mute, even if it is unmuted before decoding finishes', async () => {
      const { sound, nodes } = soundOver();
      sound.unlockAudio();
      const clip = sound.clip('old.mp3');
      const stopped = clip();
      clip.stop();
      const muted = clip();
      sound.setSoundEnabled(false);
      await sound.clip('unused.mp3').preload();
      sound.setSoundEnabled(true);
      await Promise.all([stopped, muted, clip.preload()]);
      expect(fakeFetch).toHaveBeenCalledOnce();
      expect(nodes('source')).toEqual([]);
      const heard = clip();
      sound.setSoundEnabled(false);
      await heard;
      expect(nodes('source')[0]!.stop).toHaveBeenCalledOnce();
    });

    it('gives up on a stalled load, then retries on the next tap', async () => {
      vi.useFakeTimers();
      try {
        const { sound, nodes } = soundOver();
        sound.unlockAudio();
        fakeFetch.mockImplementationOnce(() => new Promise(() => {}));
        const tap = sound.clip('tap.mp3');
        const play = tap();
        await vi.advanceTimersByTimeAsync(2100);
        await play;
        expect(nodes('source')).toEqual([]);
        await tap.preload();
        expect(tap.ready()).toBe(true);
      } finally {
        vi.useRealTimers();
      }
    });

    it('says whether it can play now: decoded, with sound on and the context running', async () => {
      const { sound, context } = soundOver();
      const s = sound.clip('s.ogg');
      const bad = sound.clip('gone.ogg!');
      expect(s.ready()).toBe(false);
      sound.unlockAudio();
      await Promise.all([s.preload(), bad.preload()]);
      expect(s.ready()).toBe(true);
      expect(bad.ready()).toBe(false);
      sound.setSoundEnabled(false);
      expect(s.ready()).toBe(false);
      sound.setSoundEnabled(true);
      context().state = 'suspended';
      expect(s.ready()).toBe(false);
    });

    it('stops its guard timer when it ends', async () => {
      vi.useFakeTimers();
      try {
        const { sound, nodes } = soundOver();
        const s = sound.clip('s.ogg');
        sound.unlockAudio();
        await s.preload();
        void s();
        expect(vi.getTimerCount()).toBe(1);
        nodes('source')[0]!.onended!();
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('stops partway: every play of it ends at once and resolves', async () => {
      const { sound, nodes } = soundOver();
      const song = sound.clip('song.mp3');
      sound.unlockAudio();
      await song.preload();
      let ended = 0;
      void song().then(() => ended++);
      void song().then(() => ended++);
      song.stop();
      await settle();
      expect(ended).toBe(2);
      expect(nodes('source')).toHaveLength(2);
      for (const source of nodes('source')) expect(source.stop).toHaveBeenCalledOnce();
      expect(song.time()).toBeUndefined();
    });

    it('says how far into its latest play is being heard, the output delay allowed for', async () => {
      const { sound, nodes, context } = soundOver();
      const song = sound.clip('song.mp3');
      sound.unlockAudio();
      await song.preload();
      expect(song.time()).toBeUndefined();
      void song();
      context().currentTime = 12.5;
      context().outputLatency = 0.1;
      expect(song.time()).toBeCloseTo(2.4);
      // Not before it started.
      context().currentTime = 10;
      expect(song.time()).toBe(0);
      nodes('source')[0]!.onended!();
      expect(song.time()).toBeUndefined();
    });

    it('that fails to load stays silent', async () => {
      const { sound, nodes } = soundOver();
      sound.unlockAudio();
      await sound.clip('gone.ogg!')();
      expect(nodes('source')).toEqual([]);
    });

    it('is silent with sound off', async () => {
      const { sound, nodes } = soundOver();
      const tap = sound.clip('tap.ogg');
      sound.unlockAudio();
      await tap.preload();
      sound.setSoundEnabled(false);
      await tap();
      expect(nodes('source')).toEqual([]);
    });
  });

  it('cheers with the site’s jingle', async () => {
    const { sound, nodes } = soundOver();
    sound.cheer();
    sound.unlockAudio();
    sound.cheer();
    await settle();
    expect(nodes('source')).toHaveLength(1);
  });

  it('buzzes where the device can, and shrugs where it throws', () => {
    const { sound } = soundOver({ vibrate: () => {
      throw new Error('not allowed');
    } });
    expect(() => sound.buzz(10)).not.toThrow();
    const { sound: mute } = soundOver({ vibrate: undefined });
    expect(() => mute.buzz(10)).not.toThrow();
  });
});

// Node, with nothing stubbed, is the path this covers.
it('the Sound is quiet and safe where the browser has no Web Audio', () => {
  const sound = createSound({});
  sound.unlockAudio();
  sound.setSoundEnabled(true);
  expect(sound.audio()).toBeUndefined();
  sound.note({ from: 440 });
  sound.clip('x.ogg')();
  sound.cheer();
  sound.buzz(10);
});
