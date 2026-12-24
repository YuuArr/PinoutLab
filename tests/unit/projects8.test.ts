// @vitest-environment node
// Proyek RK-123–132: sensor lingkungan (tanah, gas, api, hujan, level air, DS18B20)
// dan modul tampilan & waktu (OLED SSD1306, RTC DS3231, TM1637).
import { describe, expect, test } from 'vitest';
import { bootAtmega, bootEsp, bootUno, risingEdges, runPi, serialOf, servoAngle } from './simHarness';

type Sim = { bus: { models: { partStates(t: number): Record<string, Record<string, unknown>> } } };
const state = (s: Sim, id: string, ms: number) => s.bus.models.partStates(ms * 1000)[id];
/** Banyaknya piksel OLED yang menyala. */
const litPixels = (s: Sim, ms: number) => {
  const fb = state(s, 'oled', ms).fb as string;
  let n = 0;
  for (let i = 0; i < fb.length; i += 2) for (let v = parseInt(fb.slice(i, i + 2), 16); v; v >>= 1) n += v & 1;
  return n;
};

describe('Arduino Uno: RK-123–126', () => {
  test('RK-123: RTC diatur dari waktu kompilasi lalu jam tampil di OLED', async () => {
    const s = await bootUno('rk-123');
    s.run(2500);
    expect(serialOf(s.events)).toMatch(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/);
    expect(state(s, 'oled', s.now()).on).toBe(true);
    expect(litPixels(s, s.now())).toBeGreaterThan(200);
    expect(state(s, 'rtc', s.now()).powered).toBe(true);
  }, 60_000);

  test('RK-124: tanah kering menyalakan pompa, tanah basah mematikannya', async () => {
    const s = await bootUno('rk-124');
    s.inputs.setValue('soil', 0.1);
    s.run(1200);
    expect(serialOf(s.events)).toContain('Tanah kering, pompa menyala');
    expect(state(s, 'relay', s.now()).on).toBe(true);
    expect(s.bus.levelAt('D4', s.now() * 1000)).toBe(1);
    s.inputs.setValue('soil', 0.9);
    s.run(1200);
    expect(serialOf(s.events)).toContain('Tanah cukup basah, pompa mati');
    expect(state(s, 'relay', s.now()).on).toBe(false);
    expect(serialOf(s.events)).toMatch(/Kelembapan tanah: \d+ %/);
  }, 60_000);

  test('RK-125: gas di atas ambang menyalakan LED merah dan buzzer', async () => {
    const s = await bootUno('rk-125');
    s.inputs.setValue('gas', 0);
    s.run(2700);
    expect(serialOf(s.events)).toContain('aman');
    expect(s.bus.levelAt('D5', s.now() * 1000)).toBe(1);
    s.inputs.setValue('gas', 0.9);
    const t0 = s.now();
    s.run(1500);
    expect(serialOf(s.events)).toContain('BAHAYA!');
    expect(s.bus.levelAt('D6', s.now() * 1000)).toBe(1);
    expect(risingEdges(s.bus, 'D12', t0, s.now())).toBeGreaterThanOrEqual(2);
  }, 60_000);

  test('RK-126: suhu DS18B20 tampil di TM1637 dengan satu desimal dan huruf C', async () => {
    const s = await bootUno('rk-126');
    s.inputs.setValue('ds', 25.5);
    s.run(2500);
    expect(serialOf(s.events)).toContain('Suhu: 25.50 C');
    // 2, 5 dengan titik, 5, C
    expect(state(s, 'tm', s.now()).digits).toBe('5b,ed,6d,39');
  }, 60_000);
});

