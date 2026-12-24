// @vitest-environment node
// Proyek mobil robot RK-133..RK-137: mobil benar-benar bergerak di arena.
import { describe, expect, test } from 'vitest';
import { CAR_STATE_ID } from '../../src/sim/models';
import { bootEsp, btOf, serialOf } from './simHarness';

type Boot = Awaited<ReturnType<typeof bootEsp>>;
interface CarView {
  x: number;
  y: number;
  h: number;
  hit: boolean;
  line: string;
}
const carOf = (s: Boot) => s.bus.models.partStates(s.clock.nowUs())[CAR_STATE_ID] as unknown as CarView;

/** Menjalankan simulasi per 100 ms dan mencatat posisi mobil. */
function drive(s: Boot, ms: number) {
  const trail: CarView[] = [];
  for (let t = 0; t < ms; t += 100) {
    s.run(100);
    trail.push(carOf(s));
  }
  return trail;
}

/** Banyak petak 40×40 cm berbeda yang pernah dilewati: ukuran seberapa luas mobil menjelajah. */
const cellsVisited = (trail: CarView[]) => new Set(trail.map((c) => `${Math.floor(c.x / 40)},${Math.floor(c.y / 40)}`)).size;

describe('Line follower', () => {
  test('RK-133: mengitari lintasan oval tanpa kehilangan garis', async () => {
    const s = await bootEsp('rk-133');
    const trail = drive(s, 12_000);
    expect(trail.filter((c) => c.line === '00000').length).toBeLessThanOrEqual(2);
    // Sudah melewati ujung kanan, sisi bawah, dan ujung kiri oval.
    expect(Math.max(...trail.map((c) => c.x))).toBeGreaterThan(215);
    expect(Math.max(...trail.map((c) => c.y))).toBeGreaterThan(125);
    expect(Math.min(...trail.map((c) => c.x))).toBeLessThan(25);
    expect(serialOf(s.events)).toContain('Line follower siap');
  }, 300_000);

  test('RK-134: PID mengikuti angka 8 sampai kembali ke titik awal', async () => {
    const s = await bootEsp('rk-134');
    const trail = drive(s, 14_000);
    expect(trail.filter((c) => c.line === '00000').length).toBeLessThanOrEqual(2);
    expect(Math.min(...trail.map((c) => c.x))).toBeLessThan(35);
    expect(Math.max(...trail.map((c) => c.x))).toBeGreaterThan(205);
    expect(serialOf(s.events)).toMatch(/Error: -?\d/);
  }, 300_000);
});

describe('Penghindar rintangan', () => {
  test('RK-135: menjelajah arena tanpa tersangkut di dinding', async () => {
    const s = await bootEsp('rk-135');
    const trail = drive(s, 30_000);
    expect(trail.filter((c) => c.hit).length).toBeLessThanOrEqual(3);
    expect(cellsVisited(trail)).toBeGreaterThanOrEqual(6);
    expect(serialOf(s.events)).toMatch(/Rintangan \d+ cm/);
  }, 300_000);

  test('RK-136: menoleh kiri-kanan lalu memilih sisi yang lebih lega', async () => {
    const s = await bootEsp('rk-136');
    const trail = drive(s, 30_000);
    expect(trail.filter((c) => c.hit).length).toBeLessThanOrEqual(3);
    expect(cellsVisited(trail)).toBeGreaterThanOrEqual(8);
    expect(serialOf(s.events)).toMatch(/kiri \d+ cm, kanan \d+ cm: belok (kiri|kanan)/);
  }, 300_000);
});

describe('Mobil remote Bluetooth', () => {
  test('RK-137: F maju lurus, R berputar, S berhenti', async () => {
    const s = await bootEsp('rk-137');
    s.run(300);
    const start = carOf(s);
    s.inputs.push('bt', 'F');
    s.run(1000);
    const maju = carOf(s);
    expect(maju.x - start.x).toBeGreaterThan(25);
    // UI hanya melihat event state: mobil yang melaju tanpa perubahan pin tetap dikirim per frame.
    const xs = s.events.flatMap((e) => (e.t === 'state' && e.parts[CAR_STATE_ID] ? [e.parts[CAR_STATE_ID].x as number] : []));
    expect(new Set(xs).size).toBeGreaterThanOrEqual(15);
    expect(Math.abs(maju.y - start.y)).toBeLessThan(2);
    s.inputs.push('bt', 'R');
    s.run(300);
    // Belok kanan di layar = sudut hadap bertambah (sumbu y ke bawah).
    expect(carOf(s).h).toBeGreaterThan(maju.h + 0.5);
    s.inputs.push('bt', 'S');
    s.run(500);
    const diam = carOf(s);
    s.run(500);
    expect(Math.hypot(carOf(s).x - diam.x, carOf(s).y - diam.y)).toBeLessThan(0.5);
    expect(btOf(s.events)).toContain('Perintah F');
  }, 120_000);
});

interface CarResult extends CarView {
  result: string;
  held: boolean;
}
const resultOf = (s: Boot) => carOf(s) as unknown as CarResult;

/** Jalankan per 100 ms sampai hasil arena muncul atau waktu habis; kembalikan jejaknya. */
function untilResult(s: Boot, ms: number) {
  const trail: CarResult[] = [];
  for (let t = 0; t < ms; t += 100) {
    s.run(100);
    trail.push(resultOf(s));
    if (trail[trail.length - 1].result) break;
  }
  return trail;
}

describe('Mobil tahap 2', () => {
  test('RK-138: penelusur dinding kiri sampai di kotak finis labirin', async () => {
    const s = await bootEsp('rk-138');
    const trail = untilResult(s, 60_000);
    expect(trail[trail.length - 1].result).toBe('sampai');
    expect(trail.filter((c) => c.hit).length).toBeLessThanOrEqual(5);
    expect(serialOf(s.events)).toMatch(/Kiri \d+ cm, depan \d+ cm/);
  }, 300_000);

  test('RK-139: robot sumo mendorong lawan keluar ring', async () => {
    const s = await bootEsp('rk-139');
    const trail = untilResult(s, 20_000);
    expect(trail[trail.length - 1].result).toBe('menang');
    expect(serialOf(s.events)).toContain('Lawan terlihat');
  }, 300_000);

  test('RK-140: maju ke kaleng, capit, bawa ke zona, lepas lewat Bluetooth', async () => {
    const s = await bootEsp('rk-140');
    s.run(300);
    s.inputs.push('bt', 'F');
    for (let t = 0; t < 4000 && carOf(s).x < 112; t += 20) s.run(20);
    s.inputs.push('bt', 'S');
    s.run(400);
    s.inputs.push('bt', 'C');
    s.run(600);
    expect(resultOf(s).held).toBe(true);
    s.inputs.push('bt', 'F');
    for (let t = 0; t < 4000 && carOf(s).x < 192; t += 20) s.run(20);
    s.inputs.push('bt', 'S');
    s.run(400);
    s.inputs.push('bt', 'O');
    s.run(600);
    expect(resultOf(s).result).toBe('selesai');
    expect(btOf(s.events)).toContain('Capit tutup');
  }, 120_000);

  test('RK-141: mengikuti garis, mencapit kaleng, lalu melepasnya di zona hitam', async () => {
    const s = await bootEsp('rk-141');
    const trail = untilResult(s, 25_000);
    expect(trail.some((c) => c.held)).toBe(true);
    expect(trail[trail.length - 1].result).toBe('selesai');
    expect(serialOf(s.events)).toContain('Kaleng dicapit');
  }, 300_000);
});
