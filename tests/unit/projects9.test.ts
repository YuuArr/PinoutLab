// @vitest-environment node
// Proyek RK-142–145: pembaca RFID RC522 di Uno, ESP32, Raspberry Pi, dan ATmega328P (register SPI).
import { describe, expect, test } from 'vitest';
import { bootAtmega, bootEsp, bootUno, runPi, serialOf } from './simHarness';

type Inputs = { setValue(id: string, v: number): void; setPressed(id: string, p: boolean): void };
/** Menempelkan kartu ke-n (1 = Kartu A, 2 = Kartu B, 3 = gantungan kunci, 4 = kartu asing). */
const tap = (inputs: Inputs, n: number) => { inputs.setValue('rfid', n); inputs.setPressed('rfid', true); };
const lift = (inputs: Inputs) => inputs.setPressed('rfid', false);

describe('RFID RC522: RK-142–145', () => {
  test('RK-142: kartu terdaftar menyalakan LED hijau, kartu asing LED merah tiga kali', async () => {
    const s = await bootUno('rk-142');
    s.run(300);
    expect(serialOf(s.events)).toContain('Firmware Version: 0x92');
    tap(s.inputs, 1);
    s.run(300);
    expect(serialOf(s.events)).toContain('UID: 7A 3F 21 C4');
    expect(serialOf(s.events)).toContain('Akses diterima');
    expect(s.bus.levelAt('D7', s.now() * 1000)).toBe(1);
    s.run(1000);
    lift(s.inputs);
    s.run(200);
    tap(s.inputs, 4);
    // Riwayat pin terbatas (buzzer mengisinya cepat), jadi D4 dicuplik sambil berjalan.
    let blinks = 0;
    let prev = 0;
    for (let i = 0; i < 70; i++) {
      s.run(20);
      const v = s.bus.levelAt('D4', s.now() * 1000) ?? prev;
      if (v === 1 && prev === 0) blinks++;
      prev = v;
    }
    expect(serialOf(s.events)).toContain('UID: 2B C9 77 05');
    expect(serialOf(s.events)).toContain('Kartu tidak dikenal');
    expect(blinks).toBe(3);
    // Satu tempelan dibaca sekali saja (HALT).
    expect(serialOf(s.events).match(/Kartu tidak dikenal/g)?.length).toBe(1);
  }, 60_000);

  test('RK-143: Kartu B membuka relay 3 detik, kartu asing ditolak', async () => {
    const s = await bootEsp('rk-143');
    s.run(300);
    expect(serialOf(s.events)).toContain('Kunci pintu siap');
    tap(s.inputs, 2);
    s.run(300);
    expect(serialOf(s.events)).toContain('Kartu: 93 5E 0B 1D');
    expect(serialOf(s.events)).toContain('Pintu terbuka');
    expect(s.bus.models.partStates(s.now() * 1000).relay.on).toBe(true);
    s.run(3200);
    expect(serialOf(s.events)).toContain('Pintu terkunci');
    expect(s.bus.models.partStates(s.now() * 1000).relay.on).toBe(false);
    lift(s.inputs);
    s.run(200);
    tap(s.inputs, 4);
    s.run(400);
    expect(serialOf(s.events)).toContain('Akses ditolak');
    expect(s.bus.models.partStates(s.now() * 1000).relay.on).toBe(false);
  }, 60_000);

  test('RK-144: Python menyapa Kartu A lalu menolak kartu asing', async () => {
    const r = await runPi('rk-144', 4000, (inputs, clock) => {
      inputs.value = (id: string) => (id === 'rfid' ? (clock.nowUs() < 2_000_000 ? 1 : 4) : undefined);
      inputs.pressed = () => new Set(clock.nowUs() > 300_000 ? ['rfid'] : []);
    });
    expect(r.errors).toEqual([]);
    expect(r.serial).toContain('Halo, Kartu A - 525045187744');
    expect(r.serial).toContain('Kartu tidak dikenal: 188063614352');
  }, 60_000);

  test('RK-145: register SPI membaca Kartu A (LED hijau) dan kartu asing (LED merah)', () => {
    const s = bootAtmega('rk-145');
    s.run(200);
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P14', 200_000)).toBe(0);
    tap(s.inputs, 1);
    s.run(600);
    expect(s.bus.levelAt('P15', 800_000)).toBe(1);
    expect(s.bus.levelAt('P14', 800_000)).toBe(0);
    lift(s.inputs);
    s.run(1500);
    tap(s.inputs, 4);
    s.run(600);
    expect(s.bus.levelAt('P14', 2_900_000)).toBe(1);
  }, 60_000);
});
