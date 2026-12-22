import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { installStaleReload, RELOAD_KEY } from '../../src/lib/staleReload';

describe('muat ulang otomatis saat file situs gagal dimuat', () => {
  let reload: ReturnType<typeof vi.fn<() => void>>;
  let remove: () => void;
  let now = 1_000_000;

  beforeEach(() => {
    sessionStorage.clear();
    reload = vi.fn<() => void>();
    remove = installStaleReload({ reload, now: () => now });
  });
  afterEach(() => remove());

  test('komponen Astro gagal dimuat → halaman dimuat ulang dan error tidak dicetak', () => {
    const e = new CustomEvent('astro:hydration-error', { cancelable: true, bubbles: true, detail: { error: new TypeError('Failed to fetch dynamically imported module: x.js') } });
    document.body.dispatchEvent(e);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(e.defaultPrevented).toBe(true);
  });

  test('vite:preloadError → dimuat ulang', () => {
    window.dispatchEvent(new Event('vite:preloadError', { cancelable: true }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('impor dinamis gagal di promise yang tidak ditangani → dimuat ulang', () => {
    const e = new Event('unhandledrejection') as PromiseRejectionEvent;
    Object.defineProperty(e, 'reason', { value: new TypeError('Failed to fetch dynamically imported module: https://situs/_astro/a.js') });
    window.dispatchEvent(e);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test('error lain tidak memicu muat ulang', () => {
    const e = new Event('unhandledrejection') as PromiseRejectionEvent;
    Object.defineProperty(e, 'reason', { value: new Error('Baris 3: Pembagian dengan nol.') });
    window.dispatchEvent(e);
    expect(reload).not.toHaveBeenCalled();
  });

  test('tidak memuat ulang terus-menerus bila file tetap gagal', () => {
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(sessionStorage.getItem(RELOAD_KEY)).toBe(String(now));
    now += 5_000;
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reload).toHaveBeenCalledTimes(1);
    now += 60_000;
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reload).toHaveBeenCalledTimes(2);
  });
});
