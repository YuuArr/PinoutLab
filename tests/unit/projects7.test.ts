// @vitest-environment node
// Proyek Mahir RK-111–122: modul baru (LCD I2C, DHT22, keypad, stepper, relay, PIR, LDR, RGB, 7-segmen)
// dan dua board (Uno + ESP32) yang bertukar data lewat Serial.
import { describe, expect, test } from 'vitest';
import type { MemoryInputs } from '../../src/sim/inputs';
import type { VirtualClock } from '../../src/sim/clock';
import type { SimEvent } from '../../src/sim/protocol';
import { bootAtmega, bootEsp, bootUno, btOf, runPi, serialOf } from './simHarness';

const lcd = (s: { bus: { models: { partStates(t: number): Record<string, Record<string, unknown>> } } }, ms: number) => {
  const st = s.bus.models.partStates(ms * 1000).lcd;
  return [st.line0 as string, st.line1 as string];
};
const state = (s: { bus: { models: { partStates(t: number): Record<string, Record<string, unknown>> } } }, id: string, ms: number) =>
  s.bus.models.partStates(ms * 1000)[id];

/** Satu tekanan tombol keypad (indeks 0..15 = 1 2 3 A 4 5 6 B 7 8 9 C * 0 # D). */
const KEYS = '123A456B789C*0#D';
function tap(s: { inputs: MemoryInputs; run(ms: number): void }, key: string) {
  s.inputs.setValue('kp', KEYS.indexOf(key));
  s.inputs.setPressed('kp', true);
  s.run(80);
  s.inputs.setPressed('kp', false);
  s.run(80);
}

describe('Arduino Uno: RK-111–113', () => {
  test('RK-111: DHT22 tampil di LCD dengan simbol derajat dan suhu min-maks', async () => {
    const s = await bootUno('rk-111');
    s.inputs.setValue('dht', 31.4);
    s.inputs.setValue('dht.h', 55);
    s.run(3500);
    const [a, b] = lcd(s, 3500);
    expect(a).toMatch(/^Suhu 31\.4\x00C/);
    expect(b).toMatch(/^RH 55% 31-31/);
    expect(serialOf(s.events)).toContain('31.4 C, RH 55 %');
    s.inputs.setValue('dht', 24.6);
    s.run(4500);
    expect(lcd(s, 8000)[1]).toMatch(/^RH 55% 25-31/);
  }, 60_000);

  test('RK-112: sandi salah ditolak, sandi benar membuka relay 5 detik', async () => {
    const s = await bootUno('rk-112');
    // LiquidCrystal_I2C.init() menunggu sekitar 1 detik, seperti di board asli.
    s.run(1500);
    expect(lcd(s, 1500)[0]).toMatch(/^Masukkan sandi/);
    for (const k of '9999#') tap(s, k);
    s.run(200);
    expect(serialOf(s.events)).toContain('Sandi salah ke-1');
    s.run(1600);
    for (const k of '1234') tap(s, k);
    expect(lcd(s, s.now())[0]).toMatch(/^Sandi: +\*\*\*\*/);
    tap(s, '#');
    s.run(300);
    const t = s.now();
    expect(serialOf(s.events)).toContain('Sandi benar, pintu dibuka');
    expect(state(s, 'relay', t).on).toBe(true);
    s.run(5500);
    expect(state(s, 'relay', s.now()).on).toBe(false);
  }, 60_000);

  test('RK-113: joystick ke kanan memutar stepper maju, tombol membawanya kembali ke 0°', async () => {
    const s = await bootUno('rk-113');
    s.run(200);
    s.inputs.setValue('joy.x', 1);
    s.run(1500);
    s.inputs.setValue('joy.x', 0.5);
    s.run(200);
    const st = state(s, 'step', s.now());
    expect(st.halfSteps as number).toBeGreaterThan(200);
    expect(serialOf(s.events)).toMatch(/Sudut: [1-9]\d*\.\d/);
    s.inputs.setPressed('joy', true);
    s.run(100);
    s.inputs.setPressed('joy', false);
    s.run(2000);
    expect(serialOf(s.events)).toContain('Kembali ke 0 derajat');
    // Satu-dua setengah langkah pertama hanya menarik rotor ke fase awal.
    expect(Math.abs(state(s, 'step', s.now()).halfSteps as number)).toBeLessThanOrEqual(2);
  }, 60_000);
});

