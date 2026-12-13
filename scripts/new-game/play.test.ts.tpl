// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { playScreen } from './play';

it('counts each star once, finishing only when all are lit', () => {
  const root = document.createElement('div');
  const finish = vi.fn();
  const corner = { gear: () => document.createElement('button'), open: vi.fn() };
  const leave = playScreen(root, 2, { corner, finish, back: vi.fn(), next: vi.fn() });
  const stars = root.querySelectorAll<HTMLButtonElement>('.star');
  stars[0]!.click();
  stars[0]!.click();
  expect(finish).not.toHaveBeenCalled();
  stars[1]!.click();
  expect(finish).toHaveBeenCalledOnce();
  leave();
});
