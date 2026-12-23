// @vitest-environment node
// Proyek tambahan RK-080–110: sampai setiap board punya 25 proyek.
import { describe, expect, test } from 'vitest';
import type { MemoryInputs } from '../../src/sim/inputs';
import type { VirtualClock } from '../../src/sim/clock';
import type { SimBus } from '../../src/sim/bus';
import { bootAtmega, bootEsp, bootUno, btOf, risingEdges, runPi, serialOf, servoAngle } from './simHarness';

const risesIn = (bus: SimBus, pin: string, fromMs: number, toMs: number) =>
  bus.history.filter((h) => h.pin === pin && h.level === 1 && h.t >= fromMs * 1000 && h.t < toMs * 1000).length;

/** Tombol `id` ditekan selama rentang waktu (ms) di jam virtual Pi. */
const pressDuring = (id: string, ranges: [number, number][]) => (inputs: MemoryInputs, clock: VirtualClock) => {
  inputs.pressed = () => {
    const ms = clock.nowUs() / 1000;
    return new Set(ranges.some(([a, b]) => ms >= a && ms < b) ? [id] : []);
  };
};

/** Jarak HC-SR04 berubah menurut waktu (ms) di jam virtual Pi. */
const distanceBy = (f: (ms: number) => number) => (inputs: MemoryInputs, clock: VirtualClock) => {
  inputs.value = (id: string) => (id === 'hc' ? f(clock.nowUs() / 1000) : undefined);
};

describe('Arduino Uno: RK-080–083', () => {
  test('RK-080: tekan tombol → satu sisi koin keluar dan tercatat', async () => {
    const s = await bootUno('rk-080');
    s.run(100);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(700);
    const m = /(Angka|Gambar) \(angka (\d), gambar (\d)\)/.exec(serialOf(s.events));
    expect(m).not.toBeNull();
    expect(Number(m![2]) + Number(m![3])).toBe(1);
    expect([s.bus.level('D13'), s.bus.level('D11')]).toEqual(m![1] === 'Angka' ? [1, 0] : [0, 1]);
  }, 60_000);

  test('RK-081: pintu dibuka → alarm berbunyi terus sampai tombol matikan ditekan', async () => {
    const s = await bootUno('rk-081');
    s.run(200);
    expect(risingEdges(s.bus, 'D8', 0, 200)).toBe(0);
    s.inputs.setPressed('pintu', true);
    s.run(100);
    s.inputs.setPressed('pintu', false);
    s.run(1500);
    expect(serialOf(s.events)).toContain('Pintu dibuka! Alarm berbunyi');
    expect(risingEdges(s.bus, 'D8', 400, 1800)).toBeGreaterThanOrEqual(2);
    s.inputs.setPressed('matikan', true);
    s.run(100);
    s.inputs.setPressed('matikan', false);
    s.run(1000);
    expect(serialOf(s.events)).toContain('Alarm dimatikan');
    expect(risingEdges(s.bus, 'D8', 2000, 2900)).toBe(0);
  }, 60_000);

  test('RK-082: lima tekanan → 0101 di LED pin 13, 11, 9, 7', async () => {
    const s = await bootUno('rk-082');
    s.run(100);
    for (let i = 0; i < 5; i++) {
      s.inputs.setPressed('btn', true);
      s.run(100);
      s.inputs.setPressed('btn', false);
      s.run(100);
    }
    expect(serialOf(s.events)).toContain('Hitungan: 5 = biner 0101');
    expect(['D13', 'D11', 'D9', 'D7'].map((p) => s.bus.level(p))).toEqual([0, 1, 0, 1]);
  }, 60_000);

  test('RK-083: tahan kiri → sudut naik, tahan kanan → sudut turun sampai 0', async () => {
    const s = await bootUno('rk-083');
    s.run(200);
    s.inputs.setPressed('kiri', true);
    s.run(500);
    s.inputs.setPressed('kiri', false);
    s.run(200);
    expect(servoAngle(s.bus, 900_000)).toBeGreaterThan(120);
    s.inputs.setPressed('kanan', true);
    s.run(2000);
    s.inputs.setPressed('kanan', false);
    s.run(200);
    expect(serialOf(s.events)).toMatch(/Sudut: 0\s*$/);
    expect(servoAngle(s.bus, 3_100_000)).toBeLessThan(10);
  }, 60_000);
});

