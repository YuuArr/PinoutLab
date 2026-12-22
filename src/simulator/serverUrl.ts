/**
 * Alamat server kompilasi. Untuk demo portofolio server dinyalakan sesekali (GitHub Codespaces) dan
 * alamatnya bisa berubah, jadi alamat bisa diberikan lewat tautan ?server=… dan disimpan di browser,
 * tanpa build ulang situs.
 */
export const SERVER_KEY = 'rangkai:server';
const FORGET = new Set(['', 'hapus']);

export type ServerSource = 'link' | 'saved' | 'build' | 'none';

interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Origin https (atau http untuk localhost), tanpa path; null bila bukan alamat server yang sah. */
export function normalizeServerUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null;
  return u.origin;
}

function attempt<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function resolveCompileUrl(opts: { buildUrl: string; search: string; storage: KeyValueStorage }): { url: string; source: ServerSource } {
  const { storage } = opts;
  const fromBuild = () => {
    const url = opts.buildUrl.replace(/\/+$/, '');
    return { url, source: url ? 'build' : 'none' } as const;
  };
  const param = new URLSearchParams(opts.search).get('server');
  if (param !== null) {
    if (FORGET.has(param.trim().toLowerCase())) {
      attempt(() => storage.removeItem(SERVER_KEY), undefined);
      return fromBuild();
    }
    const url = normalizeServerUrl(param);
    if (url) {
      attempt(() => storage.setItem(SERVER_KEY, url), undefined);
      return { url, source: 'link' };
    }
  }
  const saved = normalizeServerUrl(attempt(() => storage.getItem(SERVER_KEY), null) ?? '');
  if (saved) return { url: saved, source: 'saved' };
  return fromBuild();
}
