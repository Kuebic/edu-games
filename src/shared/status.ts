// What a grown-up can check on this device. No polling: the Corner listens only while open.
export interface Status<T> {
  readonly value: T;
  /** Show the current value and any changes. Returns the function to stop listening. */
  watch(show: (value: T) => void): () => void;
}

export function createStatus<T>(value: T) {
  const changes = new EventTarget();
  const status: Status<T> = {
    get value() { return value; },
    watch(show) {
      const render = () => show(value);
      render();
      changes.addEventListener('change', render);
      return () => changes.removeEventListener('change', render);
    },
  };
  function set(next: T): void {
    if (next === value) return;
    value = next;
    changes.dispatchEvent(new Event('change'));
  }
  return { status, set };
}

/** One offline install for the whole site. The dev server doesn't register a worker. */
export type OfflineStatus = 'preparing' | 'ready' | 'unsupported' | 'error' | 'updating';
export const { status: offlineStatus, set: setOfflineStatus } = createStatus<OfflineStatus>(
  import.meta.env.DEV ? 'unsupported' : 'preparing',
);
export const buildId = import.meta.env.VITE_BUILD_ID || 'dev';