describe('ESP32: RK-084–093', () => {
  test('RK-084: SOS = 9 kedipan, garis O menyala di 1,9 detik', async () => {
    const s = await bootEsp('rk-084');
    s.run(6700);
    expect(risingEdges(s.bus, 'R-D4', 0, 6700)).toBe(9);
    expect(s.bus.levelAt('R-D4', 1_900_000)).toBe(1);
    s.run(300);
    expect(serialOf(s.events)).toContain('SOS terkirim');
  }, 120_000);

  test('RK-085: dalam 4 detik merah berkedip 2×, kuning 4×, hijau 8×', async () => {
    const s = await bootEsp('rk-085');
    s.run(4100);
    expect(risingEdges(s.bus, 'R-D23', 0, 4050)).toBe(2);
    expect(risingEdges(s.bus, 'R-D22', 0, 4050)).toBe(4);
    expect(risingEdges(s.bus, 'R-D21', 0, 4050)).toBe(8);
  }, 120_000);

  test('RK-086: tombol bel → pesan ke HP dan dua bunyi; m → hijau, p → merah', async () => {
    const s = await bootEsp('rk-086');
    s.run(200);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(700);
    expect(btOf(s.events)).toContain('Ada tamu!');
    expect(risesIn(s.bus, 'R-D19', 0, 1000)).toBe(2);
    s.inputs.push('bt', 'm');
    s.run(200);
    expect(['R-D23', 'R-D22', 'R-D21'].map((p) => s.bus.level(p))).toEqual([0, 0, 1]);
    s.inputs.push('bt', 'p');
    s.run(200);
    expect(['R-D23', 'R-D22', 'R-D21'].map((p) => s.bus.level(p))).toEqual([1, 0, 0]);
  }, 120_000);

  test('RK-087: kata "ET" → satu titik 150 ms lalu satu garis 450 ms', async () => {
    const s = await bootEsp('rk-087');
    s.run(100);
    s.inputs.push('bt', 'ET\n');
    s.run(2000);
    expect(btOf(s.events)).toContain('Mengirim: ET');
    expect(btOf(s.events)).toContain('Selesai');
    const h = s.bus.history.filter((x) => x.pin === 'R-D4');
    const on = h.filter((x) => x.level === 1).map((x) => x.t);
    const off = h.filter((x) => x.level === 0 && x.t > on[0]).map((x) => x.t);
    expect(on).toHaveLength(2);
    expect((off[0] - on[0]) / 1000).toBeCloseTo(150, -1);
    expect((off[1] - on[1]) / 1000).toBeCloseTo(450, -1);
  }, 120_000);

  test('RK-088: p → posisi potensiometer 50% dikirim ke HP', async () => {
    const s = await bootEsp('rk-088');
    s.inputs.setValue('pot', 0.5);
    s.run(100);
    s.inputs.push('bt', 'p');
    s.run(200);
    expect(btOf(s.events)).toMatch(/Potensiometer: (49|50)% \(nilai \d+\)/);
  }, 120_000);

  test('RK-089: sandi benar membuka, tiga sandi salah mengunci semua perintah', async () => {
    const s = await bootEsp('rk-089');
    s.run(200);
    s.inputs.push('bt', '1234\n');
    s.run(400);
    expect(btOf(s.events)).toContain('Pintu terbuka');
    expect(servoAngle(s.bus, s.clock.nowUs())).toBeCloseTo(90, -1);
    for (let i = 0; i < 3; i++) {
      s.inputs.push('bt', '0000\n');
      s.run(200);
    }
    expect(btOf(s.events)).toContain('Sandi salah (3/3)');
    s.inputs.push('bt', '1234\n');
    s.run(400);
    expect(btOf(s.events)).toContain('Terkunci.');
    expect(servoAngle(s.bus, s.clock.nowUs())).toBeCloseTo(90, -1);
  }, 120_000);

  test('RK-090: benda di 15 cm → peringatan dan buzzer; 0 mematikan alarm', async () => {
    const s = await bootEsp('rk-090');
    s.inputs.setValue('hc', 100);
    s.run(500);
    expect([s.bus.level('R-D4'), s.bus.level('R-D19')]).toEqual([1, 0]);
    s.inputs.setValue('hc', 15);
    s.run(300);
    expect(btOf(s.events)).toMatch(/Awas! Ada benda 1[456] cm/);
    expect(s.bus.level('R-D19')).toBe(1);
    s.inputs.push('bt', '0');
    s.run(300);
    expect(btOf(s.events)).toContain('Alarm dimatikan');
    expect([s.bus.level('R-D4'), s.bus.level('R-D19')]).toEqual([0, 0]);
  }, 120_000);

  test('RK-091: /jarak dan /ada dibalas lewat Telegram', async () => {
    const s = await bootEsp('rk-091');
    s.inputs.setValue('hc', 30);
    s.run(3000);
    s.inputs.pushTelegram({ text: '/jarak', chat: '7', from: 'Budi' });
    s.run(700);
    s.inputs.pushTelegram({ text: '/ada', chat: '7', from: 'Budi' });
    s.run(700);
    const tg = s.events.flatMap((e) => (e.t === 'telegram' ? [e.text] : []));
    expect(tg[0]).toMatch(/Jarak saat ini: (29|30|31) cm/);
    expect(tg[1]).toBe('Ada benda di depan sensor.');
    expect(s.bus.level('R-D4')).toBe(1);
  }, 120_000);

  test('RK-092: skor 2–1 menyalakan LED merah; skor 5 → tim merah menang', async () => {
    const s = await bootEsp('rk-092');
    s.run(100);
    const tekan = (btn: string) => {
      s.inputs.setPressed(btn, true);
      s.run(100);
      s.inputs.setPressed(btn, false);
      s.run(400);
    };
    tekan('btnA');
    tekan('btnA');
    tekan('btnB');
    expect(serialOf(s.events)).toContain('Merah 2 - 1 Biru');
    expect([s.bus.level('R-D23'), s.bus.level('R-D22')]).toEqual([1, 0]);
    tekan('btnA');
    tekan('btnA');
    tekan('btnA');
    s.run(800);
    expect(serialOf(s.events)).toContain('Tim merah menang!');
    expect(serialOf(s.events)).toMatch(/Permainan baru\r?\nMerah 0 - 0 Biru/);
  }, 120_000);

  test('RK-093: tekan singkat menyalakan lampu, tekan lama berganti ke mode kedip', async () => {
    const s = await bootEsp('rk-093');
    s.run(100);
    s.inputs.setPressed('btn', true);
    s.run(200);
    s.inputs.setPressed('btn', false);
    s.run(200);
    expect(serialOf(s.events)).toContain('Tekan singkat: lampu menyala');
    expect(s.bus.level('R-D4')).toBe(1);
    s.inputs.setPressed('btn', true);
    s.run(1500);
    s.inputs.setPressed('btn', false);
    s.run(1300);
    expect(serialOf(s.events)).toContain('Tekan lama: mode kedip');
    expect(serialOf(s.events)).not.toContain('lampu padam');
    expect(risingEdges(s.bus, 'R-D4', 2100, 3300)).toBeGreaterThanOrEqual(1);
  }, 120_000);
});

