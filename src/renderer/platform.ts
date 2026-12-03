/**
 * Platform layer: the same game runs in Electron (desktop) and in a plain browser (dev server,
 * phones). Everything platform-specific goes through here. (An Android build can add Capacitor
 * here later, the way Sakura Fortune does.)
 */
declare const __DEV__: boolean;

const electronApi = (window as any).emberRidge as undefined | { isDev?: boolean; quit(): void; toggleFullscreen(): Promise<boolean> };

export const isElectron = !!electronApi;
export const platformName = isElectron ? 'desktop' : 'web';

/** Debug tools: Electron dev runs / --debug, and the browser dev server. */
export const debugAllowed = isElectron ? !!electronApi!.isDev : typeof __DEV__ !== 'undefined' && __DEV__;

/** Key/value storage for the browser (localStorage). */
export const kv = {
  async get(key: string): Promise<string | null> {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  async set(key: string, value: string): Promise<void> {
    try { localStorage.setItem(key, value); } catch { /* storage full or blocked */ }
  },
};

export function toggleFullscreen() {
  if (isElectron) electronApi!.toggleFullscreen();
  else if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(() => {});
}

/** Tab hidden / shown. */
export function onPauseResume(pause: () => void, resume: () => void) {
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
}