describe('ESP32: RK-127–129', () => {
  test('RK-127: level air rendah menyalakan LED, OLED menampilkan tandon', async () => {
    const s = await bootEsp('rk-127');
    s.inputs.setValue('wl', 0.05);
    s.run(1500);
    expect(serialOf(s.events)).toMatch(/Level air: \d+ %/);
    expect(s.bus.levelAt('L-D25', s.now() * 1000)).toBe(1);
    const low = litPixels(s, s.now());
    s.inputs.setValue('wl', 1);
    s.run(1500);
    expect(serialOf(s.events)).toContain('Level air: 100 %');
    expect(s.bus.levelAt('L-D25', s.now() * 1000)).toBe(0);
    expect(litPixels(s, s.now())).toBeGreaterThan(low);
  }, 60_000);

  test('RK-128: alarm 06:00 berbunyi dan berhenti saat tombol ditekan', async () => {
    const s = await bootEsp('rk-128');
    s.run(1500);
    expect(serialOf(s.events)).toContain('Alarm diatur pukul 06:00');
    expect(state(s, 'tm', s.now()).digits).toMatch(/^3f,(6d|ed),6d,6f$/);   // 05:59
    s.run(55_000);
    expect(serialOf(s.events)).toContain('Bangun!');
    const t = s.now();
    s.run(1000);
    expect(risingEdges(s.bus, 'L-D27', t, s.now())).toBeGreaterThanOrEqual(2);
    s.inputs.setPressed('btn', true);
    s.run(200);
    s.inputs.setPressed('btn', false);
    expect(serialOf(s.events)).toContain('Alarm dimatikan');
    const t2 = s.now() + 100;
    s.run(1000);
    expect(risingEdges(s.bus, 'L-D27', t2, s.now())).toBe(0);
  }, 120_000);

  test('RK-129: hujan menutup atap, kering 5 detik membukanya lagi', async () => {
    const s = await bootEsp('rk-129');
    s.inputs.setValue('rain', 0);
    s.run(1000);
    expect(servoAngle(s.bus, s.now() * 1000)).toBeLessThan(10);
    s.inputs.setValue('rain', 0.9);
    s.run(1500);
    expect(serialOf(s.events)).toContain('Atap ditutup');
    expect(servoAngle(s.bus, s.now() * 1000)).toBeGreaterThan(110);
    s.inputs.setValue('rain', 0);
    s.run(3000);
    expect(servoAngle(s.bus, s.now() * 1000)).toBeGreaterThan(110);
    s.run(3000);
    expect(serialOf(s.events)).toContain('atap dibuka lagi');
    expect(servoAngle(s.bus, s.now() * 1000)).toBeLessThan(10);
  }, 60_000);
});

describe('ATmega328P: RK-130', () => {
  test('RK-130: api memicu sirine di PB3 dan LED merah, aman menyalakan LED hijau', () => {
    const s = bootAtmega('rk-130');
    s.inputs.setValue('fire', 0);
    s.run(300);
    expect(s.bus.levelAt('P16', 300_000)).toBe(1);
    expect(risingEdges(s.bus, 'P17', 0, 300)).toBe(0);
    s.inputs.setValue('fire', 0.9);
    s.run(600);
    // risingEdges mencuplik tiap 5 ms, jadi nada 1-2 kHz hanya terlihat sebagai beberapa perubahan.
    expect(risingEdges(s.bus, 'P17', 350, 900)).toBeGreaterThan(3);
    expect(risingEdges(s.bus, 'P15', 350, 900)).toBeGreaterThanOrEqual(1);
    expect(s.bus.levelAt('P16', 900_000)).toBe(0);
    expect(s.errors).toEqual([]);
  }, 60_000);
});

describe('Raspberry Pi: RK-131–132', () => {
  test('RK-131: DS18B20 tampil di TM1637 dengan derajat dan C', async () => {
    const r = await runPi('rk-131', 3500, (inputs) => inputs.setValue('ds', 25.2));
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain('Suhu 25.2 C (min 25, maks 25)');
    expect(r.bus.models.partStates(3_400_000).tm.digits).toBe('5b,6d,63,39');
  }, 60_000);

  test('RK-132: api membunyikan buzzer putus-putus, hujan menyalakan LED', async () => {
    const r = await runPi('rk-132', 4000, (inputs, clock) => {
      inputs.value = (id: string) => {
        const ms = clock.nowUs() / 1000;
        if (id === 'fire') return ms >= 1000 && ms < 2500 ? 0.9 : 0;
        if (id === 'rain') return ms >= 3000 ? 0.9 : 0;
        return undefined;
      };
    });
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain('API TERDETEKSI!');
    expect(r.serial).toContain('Api padam');
    expect(r.serial).toContain('Hujan turun');
    expect(risingEdges(r.bus, 'P15', 1000, 2400)).toBeGreaterThanOrEqual(2);
    expect(risingEdges(r.bus, 'P15', 2700, 3900)).toBe(0);
    expect(r.bus.levelAt('P22', 3_800_000)).toBe(1);
  }, 60_000);
});