describe('ATmega328P: RK-094–100', () => {
  test('RK-094: tombol → lampu menyala 5 detik lalu padam', () => {
    const s = bootAtmega('rk-094');
    s.run(500);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(6000);
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P15', 300_000)).toBe(0);
    expect(s.bus.levelAt('P15', 3_000_000)).toBe(1);
    expect(s.bus.levelAt('P15', 6_200_000)).toBe(0);
  }, 120_000);

  test('RK-095: tombol → LED menyala selama dua nada ± 0,6 detik', () => {
    const s = bootAtmega('rk-095');
    s.run(200);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(1200);
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P15', 400_000)).toBe(1);
    expect(s.bus.levelAt('P15', 1_400_000)).toBe(0);
    // 300 getaran "ting" + ± 187 getaran "tong".
    const getar = risesIn(s.bus, 'P17', 0, 1500);
    expect(getar).toBeGreaterThan(450);
    expect(getar).toBeLessThan(520);
  }, 120_000);

  test('RK-096: tombol → tepat satu LED menyala setelah animasi', () => {
    const s = bootAtmega('rk-096');
    s.run(137);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(800);
    expect(s.errors).toEqual([]);
    const lit = [s.bus.levelAt('P15', 1_000_000), s.bus.levelAt('P16', 1_000_000)];
    expect(lit.filter((v) => v === 1)).toHaveLength(1);
  }, 120_000);

  test('RK-097: nada do ± 523 Hz, LED menyala sekali per nada', () => {
    const s = bootAtmega('rk-097');
    s.run(3500);
    expect(s.errors).toEqual([]);
    const getar = risesIn(s.bus, 'P19', 0, 100);
    expect(getar).toBeGreaterThan(35);
    expect(getar).toBeLessThan(56);
    expect(risesIn(s.bus, 'P15', 0, 3000)).toBeGreaterThanOrEqual(6);
  }, 120_000);

  test('RK-098: merah → tombol → hijau dengan 10 tik → kembali merah', () => {
    const s = bootAtmega('rk-098');
    s.run(200);
    s.inputs.setPressed('btn', true);
    s.run(100);
    s.inputs.setPressed('btn', false);
    s.run(9700);
    expect(s.errors).toEqual([]);
    const at = (ms: number) => [s.bus.levelAt('P15', ms * 1000), s.bus.levelAt('P16', ms * 1000)];
    expect(at(1500)).toEqual([1, 0]);
    expect(at(3000)).toEqual([0, 1]);
    expect(risesIn(s.bus, 'P17', 2000, 7500)).toBe(10);
    expect(at(9800)).toEqual([1, 0]);
  }, 120_000);

  test('RK-099: 100 cm hijau, 10 cm merah tetap, 35 cm merah berkedip', () => {
    const s = bootAtmega('rk-099');
    s.inputs.setValue('hc', 100);
    s.run(500);
    expect([s.bus.levelAt('P15', 450_000), s.bus.levelAt('P16', 450_000)]).toEqual([1, 0]);
    s.inputs.setValue('hc', 10);
    s.run(500);
    expect([s.bus.levelAt('P15', 950_000), s.bus.levelAt('P16', 950_000)]).toEqual([0, 1]);
    s.inputs.setValue('hc', 35);
    s.run(2000);
    expect(s.bus.levelAt('P15', 2_900_000)).toBe(0);
    expect(risesIn(s.bus, 'P16', 1000, 3000)).toBeGreaterThanOrEqual(2);
    expect(s.errors).toEqual([]);
  }, 120_000);

  test('RK-100: dua tekanan tombol → servo pindah dari 0° ke 90°', () => {
    const s = bootAtmega('rk-100');
    s.run(300);
    expect(servoAngle(s.bus, 300_000)).toBeLessThan(15);
    for (let i = 0; i < 2; i++) {
      s.inputs.setPressed('btn', true);
      s.run(100);
      s.inputs.setPressed('btn', false);
      s.run(200);
    }
    expect(s.errors).toEqual([]);
    const sudut = servoAngle(s.bus, 900_000);
    expect(sudut).toBeGreaterThan(80);
    expect(sudut).toBeLessThan(105);
  }, 120_000);
});

