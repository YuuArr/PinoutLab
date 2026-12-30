import type { Circuit } from '../circuit/types';
import { PrefData } from '../sim/prefs';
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

const prefsKey = (slug: string) => `rangkai:memori:${slug}`;

/** Isi Preferences (memori tetap ESP32) per proyek, supaya bertahan saat halaman dibuka lagi. */
export function savePrefs(slug: string, data: PrefData): void {
  try {
    if (Object.keys(data).length) localStorage.setItem(prefsKey(slug), JSON.stringify(data));
    else localStorage.removeItem(prefsKey(slug));
  } catch {
    // Penyimpanan penuh atau diblokir: memori tetap ada selama halaman terbuka.
  }
}

export function loadPrefs(slug: string): PrefData {
  try {
    const raw = localStorage.getItem(prefsKey(slug));
    if (!raw) return {};
    const parsed = PrefData.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}