describe('ESP32: RK-114–116', () => {
  test('RK-114: kipas menyala di atas target + 0,5 °C dan mati di bawah target - 0,5 °C', async () => {
    const s = await bootEsp('rk-114');
    s.inputs.setValue('dht', 31);
    s.run(2500);
    expect(state(s, 'relay', 2500).on).toBe(true);
    expect(lcd(s, 2500)[1]).toMatch(/^Kipas: NYALA/);
    s.inputs.setValue('dht', 29.8);
    s.run(2100);
    expect(state(s, 'relay', 4600).on).toBe(true);
    s.inputs.setValue('dht', 29.4);
    s.run(2100);
    expect(state(s, 'relay', 6700).on).toBe(false);
    s.inputs.push('serial', '25\n');
    s.run(2100);
    expect(serialOf(s.events)).toContain('Target baru: 25.0');
    expect(state(s, 'relay', 8800).on).toBe(true);
    s.inputs.push('serial', '99\n');
    s.run(200);
    expect(serialOf(s.events)).toContain('Target harus 15 sampai 40');
  }, 60_000);

  test('RK-115: gelap + gerakan = putih penuh, gelap tanpa gerakan = biru redup', async () => {
    const s = await bootEsp('rk-115');
    s.inputs.setValue('ldr', 0.1);
    s.run(1500);
    expect(state(s, 'rgb', 1500)).toMatchObject({ r: 0, g: 0 });
    expect(state(s, 'rgb', 1500).b as number).toBeGreaterThan(0.1);
    s.inputs.setPressed('pir', true);
    s.run(1500);
    s.inputs.setPressed('pir', false);
    s.run(500);
    expect(serialOf(s.events)).toContain('Ada gerakan, lampu dinyalakan');
    const on = state(s, 'rgb', 3500);
    expect([on.r, on.g, on.b].every((v) => (v as number) > 0.95)).toBe(true);
    // OUT PIR bertahan 3 detik, lalu lampu tetap menyala 10 detik.
    s.run(13_500);
    expect(serialOf(s.events)).toContain('Tidak ada gerakan, lampu kembali redup');
  }, 60_000);

  test('RK-116: menjawab "suhu", "cahaya", dan perintah tak dikenal lewat Bluetooth', async () => {
    const s = await bootEsp('rk-116');
    s.inputs.setValue('dht', 27.3);
    s.inputs.setValue('dht.h', 61);
    s.inputs.setValue('ldr', 0.8);
    s.run(2500);
    s.inputs.push('bt', 'suhu\n');
    s.run(200);
    s.inputs.push('bt', 'CAHAYA\n');
    s.run(200);
    s.inputs.push('bt', 'halo\n');
    s.run(200);
    const bt = btOf(s.events);
    expect(bt).toContain('Suhu 27.3 C, kelembapan 61 %');
    expect(bt).toMatch(/Cahaya [7-9]\d %/);
    expect(bt).toContain('Perintah: suhu, cahaya, semua');
    expect(lcd(s, 3100)[0]).toMatch(/^27\.3C 61% [7-9]\d%/);
  }, 60_000);
});

describe('ATmega328P: RK-117–118', () => {
  test('RK-117: menyala 1, tombol ditekan → angka berputar lalu berhenti di 1..6', () => {
    const s = bootAtmega('rk-117');
    s.run(100);
    expect(s.bus.models.partStates(100_000).seg.segments).toBe('bc');
    s.inputs.setPressed('btn', true);
    s.run(150);
    s.inputs.setPressed('btn', false);
    s.run(1500);
    const digits = ['bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg'];
    expect(digits).toContain(s.bus.models.partStates(1_750_000).seg.segments);
    expect(s.errors).toEqual([]);
  });

  test('RK-118: tahan tombol searah → maju, tahan berlawanan → mundur, lepas → kumparan mati', () => {
    const s = bootAtmega('rk-118');
    s.run(50);
    s.inputs.setPressed('btnMaju', true);
    s.run(400);
    s.inputs.setPressed('btnMaju', false);
    s.run(50);
    const a = s.bus.models.partStates(450_000).step;
    expect(a.halfSteps as number).toBeGreaterThan(100);
    expect(a.coils).toBe('0000');
    s.inputs.setPressed('btnMundur', true);
    s.run(800);
    s.inputs.setPressed('btnMundur', false);
    s.run(50);
    expect(s.bus.models.partStates(1_300_000).step.halfSteps as number).toBeLessThan(0);
  });
});

