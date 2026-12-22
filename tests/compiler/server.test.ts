// @vitest-environment node
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { AddressInfo } from 'node:net';
import { createServer } from '../../compiler/server.mjs';

let base = '';
const fakeCompile = async (board: string, source: string) =>
  source.includes('salah') ? { ok: false as const, errors: [{ line: 1, message: 'salah', hint: '' }] } : { ok: true as const, format: 'wasm', data: new Uint8Array([0, 97, 115, 109]) };
const server = createServer({ compile: fakeCompile, ratePerMinute: 3 });

beforeAll(async () => {
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((res) => server.close(() => res())));

const post = (body: unknown, ip = '10.0.0.1') =>
  fetch(`${base}/compile`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: typeof body === 'string' ? body : JSON.stringify(body) });

describe('server kompilasi', () => {
  test('GET /health', async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
  });

  test('POST /compile mengembalikan base64 dan hash; mengizinkan CORS', async () => {
    const res = await post({ board: 'esp32', source: 'void setup(){}' }, '10.0.0.2');
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const json = await res.json();
    expect(json).toMatchObject({ ok: true, format: 'wasm', data: 'AGFzbQ==' });
    expect(json.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  test('error kompilasi → 400 dengan daftar error', async () => {
    const res = await post({ board: 'esp32', source: 'salah' }, '10.0.0.3');
    expect(res.status).toBe(400);
    expect((await res.json()).errors[0].message).toBe('salah');
  });

  test('JSON rusak atau field salah → 400', async () => {
    expect((await post('{rusak', '10.0.0.4')).status).toBe(400);
    expect((await post({ board: 1, source: 2 }, '10.0.0.4')).status).toBe(400);
  });

  test('rate limit per IP → 429', async () => {
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await post({ board: 'esp32', source: `x${i}` }, '10.0.0.9')).status);
    expect(codes).toEqual([200, 200, 200, 429]);
    expect((await post({ board: 'esp32', source: 'y' }, '10.0.0.10')).status).toBe(200);
  });

  test('body lebih dari batas → 413', async () => {
    expect((await post({ board: 'esp32', source: 'x'.repeat(200_000) }, '10.0.0.11')).status).toBe(413);
  });
});

describe('rate limit tidak menimbun memori', () => {
  test('IP yang sudah lewat jendelanya dibuang', async () => {
    let now = 0;
    const s = createServer({ compile: fakeCompile, ratePerMinute: 3, now: () => now });
    await new Promise<void>((res) => s.listen(0, '127.0.0.1', () => res()));
    const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}/compile`;
    const hit = (ip: string, source: string) =>
      fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ board: 'esp32', source }) });
    for (let i = 0; i < 50; i++) await hit(`10.1.0.${i}`, `kode ${i}`);
    expect(s.rateLimitedIps()).toBe(50);
    now = 61_000;
    await hit('10.2.0.1', 'kode akhir');
    expect(s.rateLimitedIps()).toBe(1);
    await new Promise<void>((res) => s.close(() => res()));
  });
});
