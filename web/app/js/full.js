// Full screen. A browser only allows it after a tap, click or key press, so the first one in the app turns it on.
// Leaving full screen is remembered, and then the app no longer asks for it by itself. Installed on a phone, the app opens full screen (manifest).
import { isPreview } from './store.js';
const d = document, el = d.documentElement, KEY = 'gm.app.full', ask = el.requestFullscreen || el.webkitRequestFullscreen, quit = d.exitFullscreen || d.webkitExitFullscreen;
const get = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set = (v) => { try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ } };
export const isFull = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
export const canFull = !!ask && (d.fullscreenEnabled ?? d.webkitFullscreenEnabled ?? false);
const enter = async () => { try { await ask.call(el, { navigationUI: 'hide' }); return true; } catch { return false; } };
export function toggleFull() { if (isFull()) { set('off'); quit.call(d); } else { set('on'); enter(); } }
export function startFull(onChange) {
  if (!canFull) return; let was = false, leaving = false;
  addEventListener('pagehide', () => { leaving = true; });
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(n, () => { const f = isFull(); if (was && !f && !leaving && d.visibilityState === 'visible') set('off'); was = f; onChange(f); });
  onChange(isFull());
  if (isPreview || get() === 'off' || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches || self !== top) return;
  const first = (e) => {
    if (e.type === 'keydown' && ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
    const a = e.target.closest?.('a[href]'); if (a && !a.getAttribute('href').startsWith('#')) return;   // leaving the app or calling for help
    if (e.target.closest?.('[data-full]')) return off(); off(); if (!isFull()) enter();
  }, off = () => { removeEventListener('click', first, true); removeEventListener('keydown', first, true); };
  addEventListener('click', first, true); addEventListener('keydown', first, true);
}
