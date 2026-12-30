import { describe, expect, test } from 'vitest';
import { PrefData, PrefStore } from '../../src/sim/prefs';

describe('PrefStore (Preferences ESP32)', () => {
  test('nilai tersimpan dibaca kembali menurut jenisnya; jenis lain memakai default', () => {
    const s = new PrefStore();
    const h = s.begin('absen', false);
    expect(s.put(h, 'jumlah', { t: 'int', v: 3 }, 4)).toBe(4);
    expect(s.get(h, 'jumlah', 'int')).toEqual({ t: 'int', v: 3 });
    expect(s.get(h, 'jumlah', 'str')).toBeUndefined();
    expect(s.isKey(h, 'jumlah')).toBe(true);
    expect(s.isKey(h, 'lain')).toBe(false);
  });

  test('isi awal dari UI dipakai, perubahan dilaporkan sekali', () => {
    const s = new PrefStore({ absen: { jumlah: { t: 'int', v: 7 } } });
    const h = s.begin('absen', false);
    expect(s.get(h, 'jumlah', 'int')?.v).toBe(7);
    expect(s.takeChange()).toBeUndefined();
    s.put(h, 'jumlah', { t: 'int', v: 8 }, 4);
    expect(s.takeChange()).toEqual({ t: 'prefs', data: { absen: { jumlah: { t: 'int', v: 8 } } } });
    expect(s.takeChange()).toBeUndefined();
    s.put(h, 'jumlah', { t: 'int', v: 8 }, 4);
    expect(s.takeChange()).toBeUndefined();
  });

  test('read-only, key terlalu panjang, dan tanpa begin() gagal dengan peringatan', () => {
    const warns: string[] = [];
    const s = new PrefStore({}, (m) => warns.push(m));
    const ro = s.begin('cfg', true);
    expect(s.put(ro, 'a', { t: 'bool', v: 1 }, 1)).toBe(0);
    const h = s.begin('cfg', false);
    expect(s.put(h, 'key_yang_terlalu_panjang', { t: 'int', v: 1 }, 4)).toBe(0);
    s.end(h);
    expect(s.put(h, 'a', { t: 'int', v: 1 }, 4)).toBe(0);
    expect(s.begin('', false)).toBe(-1);
    expect(warns).toHaveLength(4);
  });

  test('remove dan clear hanya menyentuh namespace yang dibuka', () => {
    const s = new PrefStore({ a: { x: { t: 'int', v: 1 }, y: { t: 'str', v: 'hai' } }, b: { z: { t: 'float', v: 1.5 } } });
    const h = s.begin('a', false);
    expect(s.remove(h, 'x')).toBe(true);
    expect(s.remove(h, 'x')).toBe(false);
    expect(s.clear(h)).toBe(true);
    expect(s.takeChange()).toEqual({ t: 'prefs', data: { b: { z: { t: 'float', v: 1.5 } } } });
  });

  test('skema PrefData menolak isi rusak dari localStorage', () => {
    expect(PrefData.safeParse({ ns: { k: { t: 'int', v: 'x' } } }).success).toBe(false);
    expect(PrefData.safeParse({ ns: { k: { t: 'str', v: 'ok' } } }).success).toBe(true);
  });
});
