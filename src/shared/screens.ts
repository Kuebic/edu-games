// Practice and the level select return a view. Play screens return just a cleanup function (or nothing).
interface View {
  leave(): void;
  redraw?(): void;
}

/** Keep just the current screen. Only a view that supports redraw reacts when the Grown-up Corner closes. */
export function gameScreens(root: HTMLElement) {
  let current: View | undefined;

  function show(render: () => View | (() => void) | void): void {
    current?.leave();
    current = undefined;
    root.replaceChildren();
    const screen = render();
    if (screen) current = typeof screen === 'function' ? { leave: screen } : screen;
  }

  return { show, redraw: () => current?.redraw?.() };
}
