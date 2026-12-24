import { describe, expect, test } from 'vitest';
import { CarSim, TRACKS } from '../../src/sim/car';

const run = (car: CarSim, ms: number) => {
  const from = (car as unknown as { tUs?: number }).tUs ?? 0;
  for (let t = from / 1000; t <= from / 1000 + ms; t += 10) car.advance(t * 1000);
};

describe('labirin', () => {
  test('sonar samping kiri dan kanan mengukur jarak ke dinding lorong', () => {
    const car = new CarSim({ track: 'labirin', left: 'a', right: 'b', sonars: [{ id: 'kiri', deg: 90 }, { id: 'kanan', deg: -90 }] });
    // Di lorong bawah (y 120..160), menghadap kanan: dinding kiri y = 120, dinding kanan y = 160.
    car.pose = { x: 100, y: 140, h: 0 };
    expect(car.sonarAt(90)).toBeGreaterThan(8);
    expect(car.sonarAt(90)).toBeLessThan(14);
    expect(car.sonarAt(-90)).toBeGreaterThan(8);
    expect(car.sonarAt(-90)).toBeLessThan(14);
  });

  test('sampai di kotak finis memberi hasil "sampai"', () => {
    const car = new CarSim({ track: 'labirin', left: 'a', right: 'b' });
    const g = TRACKS.labirin.goal!;
    car.pose = { x: g.x + g.w / 2 + 15, y: g.y + g.h / 2, h: Math.PI };
    car.setDrive(1, 1);
    run(car, 600);
    expect(car.state().result).toBe('sampai');
  });
});

describe('sumo', () => {
  test('di tengah ring lantai hitam: kelima sensor membaca 1; di garis tepi putih membaca 0', () => {
    const car = new CarSim({ track: 'sumo', left: 'a', right: 'b', line: 'ln' });
    car.pose = { x: 120, y: 80, h: 0 };
    expect(car.lineBits()).toEqual([true, true, true, true, true]);
    car.pose = { x: 120 + 67 - 8, y: 80, h: 0 };
    expect(car.lineBits().every((b) => !b)).toBe(true);
  });

  test('sonar melihat robot lawan di depan', () => {
    const car = new CarSim({ track: 'sumo', left: 'a', right: 'b' });
    car.pose = { x: 85, y: 80, h: 0 };
    const d = car.sonarAt(0);
    expect(d).toBeGreaterThan(40);
    expect(d).toBeLessThan(55);
  });

  test('mendorong lawan yang bersentuhan miring tetap mengikuti arah hadap mobil', () => {
    const car = new CarSim({ track: 'sumo', left: 'a', right: 'b' });
    car.pose = { x: 120, y: 80, h: 0 };
    car.opp = { x: 136, y: 88, h: Math.PI };
    car.setDrive(1, 1);
    run(car, 400);
    // Bilah depan mendorong lawan ke depan, bukan membuatnya tergelincir ke samping.
    expect(car.opp!.y - 88).toBeLessThan(4);
    expect(car.opp!.x).toBeGreaterThan(140);
  });

  test('mendorong lawan keluar ring = menang', () => {
    const car = new CarSim({ track: 'sumo', left: 'a', right: 'b' });
    car.setDrive(1, 1);
    run(car, 6000);
    expect(car.state().result).toBe('menang');
  });

  test('keluar ring sendiri = kalah, mobil berhenti', () => {
    const car = new CarSim({ track: 'sumo', left: 'a', right: 'b' });
    car.pose = { x: 120, y: 30, h: -Math.PI / 2 };
    car.setDrive(1, 1);
    run(car, 2000);
    expect(car.state().result).toBe('kalah');
    const y = car.pose.y;
    run(car, 500);
    expect(car.pose.y).toBeCloseTo(y, 3);
  });
});

describe('pencapit', () => {
  test('menutup capit di depan kaleng lalu membawanya ke zona = selesai', () => {
    const car = new CarSim({ track: 'ambil', left: 'a', right: 'b', gripper: 'g' });
    const can = TRACKS.ambil.items![0];
    car.pose = { x: can.x - 16, y: can.y, h: 0 };
    car.setGrip(true);
    expect(car.state().held).toBe(true);
    car.setDrive(1, 1);
    run(car, 1500);
    car.setDrive(0, 0);
    run(car, 300);
    car.setGrip(false);
    expect(car.state().held).toBe(false);
    expect(car.state().result).toBe('selesai');
  });

  test('capit ditutup jauh dari kaleng tidak memegang apa pun', () => {
    const car = new CarSim({ track: 'ambil', left: 'a', right: 'b', gripper: 'g' });
    car.setGrip(true);
    expect(car.state().held).toBe(false);
  });

  test('sonar melihat kaleng di depan', () => {
    const car = new CarSim({ track: 'ambil', left: 'a', right: 'b' });
    const can = TRACKS.ambil.items![0];
    car.pose = { x: can.x - 40, y: can.y, h: 0 };
    const d = car.sonarAt(0);
    expect(d).toBeGreaterThan(25);
    expect(d).toBeLessThan(30);
  });

  test('zona tujuan terbaca hitam oleh sensor garis', () => {
    const car = new CarSim({ track: 'ambil', left: 'a', right: 'b', line: 'ln' });
    const z = TRACKS.ambil.zones![0];
    car.pose = { x: z.x + 4, y: z.y + z.h / 2, h: 0 };
    expect(car.lineBits()).toEqual([true, true, true, true, true]);
  });
});
