import type { Circuit } from '../circuit/types';
import { circuitSchema } from '../lib/projectSchema';

export interface SavedWork {
  circuit: Circuit;
  code: string;
  /** Kode board kedua (proyek dua board). */
  code2?: string;
}

const key = (slug: string) => `rangkai:proyek:${slug}`;

/** Simpan rangkaian dan kode yang diubah pengguna, per proyek. */
export function saveWork(slug: string, work: SavedWork): void {
  try {
    localStorage.setItem(key(slug), JSON.stringify(work));
  } catch {
    // Penyimpanan penuh atau diblokir: perubahan tetap ada selama halaman terbuka.
  }
}

export function loadSaved(slug: string): SavedWork | undefined {
  try {
    const raw = localStorage.getItem(key(slug));
    if (!raw) return undefined;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return undefined;
    const { circuit, code, code2 } = data as { circuit?: unknown; code?: unknown; code2?: unknown };
    const parsed = circuitSchema.safeParse(circuit);
    if (!parsed.success || typeof code !== 'string') return undefined;
    return { circuit: parsed.data as Circuit, code, ...(typeof code2 === 'string' ? { code2 } : {}) };
  } catch {
    return undefined;
  }
}

export function clearSaved(slug: string): void {
  try {
    localStorage.removeItem(key(slug));
  } catch {
    // diabaikan
  }
}
