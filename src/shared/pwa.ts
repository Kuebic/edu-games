import { setOfflineStatus } from './status';

/** The shell registers from every page. Games never reload for an update, even in another tab. */
export function registerOffline(): void {
  // Some private/embedded contexts throw even when accessing the property.
  let service: ServiceWorkerContainer;
  try {
    service = navigator.serviceWorker;
  } catch {
    return setOfflineStatus('unsupported');
  }
  if (!service) return setOfflineStatus('unsupported');

  const hub = location.pathname === '/';
  let controlled = Boolean(service.controller);
  if (controlled) setOfflineStatus('ready');
  service.addEventListener('controllerchange', () => {
    if (!service.controller) return;
    if (hub && controlled) location.reload();
    controlled = true;
    setOfflineStatus('ready');
  });

  function watch(registration: ServiceWorkerRegistration): void {
    const check = () => {
      if (registration.waiting && registration.active) {
        setOfflineStatus('updating');
        if (hub) registration.waiting.postMessage({ type: 'AT_HUB' });
      } else if (registration.active?.state === 'activated') {
        setOfflineStatus(registration.installing ? 'updating' : 'ready');
      } else if (!registration.installing && !registration.active) {
        setOfflineStatus('error');
      }
    };
    const installing = () => {
      registration.installing?.addEventListener('statechange', check);
      check();
    };
    registration.addEventListener('updatefound', installing);
    if (hub) {
      // A Game in another tab may have closed since the worker first asked to activate.
      window.addEventListener('pageshow', check);
      window.addEventListener('focus', check);
    }
    installing();
  }

  void service.register('/sw.js').then(watch).catch(() => {
    // A failed update check while disconnected doesn't invalidate an existing install.
    setOfflineStatus(service.controller ? 'ready' : 'error');
  });
}
