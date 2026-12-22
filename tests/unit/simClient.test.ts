import { afterEach, describe, expect, test, vi } from 'vitest';
import { getProgram, memoryCache, sha256, SLOW_STATUS, type CompileDeps } from '../../src/simulator/compileClient';
import { clearSaved, loadSaved, saveWork } from '../../src/simulator/storage';
import type { Circuit } from '../../src/circuit/types';

const circuit: Circuit = { parts: [{ id: 'uno', type: 'arduino-uno-r3', x: 0, y: 0 }], wires: [] };

describe('storage', () => {
  afterEach(() => localStorage.clear());

  test('simpan lalu muat kembali rangkaian dan kode per proyek', () => {
    saveWork('rk-010', { circuit, code: 'void setup(){}' });
    expect(loadSaved('rk-010')).toEqual({ circuit, code: 'void setup(){}' });
    expect(loadSaved('rk-013')).toBeUndefined();
  });

  test('data rusak diabaikan, dan clearSaved mengembalikan ke bawaan', () => {
    localStorage.setItem('rangkai:proyek:rk-010', '{"circuit":{"parts":"x"}}');
    expect(loadSaved('rk-010')).toBeUndefined();
    saveWork('rk-010', { circuit, code: 'x' });
    clearSaved('rk-010');
    expect(loadSaved('rk-010')).toBeUndefined();
  });
});

const hex = new TextEncoder().encode(':00000001FF\n');
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

function deps(fetchImpl: (url: string, init?: RequestInit) => Promise<Response>, extra: Partial<CompileDeps> = {}): CompileDeps & { statuses: string[] } {
  const statuses: string[] = [];
  return { fetch: fetchImpl as typeof fetch, cache: memoryCache(), url: 'https://server.test', onStatus: (s) => statuses.push(s), statuses, ...extra };
}

describe('compileClient', () => {
  afterEach(() => vi.useRealTimers());

  test('kode bawaan memakai public/compiled bila hash manifest cocok', async () => {
    const calls: string[] = [];
    const d = deps(async (url) => {
      calls.push(url);
      return new Response(hex);
    });
    const { sha256 } = await import('../../src/simulator/compileClient');
    const hash = await sha256('uno', 'kode');
    const r = await getProgram({ board: 'uno', source: 'kode', builtin: { slug: 'rk-010', hash, format: 'hex' } }, d);
    expect(r).toMatchObject({ ok: true, format: 'hex' });
    expect(calls).toEqual(['/compiled/rk-010.hex']);
  });

  test('kode diubah dikompilasi di server lalu disimpan di cache', async () => {
    let n = 0;
    const d = deps(async (url, init) => {
      n++;
      expect(url).toBe('https://server.test/compile');
      expect(JSON.parse(String(init?.body))).toEqual({ board: 'uno', source: 'baru' });
      return ok({ ok: true, format: 'hex', data: btoa(':00000001FF\n'), hash: 'x' });
    });
    const a = await getProgram({ board: 'uno', source: 'baru' }, d);
    const b = await getProgram({ board: 'uno', source: 'baru' }, d);
    expect(a).toMatchObject({ ok: true, format: 'hex' });
    expect(b).toEqual(a);
    expect(n).toBe(1);
  });

  test('error kompilasi diteruskan apa adanya', async () => {
    const errors = [{ line: 3, message: "'x' belum dikenal", hint: '' }];
    const d = deps(async () => ok({ ok: false, errors }));
    expect(await getProgram({ board: 'uno', source: 'salah' }, d)).toEqual({ ok: false, errors });
  });

  test('status "Menyalakan server…" muncul setelah 3 detik menunggu', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let release!: (r: Response) => void;
    const d = deps(() => new Promise<Response>((res) => (release = res)));
    const pending = getProgram({ board: 'uno', source: 'lambat' }, d);
    // sha256 memakai crypto.subtle (I/O asli): tunggu sampai permintaan benar-benar terkirim.
    while (!d.statuses.includes('Mengompilasi…')) await new Promise((r) => setImmediate(r));
    await vi.advanceTimersByTimeAsync(2900);
    expect(d.statuses).not.toContain(SLOW_STATUS);
    await vi.advanceTimersByTimeAsync(200);
    expect(d.statuses).toContain(SLOW_STATUS);
    release(ok({ ok: true, format: 'hex', data: btoa('x'), hash: 'h' }));
    expect(await pending).toMatchObject({ ok: true });
  });

  test('server mati → kode dijalankan penerjemah di browser, dengan catatan', async () => {
    const d = deps(async () => {
      throw new TypeError('Failed to fetch');
    });
    const r = await getProgram({ board: 'esp32', source: 'x' }, d);
    expect(r).toMatchObject({ ok: true, interpret: true });
    expect(r.ok && r.interpret && r.note).toMatch(/tidak bisa dihubungi.*penerjemah/);
  });

  test('tanpa alamat server → langsung penerjemah, tanpa catatan', async () => {
    const d = deps(async () => new Response(''), { url: '' });
    const r = await getProgram({ board: 'esp32', source: 'x' }, d);
    expect(r).toEqual({ ok: true, interpret: true, note: '' });
  });

  test('kode bawaan tetap memakai program asli walau tanpa server', async () => {
    const hash = await sha256('uno', 'bawaan');
    const d = deps(async () => new Response(new Uint8Array([1, 2])), { url: '' });
    const r = await getProgram({ board: 'uno', source: 'bawaan', builtin: { slug: 'rk-010', hash, format: 'hex' } }, d);
    expect(r).toMatchObject({ ok: true, format: 'hex' });
  });
});
