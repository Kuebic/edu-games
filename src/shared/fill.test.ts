// @vitest-environment happy-dom
// The filling screen as a keyboard or a switch plays it: Tiles pressed with click(). A drag needs a real
// layout, so only the tap is tested here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fillRounds, FLY_MS, HELP_MS, type FillGame, type FillResult, type FillRound } from './fill';
import { IDLE_MS, playStage } from './sort';

const gap = (key: string) => ({ key, given: false });
const given = (key: string) => ({ key, given: true });

function setup(round: FillRound<string>, extra: Partial<FillGame<string>> = {}) {
  const root = document.createElement('div');
  document.body.replaceChildren(root);
  const stage = playStage(root, { back: vi.fn(), tools: [], confetti: { glyphs: ['✨'] } });
  const calls: string[] = [];
  let result: FillResult | undefined;
  const game: FillGame<string> = {
    next: () => round,
    face(key) {
      const b = document.createElement('b');
      b.textContent = key;
      return b;
    },
    tapped: (key) => calls.push(`tapped ${key}`),
    placed: (key, last) => calls.push(`placed ${key}${last ? ' last' : ''}`),
    missed: (key) => calls.push(`missed ${key}`),
    nudged: (key, n) => calls.push(`nudged ${key} ${n}`),
    hush: () => {},
    finish: async (r) => {
      result = r;
    },
    card: () => ({ art: document.createElement('i'), text: 'Well done' }),
    ...extra,
  };
  const leave = fillRounds(stage, game);
  const tile = (key: string) => [...root.querySelectorAll<HTMLButtonElement>('.site-fill-tile')].find((t) => t.textContent === key && !t.classList.contains('site-fill-used'))!;
  const press = (key: string) => tile(key).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
  const slots = () => [...root.querySelectorAll('.site-fill-slot')].map((s) => s.textContent);
  return { root, leave, calls, press, tile, slots, result: () => result };
}

const ABC: FillRound<string> = { rows: [[given('A'), gap('B'), given('C'), gap('D')]], tiles: ['D', 'X', 'B'] };

let leave: () => void;
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  leave();
  vi.useRealTimers();
});

