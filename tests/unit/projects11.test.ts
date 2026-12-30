// @vitest-environment node
// Proyek besar ESP32: absensi RFID, smart home, parkir pintar.
import { describe, expect, test } from 'vitest';
import type { MemoryInputs } from '../../src/sim/inputs';
import type { PrefData } from '../../src/sim/prefs';
import type { SimEvent } from '../../src/sim/protocol';
import { bootEsp, serialOf } from './simHarness';

type Http = Extract<SimEvent, { t: 'http' }>;
let nextId = 1;
function request(inputs: MemoryInputs, path: string, method: 'GET' | 'POST' = 'GET', args: [string, string][] = []) {
  const id = nextId++;
  inputs.pushHttp({ id, method, path, args });
  return id;
}
const reply = (events: SimEvent[], id: number) => events.find((e): e is Http => e.t === 'http' && e.id === id);
const lastPrefs = (events: SimEvent[]) => events.filter((e): e is Extract<SimEvent, { t: 'prefs' }> => e.t === 'prefs').at(-1)?.data;
const tap = (inputs: MemoryInputs, card: number) => {
  inputs.setValue('rfid', card);
  inputs.setPressed('rfid', true);
};
const lift = (inputs: MemoryInputs) => inputs.setPressed('rfid', false);

describe('RK-149 absensi RFID', () => {
  test('kartu terdaftar dicatat, data bertahan setelah board dinyalakan ulang, rekap web bisa dihapus', async () => {
    const s = await bootEsp('rk-149');
    s.run(2500);
    expect(serialOf(s.events)).toContain('Data tersimpan: 0 absen');
    tap(s.inputs, 1);
    s.run(300);
    lift(s.inputs);
    s.run(200);
    tap(s.inputs, 1);
    s.run(300);
    lift(s.inputs);
    s.run(200);
    expect(serialOf(s.events)).toContain('Absen #1: Andi (hadir 1 kali)');
    expect(serialOf(s.events)).toContain('Andi sudah tercatat, tunggu sebentar');
    tap(s.inputs, 2);
    s.run(300);
    lift(s.inputs);
    tap(s.inputs, 4);
    s.run(300);
    lift(s.inputs);
    expect(serialOf(s.events)).toContain('Absen #2: Bunga (hadir 1 kali)');
    expect(serialOf(s.events)).toContain('Kartu tidak terdaftar: 2B C9 77 05');
    const lcd = s.bus.models.partStates(s.now() * 1000).lcd;
    expect(JSON.stringify(lcd)).toContain('terdaftar!');
    const data = request(s.inputs, '/data');
    s.run(50);
    expect(JSON.parse(reply(s.events, data)!.body)).toEqual({
      total: 2,
      terakhir: 'Bunga',
      siswa: [{ nama: 'Andi', hadir: 1 }, { nama: 'Bunga', hadir: 1 }, { nama: 'Citra', hadir: 0 }],
    });
    const saved = lastPrefs(s.events)!;
    expect(saved.absensi.urutan).toEqual({ t: 'int', v: 2 });

    // Nyala ulang dengan memori yang sama.
    const again = await bootEsp('rk-149', false, saved as PrefData);
    again.run(2500);
    expect(serialOf(again.events)).toContain('Data tersimpan: 2 absen');
    tap(again.inputs, 1);
    again.run(300);
    lift(again.inputs);
    expect(serialOf(again.events)).toContain('Absen #3: Andi (hadir 2 kali)');
    const reset = request(again.inputs, '/reset', 'POST');
    again.run(50);
    expect(reply(again.events, reset)).toMatchObject({ status: 303, location: '/' });
    expect(lastPrefs(again.events)).toEqual({});
  }, 60_000);
});

