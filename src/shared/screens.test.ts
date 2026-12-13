// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { gameScreens } from './screens';

it('redraws only the current view and lets each screen clean up before detaching it', () => {
  const root = document.createElement('div');
  const { show, redraw } = gameScreens(root);
  const events: string[] = [];
  show(() => {
    root.textContent = 'Practice';
    return { leave: () => events.push('leave ' + root.textContent), redraw: () => events.push('redraw') };
  });
  redraw();
  show(() => {
    expect(root.childNodes).toHaveLength(0);
    root.textContent = 'Play';
    return () => events.push('leave ' + root.textContent);
  });
  redraw();
  show(() => {});
  show(() => {});
  expect(events).toEqual(['redraw', 'leave Practice', 'leave Play']);
});