describe('Raspberry Pi: RK-101–110', () => {
  test('RK-101: SOS = 9 kedipan di GPIO17', async () => {
    const s = await runPi('rk-101', 6700);
    expect(s.errors).toEqual([]);
    expect(risesIn(s.bus, 'P11', 0, 6700)).toBe(9);
    expect(s.serial).toContain('SOS terkirim');
  }, 120_000);

  test('RK-102: tombol → lampu menyala 5 detik lalu padam', async () => {
    const s = await runPi('rk-102', 6500, pressDuring('btn', [[300, 400]]));
    expect(s.errors).toEqual([]);
    expect(s.bus.levelAt('P11', 3_000_000)).toBe(1);
    expect(s.bus.levelAt('P11', 6_200_000)).toBe(0);
    expect(s.serial).toContain('Lampu padam');
  }, 120_000);

  test('RK-103: tombol → satu sisi koin, LED-nya menyala', async () => {
    const s = await runPi('rk-103', 1500, pressDuring('btnA', [[300, 400]]));
    expect(s.errors).toEqual([]);
    const m = /(Angka|Gambar)! \(Angka (\d), Gambar (\d)\)/.exec(s.serial);
    expect(m).not.toBeNull();
    const lit = [s.bus.levelAt('P12', 1_400_000), s.bus.levelAt('P16', 1_400_000)];
    expect(lit).toEqual(m![1] === 'Angka' ? [1, 0] : [0, 1]);
  }, 120_000);

  test('RK-104: tiga tekanan membuka pintu, satu tekanan membunyikan buzzer', async () => {
    const benar = await runPi('rk-104', 3500, pressDuring('btn', [[300, 400], [700, 800], [1100, 1200]]));
    expect(benar.errors).toEqual([]);
    expect(benar.serial).toContain('Kode benar, pintu terbuka');
    expect(benar.bus.levelAt('P12', 3_000_000)).toBe(1);
    const salah = await runPi('rk-104', 3000, pressDuring('btn', [[300, 400]]));
    expect(salah.serial).toContain('Kode salah (1 tekanan)');
    expect(salah.bus.levelAt('P22', 2_800_000)).toBe(1);
  }, 120_000);

  test('RK-105: hijau → tombol → kuning → merah 5 detik → hijau', async () => {
    const s = await runPi('rk-105', 9500, pressDuring('btn', [[500, 600]]));
    expect(s.errors).toEqual([]);
    const at = (ms: number) => ['P12', 'P16', 'P22'].map((p) => s.bus.levelAt(p, ms * 1000));
    expect(at(300)).toEqual([0, 0, 1]);
    expect(at(2200)).toEqual([0, 1, 0]);
    expect(at(4000)).toEqual([1, 0, 0]);
    expect(at(9200)).toEqual([0, 0, 1]);
    expect(s.serial).toContain('Silakan menyeberang');
  }, 120_000);

  test('RK-106: setelah 10 detik pengingat berbunyi sampai tombol ditekan', async () => {
    const s = await runPi('rk-106', 14_000, pressDuring('btn', [[12_300, 13_300]]));
    expect(s.errors).toEqual([]);
    expect(risesIn(s.bus, 'P22', 0, 9900)).toBe(0);
    expect(risesIn(s.bus, 'P22', 10_000, 12_300)).toBeGreaterThanOrEqual(2);
    expect(s.serial).toContain('Sudah minum 1 gelas');
    expect(risesIn(s.bus, 'P22', 13_400, 14_000)).toBe(0);
  }, 120_000);

  test('RK-107: separuh hitung mundur → jarum di ± 90°', async () => {
    const s = await runPi('rk-107', 5200);
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('Sisa 5.0 detik');
    const sudut = servoAngle(s.bus, 5_200_000);
    expect(sudut).toBeGreaterThan(80);
    expect(sudut).toBeLessThan(100);
  }, 120_000);

  test('RK-108: acuan 150 cm, orang di 40 cm → buzzer tiga kali', async () => {
    const s = await runPi('rk-108', 4500, distanceBy((ms) => (ms < 3000 ? 150 : 40)));
    expect(s.errors).toEqual([]);
    expect(s.serial).toMatch(/Jarak acuan 1(49|50|51) cm/);
    expect(s.serial).toMatch(/Penyusup! Jarak (39|40|41) cm/);
    expect(risesIn(s.bus, 'P26', 0, 3000)).toBe(0);
    expect(risesIn(s.bus, 'P26', 3000, 4000)).toBe(3);
  }, 120_000);

  test('RK-109: di 0,5 detik LED pertama paling terang', async () => {
    const s = await runPi('rk-109', 510);
    expect(s.errors).toEqual([]);
    expect(s.bus.pins.get('P12')?.pwm?.duty).toBeGreaterThan(0.9);
    expect(s.bus.pins.get('P16')?.pwm?.duty ?? 0).toBeLessThan(0.4);
    expect(s.bus.pins.get('P22')?.pwm?.duty ?? 0).toBeLessThan(0.4);
  }, 120_000);

  test('RK-110: dua orang lewat → dihitung dua kali, buzzer dua kali', async () => {
    const s = await runPi('rk-110', 4500, distanceBy((ms) => (Math.floor(ms / 1000) % 2 === 1 ? 30 : 100)));
    expect(s.errors).toEqual([]);
    expect(s.serial).toContain('Pengunjung ke-2');
    expect(s.serial).not.toContain('Pengunjung ke-3');
    expect(risesIn(s.bus, 'P26', 0, 4500)).toBe(2);
  }, 120_000);
});
