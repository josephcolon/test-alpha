/**
 * Offline layer: registers the precaching service worker that the build
 * generates (vite-plugin-pwa, workbox). Production only, so the dev server
 * and the harness pages never get a stale cache.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const base = import.meta.env.BASE_URL;
  const register = (): void => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
      /* offline play is a bonus; the game itself never needs the network */
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
