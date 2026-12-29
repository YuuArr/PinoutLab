// @vitest-environment node
// Proyek web server ESP32: permintaan dari browser HP virtual dan jawabannya.
import { describe, expect, test } from 'vitest';
import type { MemoryInputs } from '../../src/sim/inputs';
import type { SimEvent } from '../../src/sim/protocol';
import { bootEsp, serialOf } from './simHarness';

type Http = Extract<SimEvent, { t: 'http' }>;
const replies = (events: SimEvent[]) => events.filter((e): e is Http => e.t === 'http');
let nextId = 1;
function get(inputs: MemoryInputs, path: string, args: [string, string][] = []) {
  const id = nextId++;
  inputs.pushHttp({ id, method: 'GET', path, args });
  return id;
}
const reply = (events: SimEvent[], id: number) => replies(events).find((r) => r.id === id);

describe('proyek web server ESP32', () => {
  test('RK-146: halaman terkirim, /on dan /off mengubah LED, path lain 404', async () => {
    const s = await bootEsp('rk-146');
    s.run(2500);
    expect(serialOf(s.events)).toContain('Buka di browser HP: http://192.168.1.50');
    expect(s.events).toContainEqual({ t: 'web', ip: '192.168.1.50' });
    const home = get(s.inputs, '/');
    s.run(50);
    expect(reply(s.events, home)).toMatchObject({ status: 200, type: 'text/html' });
    expect(reply(s.events, home)?.body).toContain('Status: <b>MATI');
    const on = get(s.inputs, '/on');
    s.run(50);
    expect(reply(s.events, on)?.body).toContain('Status: <b>NYALA');
    expect(s.bus.models.partStates(s.now() * 1000).led1.on).toBe(true);
    expect(serialOf(s.events)).toContain('Permintaan /on: LED menyala');
    const off = get(s.inputs, '/off');
    const missing = get(s.inputs, '/apa');
    s.run(50);
    expect(reply(s.events, off)?.body).toContain('MATI');
    expect(s.bus.models.partStates(s.now() * 1000).led1.on).toBe(false);
    expect(reply(s.events, missing)).toMatchObject({ status: 404, body: 'Halaman tidak ditemukan' });
  });

  test('RK-147: /data menjawab JSON suhu dan kelembapan dari DHT22', async () => {
    const s = await bootEsp('rk-147');
    s.inputs.setValue('dht', 31.5);
    s.run(2500);
    const page = get(s.inputs, '/');
    const data = get(s.inputs, '/data');
    s.run(100);
    expect(reply(s.events, page)?.body).toContain("fetch('/data')");
    const r = reply(s.events, data);
    expect(r).toMatchObject({ status: 200, type: 'application/json' });
    expect(JSON.parse(r!.body).suhu).toBeCloseTo(31.5, 1);
    expect(typeof JSON.parse(r!.body).lembap).toBe('number');
  });

  test('RK-148: access point 192.168.4.1, slider mengirim sudut ke servo', async () => {
    const s = await bootEsp('rk-148');
    s.run(300);
    expect(serialOf(s.events)).toContain('lalu buka http://192.168.4.1');
    expect(s.events).toContainEqual({ t: 'web', ip: '192.168.4.1' });
    const ok = get(s.inputs, '/servo', [['sudut', '30']]);
    const bad = get(s.inputs, '/servo');
    const big = get(s.inputs, '/servo', [['sudut', '500']]);
    s.run(30);
    expect(reply(s.events, ok)).toMatchObject({ status: 200, body: 'OK' });
    expect(reply(s.events, bad)?.status).toBe(400);
    expect(reply(s.events, big)?.status).toBe(200);
    s.run(600);
    expect(s.bus.models.partStates(s.now() * 1000).servo.servoAngle).toBeCloseTo(180, 0);
  });
});
