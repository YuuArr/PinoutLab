import type { CompileBoard } from '../sim/boards';

export interface CompileError {
  line: number;
  message: string;
  hint: string;
}

export type ProgramFormat = 'wasm' | 'hex';
export type CompileOutcome =
  | { ok: true; interpret?: false; format: ProgramFormat; data: Uint8Array }
  /** Tanpa server: kode dijalankan penerjemah di browser. note berisi alasan bila server sebenarnya diharapkan ada. */
  | { ok: true; interpret: true; note: string }
  | { ok: false; errors: CompileError[] };

export interface CompileCache {
  get(hash: string): Promise<{ format: ProgramFormat; data: Uint8Array } | undefined>;
  put(hash: string, format: ProgramFormat, data: Uint8Array): Promise<void>;
}

export interface CompileDeps {
  fetch: typeof fetch;
  cache: CompileCache;
  /** Alamat server kompilasi (lihat serverUrl.ts), tanpa garis miring di akhir. */
  url: string;
  onStatus: (status: string) => void;
}

export interface ProgramRequest {
  board: CompileBoard;
  source: string;
  /** Hasil precompile kode bawaan proyek, dari public/compiled/manifest.json. */
  builtin?: { slug: string; hash: string; format: ProgramFormat };
}

export const SLOW_STATUS = 'Menyalakan server kompilasi… (bisa ± 1 menit)';
/** Server gratis tidur bila lama tak dipakai; setelah 3 detik tunggu, beri tahu pengguna. */
const SLOW_AFTER_MS = 3000;
const TIMEOUT_MS = 120_000;

const fail = (message: string): CompileOutcome => ({ ok: false, errors: [{ line: 0, message, hint: '' }] });
const interpret = (note = ''): CompileOutcome => ({ ok: true, interpret: true, note });

/** sha256(board \0 source) — sama dengan sourceHash di server dan manifest. */
export async function sha256(board: string, source: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${board}\u0000${source}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function getProgram(req: ProgramRequest, deps: CompileDeps): Promise<CompileOutcome> {
  const hash = await sha256(req.board, req.source);
  if (req.builtin && req.builtin.hash === hash) {
    const res = await deps.fetch(`/compiled/${req.builtin.slug}.${req.builtin.format}`);
    if (res.ok) return { ok: true, format: req.builtin.format, data: new Uint8Array(await res.arrayBuffer()) };
  }
  const cached = await deps.cache.get(hash);
  if (cached) return { ok: true, ...cached };
  if (!deps.url) return interpret();

  deps.onStatus('Mengompilasi…');
  const slow = setTimeout(() => deps.onStatus(SLOW_STATUS), SLOW_AFTER_MS);
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const res = await deps.fetch(`${deps.url}/compile`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ board: req.board, source: req.source }),
      signal: abort.signal,
    });
    const body = (await res.json()) as { ok: boolean; format?: ProgramFormat; data?: string; errors?: CompileError[] };
    if (!body.ok || !body.format || !body.data) return body.errors?.length ? { ok: false, errors: body.errors } : fail(`Server menjawab ${res.status}.`);
    const data = fromBase64(body.data);
    await deps.cache.put(hash, body.format, data);
    return { ok: true, format: body.format, data };
  } catch {
    return interpret('Server kompilasi tidak bisa dihubungi, jadi kode dijalankan dengan penerjemah di browser.');
  } finally {
    clearTimeout(slow);
    clearTimeout(timeout);
  }
}

export function memoryCache(): CompileCache {
  const m = new Map<string, { format: ProgramFormat; data: Uint8Array }>();
  return {
    get: async (h) => m.get(h),
    put: async (h, format, data) => void m.set(h, { format, data }),
  };
}

const DB = 'rangkai-compile';
const STORE = 'programs';

/** Cache hasil kompilasi di IndexedDB; jatuh ke memori bila IndexedDB tidak tersedia. */
export function idbCache(): CompileCache {
  if (typeof indexedDB === 'undefined') return memoryCache();
  const open = () =>
    new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  const tx = async <T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  };
  const fallback = memoryCache();
  return {
    async get(h) {
      try {
        return (await tx('readonly', (s) => s.get(h))) ?? (await fallback.get(h));
      } catch {
        return fallback.get(h);
      }
    },
    async put(h, format, data) {
      try {
        await tx('readwrite', (s) => s.put({ format, data }, h));
      } catch {
        await fallback.put(h, format, data);
      }
    },
  };
}