describe('RK-150 smart home', () => {
  const relayOn = (s: Awaited<ReturnType<typeof bootEsp>>) => JSON.stringify(s.bus.models.partStates(s.now() * 1000).relay).includes('"on":true');
  test('lampu otomatis saat gelap, manual dari web, alarm PIR, pengaturan bertahan', async () => {
    const s = await bootEsp('rk-150');
    s.inputs.setValue('ldr', 0.9);
    s.inputs.setValue('dht', 29.5);
    s.inputs.setValue('dht.h', 64);
    s.run(3000);
    expect(serialOf(s.events)).toContain('Pengaturan tersimpan: otomatis, ambang 30%, alarm mati');
    expect(relayOn(s)).toBe(false);
    s.inputs.setValue('ldr', 0.1);
    s.run(2500);
    expect(serialOf(s.events)).toMatch(/Lampu nyala \(otomatis, cahaya \d+%\)/);
    expect(relayOn(s)).toBe(true);

    const d = request(s.inputs, '/data');
    s.run(50);
    expect(JSON.parse(reply(s.events, d)!.body)).toMatchObject({ suhu: 29.5, kelembapan: 64, lampu: true, otomatis: true, alarm: false });

    const m = request(s.inputs, '/atur', 'GET', [['mode', 'manual'], ['lampu', '0'], ['ambang', '45'], ['alarm', '1']]);
    s.run(50);
    expect(JSON.parse(reply(s.events, m)!.body)).toMatchObject({ lampu: false, otomatis: false, ambang: 45, alarm: true });
    expect(relayOn(s)).toBe(false);

    s.inputs.setPressed('pir', true);
    s.run(400);
    s.inputs.setPressed('pir', false);
    expect(serialOf(s.events)).toContain('ALARM! Ada gerakan (ke-1)');
    s.run(5200);
    expect(serialOf(s.events)).toContain('Alarm berhenti');

    const saved = lastPrefs(s.events)!;
    expect(saved.rumah).toMatchObject({ otomatis: { t: 'bool', v: 0 }, ambang: { t: 'int', v: 45 }, alarm: { t: 'bool', v: 1 }, jmlAlarm: { t: 'int', v: 1 } });
    const again = await bootEsp('rk-150', false, saved);
    again.run(2500);
    expect(serialOf(again.events)).toContain('Pengaturan tersimpan: manual, ambang 45%, alarm aktif');
  }, 60_000);
});

describe('RK-151 parkir pintar', () => {
  const servoAngle = (s: Awaited<ReturnType<typeof bootEsp>>) => (s.bus.models.partStates(s.now() * 1000).servo as { servoAngle?: number }).servoAngle;
  const lcdText = (s: Awaited<ReturnType<typeof bootEsp>>) => JSON.stringify(s.bus.models.partStates(s.now() * 1000).lcd);
  test('slot terisi, palang terbuka hanya bila ada slot kosong, jumlah masuk tersimpan', async () => {
    const s = await bootEsp('rk-151');
    for (const id of ['hcM', 'hc1', 'hc2']) s.inputs.setValue(id, 100);
    s.run(3000);
    expect(serialOf(s.events)).toContain('Total mobil masuk sejauh ini: 0');
    expect(lcdText(s)).toContain('Slot kosong: 2');
    expect(servoAngle(s)).toBe(0);

    s.inputs.setValue('hcM', 8);
    s.run(600);
    expect(serialOf(s.events)).toContain('Mobil masuk, palang dibuka (mobil ke-1)');
    expect(servoAngle(s)).toBe(90);
    s.inputs.setValue('hcM', 100);
    s.run(2600);
    expect(serialOf(s.events)).toContain('Palang ditutup');
    expect(servoAngle(s)).toBe(0);

    s.inputs.setValue('hc1', 5);
    s.inputs.setValue('hc2', 6);
    s.run(600);
    expect(serialOf(s.events)).toContain('Slot 1 terisi');
    expect(lcdText(s)).toContain('PARKIR PENUH');
    const states = s.bus.models.partStates(s.now() * 1000);
    expect(JSON.stringify(states.led2)).toContain('"on":true');
    expect(JSON.stringify(states.led1)).not.toContain('"on":true');

    s.inputs.setValue('hcM', 8);
    s.run(600);
    expect(serialOf(s.events)).toContain('Parkir penuh, palang tetap tertutup');
    expect(servoAngle(s)).toBe(0);

    const id = request(s.inputs, '/data');
    s.run(50);
    expect(JSON.parse(reply(s.events, id)!.body)).toEqual({ kosong: 0, slot: [true, true], palang: false, masuk: 1 });

    const again = await bootEsp('rk-151', false, lastPrefs(s.events));
    again.run(2500);
    expect(serialOf(again.events)).toContain('Total mobil masuk sejauh ini: 1');
  }, 60_000);
});