describe('the filling screen', () => {
  it('draws the given Slots, leaves the Gaps empty, and lights the first Gap', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    expect(t.slots()).toEqual(['A', '', 'C', '']);
    expect(t.root.querySelectorAll('.site-fill-gap')).toHaveLength(2);
    expect(t.root.querySelectorAll('.site-fill-next')).toHaveLength(1);
    expect(t.root.querySelector('.site-fill-next')).toBe(t.root.querySelectorAll('.site-fill-slot')[1]);
    expect([...t.root.querySelectorAll('.site-fill-tile')].map((e) => e.textContent)).toEqual(['D', 'X', 'B']);
  });

  it('takes no tap until the Round has opened', () => {
    const t = setup(ABC);
    leave = t.leave;
    t.press('B');
    expect(t.calls).toEqual([]);
  });

  it('puts the right Tile into the glowing Gap, says it, and lights the next', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    t.press('B');
    expect(t.calls).toEqual(['tapped B', 'placed B']);
    expect(t.slots()).toEqual(['A', 'B', 'C', '']);
    expect(t.root.querySelector('.site-fill-next')).toBe(t.root.querySelectorAll('.site-fill-slot')[3]);
    expect(t.root.querySelectorAll('.site-fill-used')).toHaveLength(1);
  });

  it('takes the next Tile at once, without waiting for the last to land', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    t.press('B');
    t.press('D');
    expect(t.slots()).toEqual(['A', 'B', 'C', 'D']);
    expect(t.calls.at(-1)).toBe('placed D last');
  });

  it('shakes a Tile that belongs in a later Gap, and says its name all the same', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    t.press('D');
    expect(t.calls).toEqual(['tapped D', 'missed D']);
    expect(t.slots()).toEqual(['A', '', 'C', '']);
    expect(t.tile('D').classList.contains('site-fill-nope')).toBe(true);
  });

  it('lights the right Tile after two Misses on one Gap, and puts it in by itself', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    t.press('X');
    t.press('D');
    expect(t.tile('B').classList.contains('site-fill-lit')).toBe(true);
    t.press('X');
    expect(t.calls.filter((c) => c.startsWith('missed'))).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(HELP_MS);
    expect(t.slots()).toEqual(['A', 'B', 'C', '']);
    // She hears what it was, though she didn't tap it.
    expect(t.calls.slice(-2)).toEqual(['tapped B', 'placed B']);
  });

  it('says a Slot that shows something when it’s tapped, given or filled, and takes no turn for it', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    const slot = (i: number) => t.root.querySelectorAll('.site-fill-slot')[i]!;
    const tap = (i: number) => slot(i).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    tap(0);
    expect(t.calls).toEqual(['tapped A']);
    expect(slot(0).classList.contains('site-fill-hop')).toBe(true);
    // An empty Gap has nothing to say.
    tap(1);
    expect(t.calls).toEqual(['tapped A']);
    t.press('B');
    tap(1);
    expect(t.calls).toEqual(['tapped A', 'tapped B', 'placed B', 'tapped B']);
    expect(t.slots()).toEqual(['A', 'B', 'C', '']);
    expect(t.root.querySelector('.site-fill-next')).toBe(slot(3));
  });

  it('ends the Round when the rows are full, with what went wrong, then the card and Next', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    t.press('X');
    t.press('B');
    t.press('D');
    await vi.advanceTimersByTimeAsync(FLY_MS + 200);
    expect(t.result()).toEqual({ misses: 1, helped: 0 });
    expect(t.root.querySelector('.site-sort-cheer')).not.toBeNull();
    // Next waits a moment behind the card (NEXT_MS).
    await vi.advanceTimersByTimeAsync(1000);
    t.root.querySelector<HTMLButtonElement>('.site-next')!.click();
    await vi.advanceTimersByTimeAsync(400);
    expect(t.slots()).toEqual(['A', '', 'C', '']);
  });

  it('nudges the glowing Gap when she is still, and lights its Tile on the third', async () => {
    const t = setup(ABC);
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400 + IDLE_MS);
    expect(t.calls).toEqual(['nudged B 1']);
    await vi.advanceTimersByTimeAsync(IDLE_MS * 2);
    expect(t.calls).toEqual(['nudged B 1', 'nudged B 2', 'nudged B 3']);
    expect(t.tile('B').classList.contains('site-fill-lit')).toBe(true);
  });

  it('waits for the opening, and shows the prompt above the rows', async () => {
    let open!: () => void;
    const prompt = document.createElement('button');
    const t = setup(ABC, { prompt: () => prompt, opening: () => new Promise<void>((r) => (open = r)) });
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    expect(t.root.querySelector('.site-fill-prompt')!.firstChild).toBe(prompt);
    t.press('B');
    expect(t.calls).toEqual([]);
    open();
    await vi.advanceTimersByTimeAsync(0);
    t.press('B');
    expect(t.calls).toEqual(['tapped B', 'placed B']);
  });

  it('lays the Tray out in seats, the keys that are not wanted faint and dead', async () => {
    const t = setup({ ...ABC, tiles: ['B', 'D'], seats: [['A', 'B'], ['C', 'D']] });
    leave = t.leave;
    await vi.advanceTimersByTimeAsync(400);
    expect(t.root.querySelectorAll('.site-fill-key-row')).toHaveLength(2);
    const off = [...t.root.querySelectorAll<HTMLButtonElement>('.site-fill-off')];
    expect(off.map((e) => e.textContent)).toEqual(['A', 'C']);
    expect(off.every((e) => e.disabled)).toBe(true);
    t.press('B');
    expect(t.slots()).toEqual(['A', 'B', 'C', '']);
  });
});
