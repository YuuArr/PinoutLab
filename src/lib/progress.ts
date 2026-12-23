/** Progres belajar disimpan di browser pengguna saja (localStorage), tanpa akun. */
export const PROGRESS_KEY = 'rangkai:selesai';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadDone(store: Store | undefined): Set<string> {
  try {
    const raw = store?.getItem(PROGRESS_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    // Data rusak atau penyimpanan diblokir (mode privat): mulai dari kosong.
    return new Set();
  }
}

/** Tandai atau batalkan tanda selesai; mengembalikan himpunan baru. */
export function setDone(store: Store | undefined, slug: string, done: boolean): Set<string> {
  const next = new Set(loadDone(store));
  if (done) next.add(slug);
  else next.delete(slug);
  try {
    store?.setItem(PROGRESS_KEY, JSON.stringify([...next].sort()));
  } catch {
    // Penyimpanan penuh atau diblokir: tanda hanya berlaku sampai halaman ditutup.
  }
  return next;
}
