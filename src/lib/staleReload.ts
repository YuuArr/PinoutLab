// Sesaat setelah deploy baru, file JavaScript situs bisa belum tersedia di semua server Cloudflare,
// atau halaman lama di cache menunjuk file yang sudah diganti. Halaman dimuat ulang sekali agar
// pengunjung tidak melihat simulator kosong.

export const RELOAD_KEY = 'rangkai-stale-reload';
/** Dalam jeda ini, kegagalan berikutnya tidak memuat ulang lagi (mencegah putaran tanpa akhir). */
const MIN_INTERVAL_MS = 30_000;
const CHUNK_ERROR = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i;

interface Options {
  reload?: () => void;
  now?: () => number;
}

function lastReload(): number {
  try {
    return Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
  } catch {
    return 0;
  }
}

function markReload(at: number): void {
  try {
    sessionStorage.setItem(RELOAD_KEY, String(at));
  } catch {
    // sessionStorage tidak tersedia (mode privat ketat): tetap muat ulang sekali.
  }
}

/** Pasang penangkap kegagalan muat file. Mengembalikan fungsi untuk melepasnya. */
export function installStaleReload({ reload = () => location.reload(), now = Date.now }: Options = {}): () => void {
  const tryReload = (e: Event): void => {
    const t = now();
    if (t - lastReload() < MIN_INTERVAL_MS) return;
    markReload(t);
    e.preventDefault();
    reload();
  };
  const onHydration = (e: Event) => {
    const error = (e as CustomEvent<{ error?: unknown }>).detail?.error;
    if (error instanceof Error && !CHUNK_ERROR.test(error.message)) return;
    tryReload(e);
  };
  const onRejection = (e: PromiseRejectionEvent) => {
    const reason: unknown = e.reason;
    if (reason instanceof Error && CHUNK_ERROR.test(reason.message)) tryReload(e);
  };
  document.addEventListener('astro:hydration-error', onHydration);
  window.addEventListener('vite:preloadError', tryReload);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    document.removeEventListener('astro:hydration-error', onHydration);
    window.removeEventListener('vite:preloadError', tryReload);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