describe('Raspberry Pi: RK-119–120', () => {
  test('RK-119: RPLCD menampilkan suhu DHT22 dan bacaan gagal tidak menghentikan program', async () => {
    const r = await runPi('rk-119', 4500, (inputs) => {
      inputs.setValue('dht', 26.5);
      inputs.setValue('dht.h', 48);
    });
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain('Suhu 26.5 C, kelembapan 48 %');
    const st = r.bus.models.partStates(4_400_000).lcd;
    expect(st.line0).toMatch(/^Suhu  26\.5/);
    expect(st.line1).toMatch(/^RH  48% 26-26/);
  }, 120_000);

  test('RK-120: gerakan → merah berkedip dan buzzer, lalu hijau dan kembali biru', async () => {
    const motion = (inputs: MemoryInputs, clock: VirtualClock) => {
      inputs.pressed = () => {
        const ms = clock.nowUs() / 1000;
        return new Set(ms >= 500 && ms < 1500 ? ['pir'] : []);
      };
    };
    const r = await runPi('rk-120', 8000, motion);
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain('Gerakan ke-1 terdeteksi!');
    expect(r.serial).toContain('Gerakan berhenti');
    // Warna dibaca dari level pin R (P12), G (P16), B (P18) pada waktu tertentu.
    const at = (ms: number) => ['P12', 'P16', 'P18'].map((p) => r.bus.levelAt(p, ms * 1000)).join('');
    expect(at(300)).toBe('001');
    expect(['000', '100']).toContain(at(2500));
    // OUT PIR bertahan 3 detik setelah gerakan terakhir, lalu hijau 2 detik.
    expect(at(5500)).toBe('010');
    expect(at(7800)).toBe('001');
    expect(r.bus.history.some((h) => h.pin === 'P22' && h.level === 1)).toBe(true);
  }, 120_000);
});

/**
 * Dua board di satu rangkaian: Uno (mesin AVR) dan ESP32 (jam virtual) dijalankan bergantian per potongan
 * waktu kecil, dan teks Serial yang keluar dari satu board dimasukkan ke RX board lain, seperti di simulator.
 */
async function bootDual(slug: string) {
  const uno = await bootUno(slug);
  const esp = await bootEsp(slug, true);
  let u = 0;
  let e = 0;
  const relay = (from: SimEvent[], start: number, kind: string, push: (t: string) => void) => {
    for (let i = start; i < from.length; i++) {
      const ev = from[i];
      if (ev.t === kind) push((ev as { text: string }).text);
    }
    return from.length;
  };
  return {
    uno,
    esp,
    run(ms: number, slice = 20) {
      for (let t = 0; t < ms; t += slice) {
        uno.run(slice);
        esp.run(slice);
        u = relay(uno.events, u, 'serial', (x) => esp.inputs.push('serial2', x));
        e = relay(esp.events, e, 'uart2', (x) => uno.inputs.push('serial', x));
      }
    },
  };
}

describe('Gabungan Uno + ESP32: RK-121–122', () => {
  test('RK-121: paket DHT22 dari Uno tampil di LCD ESP32 dan dikirim lewat Bluetooth', async () => {
    const d = await bootDual('rk-121');
    d.uno.inputs.setValue('dht', 23.7);
    d.uno.inputs.setValue('dht.h', 66);
    d.uno.inputs.setValue('ldr', 0.75);
    d.run(2600);
    expect(serialOf(d.uno.events)).toMatch(/D,23\.7,66\.0,(7[0-9]|80)\r\n/);
    expect(serialOf(d.esp.events)).toMatch(/Diterima: D,23\.7,66\.0,\d+/);
    expect(btOf(d.esp.events)).toMatch(/Suhu 23\.7 C, RH 66 %, cahaya \d+ %/);
    expect(lcd(d.esp, 2600)[0]).toMatch(/^Suhu 23\.7 C/);
  }, 120_000);

  test('RK-121: Uno berhenti mengirim → ESP32 memberi tahu setelah 5 detik', async () => {
    const esp = await bootEsp('rk-121', true);
    esp.run(5600);
    expect(lcd(esp, 5600)).toEqual([expect.stringMatching(/^Uno tidak kirim/), expect.stringMatching(/^data\. Cek kabel/)]);
  }, 60_000);

  test('RK-122: tombol A dan 3 di Uno menyalakan relay dan LED biru di ESP32, balasan tampil di LCD Uno', async () => {
    const d = await bootDual('rk-122');
    d.run(1500);
    const press = (k: string) => {
      d.uno.inputs.setValue('kp', KEYS.indexOf(k));
      d.uno.inputs.setPressed('kp', true);
      d.run(100);
      d.uno.inputs.setPressed('kp', false);
      d.run(300);
    };
    press('A');
    expect(state(d.esp, 'relay', d.esp.now()).on).toBe(true);
    expect(lcd(d.uno, d.uno.now())[1]).toMatch(/^OK relay nyala/);
    press('3');
    expect(state(d.esp, 'rgb', d.esp.now())).toMatchObject({ r: 0, g: 0, b: 1 });
    press('B');
    expect(state(d.esp, 'relay', d.esp.now()).on).toBe(false);
    expect(serialOf(d.esp.events)).toContain('Perintah: RELAY 0');
  }, 120_000);
});
