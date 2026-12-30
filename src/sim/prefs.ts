// Memori tetap ESP32 (pustaka Preferences, di atas NVS flash). Isinya dibawa UI dari satu
// "Jalankan" ke "Jalankan" berikutnya, jadi data tetap ada setelah board dinyalakan ulang.
import { z } from 'zod';
import type { SimEvent } from './protocol';

export type PrefType = 'int' | 'uint' | 'float' | 'bool' | 'str';

export const PrefValue = z.union([
  z.object({ t: z.enum(['int', 'uint', 'float', 'bool']), v: z.number() }),
  z.object({ t: z.literal('str'), v: z.string().max(4000) }),
]);
export type PrefValue = z.infer<typeof PrefValue>;

/** namespace → key → nilai. */
export const PrefData = z.record(z.string().max(15), z.record(z.string().max(15), PrefValue));
export type PrefData = z.infer<typeof PrefData>;

/** Batas NVS ESP32: nama namespace dan key paling panjang 15 karakter. */
const MAX_NAME = 15;
/** Perkiraan jumlah entri di partisi NVS 20 KB bawaan. */
const NVS_ENTRIES = 630;

interface Handle {
  ns: string;
  readOnly: boolean;
  open: boolean;
}

export class PrefStore {
  private readonly data: PrefData;
  private readonly handles: Handle[] = [];
  private dirty = false;

  constructor(
    initial: PrefData = {},
    private readonly warn: (message: string) => void = () => undefined,
  ) {
    this.data = structuredClone(initial);
  }

  /** prefs.begin(namespace, readOnly) → nomor handle, atau -1 bila nama tidak sah. */
  begin(ns: string, readOnly: boolean): number {
    if (!ns || ns.length > MAX_NAME) {
      this.warn(`Preferences.begin("${ns}") gagal: nama namespace harus 1–${MAX_NAME} karakter.`);
      return -1;
    }
    this.handles.push({ ns, readOnly, open: true });
    return this.handles.length - 1;
  }

  end(h: number): void {
    const handle = this.handles[h];
    if (handle) handle.open = false;
  }

  private space(h: number, write: boolean, what: string): Record<string, PrefValue> | undefined {
    const handle = this.handles[h];
    if (!handle?.open) {
      this.warn(`Preferences.${what}() dipanggil sebelum prefs.begin("nama"). Panggil begin() dulu di setup().`);
      return undefined;
    }
    if (write && handle.readOnly) {
      this.warn(`Preferences.${what}() gagal: namespace "${handle.ns}" dibuka read-only (begin dengan true).`);
      return undefined;
    }
    return (this.data[handle.ns] ??= {});
  }

  /** put…(): hasil = jumlah byte yang ditulis, 0 bila gagal. */
  put(h: number, key: string, value: PrefValue, bytes: number): number {
    const sp = this.space(h, true, 'put');
    if (!sp) return 0;
    if (!key || key.length > MAX_NAME) {
      this.warn(`Key "${key}" tidak bisa disimpan: panjang key Preferences paling banyak ${MAX_NAME} karakter.`);
      return 0;
    }
    const old = sp[key];
    if (!old || old.t !== value.t || old.v !== value.v) {
      sp[key] = value;
      this.dirty = true;
    }
    return bytes;
  }

  /** get…(): nilai tersimpan bila jenisnya sama, selain itu undefined (pemanggil memakai nilai default). */
  get(h: number, key: string, type: PrefType): PrefValue | undefined {
    const v = this.space(h, false, 'get')?.[key];
    return v?.t === type ? v : undefined;
  }

  isKey(h: number, key: string): boolean {
    return this.space(h, false, 'isKey')?.[key] !== undefined;
  }

  remove(h: number, key: string): boolean {
    const sp = this.space(h, true, 'remove');
    if (!sp || !(key in sp)) return false;
    delete sp[key];
    this.dirty = true;
    return true;
  }

  clear(h: number): boolean {
    const sp = this.space(h, true, 'clear');
    if (!sp) return false;
    if (Object.keys(sp).length) this.dirty = true;
    for (const k of Object.keys(sp)) delete sp[k];
    return true;
  }

  freeEntries(): number {
    const used = Object.values(this.data).reduce((n, sp) => n + Object.keys(sp).length, 0);
    return Math.max(0, NVS_ENTRIES - used);
  }

  /** Isi terbaru untuk UI bila ada perubahan sejak panggilan sebelumnya. */
  takeChange(): SimEvent | undefined {
    if (!this.dirty) return undefined;
    this.dirty = false;
    const data: PrefData = {};
    for (const [ns, sp] of Object.entries(this.data)) if (Object.keys(sp).length) data[ns] = { ...sp };
    return { t: 'prefs', data };
  }
}
