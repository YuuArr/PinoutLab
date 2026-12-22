import { describe, expect, test } from 'vitest';
import { resolveCompileUrl, SERVER_KEY } from '../../src/simulator/serverUrl';

function memoryStorage(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
}

const CS = 'https://yuuarr-abc-7860.app.github.dev';

describe('alamat server kompilasi', () => {
  test('tanpa parameter dan tanpa simpanan memakai alamat build', () => {
    const s = memoryStorage();
    expect(resolveCompileUrl({ buildUrl: 'https://build.example', search: '', storage: s })).toEqual({ url: 'https://build.example', source: 'build' });
    expect(resolveCompileUrl({ buildUrl: '', search: '', storage: s })).toEqual({ url: '', source: 'none' });
  });

  test('?server= dipakai, disimpan, dan garis miring akhir dibuang', () => {
    const s = memoryStorage();
    expect(resolveCompileUrl({ buildUrl: '', search: `?proyek=rk-030&server=${encodeURIComponent(CS + '/')}`, storage: s })).toEqual({ url: CS, source: 'link' });
    expect(s.data.get(SERVER_KEY)).toBe(CS);
    expect(resolveCompileUrl({ buildUrl: 'https://build.example', search: '?proyek=rk-030', storage: s })).toEqual({ url: CS, source: 'saved' });
  });

  test('?server=hapus melupakan alamat tersimpan', () => {
    const s = memoryStorage({ [SERVER_KEY]: CS });
    expect(resolveCompileUrl({ buildUrl: '', search: '?server=hapus', storage: s })).toEqual({ url: '', source: 'none' });
    expect(s.data.has(SERVER_KEY)).toBe(false);
  });

  test('alamat yang bukan https (kecuali localhost) ditolak dan tidak disimpan', () => {
    const s = memoryStorage();
    for (const bad of ['http://evil.example', 'javascript:alert(1)', 'ftp://x', 'bukan alamat']) {
      expect(resolveCompileUrl({ buildUrl: '', search: `?server=${encodeURIComponent(bad)}`, storage: s }).source).toBe('none');
    }
    expect(s.data.size).toBe(0);
    expect(resolveCompileUrl({ buildUrl: '', search: '?server=http://localhost:7860', storage: s })).toEqual({ url: 'http://localhost:7860', source: 'link' });
  });

  test('alamat dengan path atau query dipangkas ke origin', () => {
    const s = memoryStorage();
    expect(resolveCompileUrl({ buildUrl: '', search: `?server=${encodeURIComponent(CS + '/health?x=1')}`, storage: s }).url).toBe(CS);
  });

  test('penyimpanan yang tidak bisa dipakai tidak membuat halaman gagal', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
    expect(resolveCompileUrl({ buildUrl: '', search: `?server=${CS}`, storage: broken })).toEqual({ url: CS, source: 'link' });
    expect(resolveCompileUrl({ buildUrl: 'https://b.example', search: '', storage: broken })).toEqual({ url: 'https://b.example', source: 'build' });
  });
});
