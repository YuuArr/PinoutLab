import { describe, expect, test } from 'vitest';
import { CarSim, MAX_WHEEL_CM_S, TRACKS, onLine, wheelTarget } from '../../src/sim/car';

const run = (car: CarSim, ms: number, from = 0) => {
  for (let t = from; t <= from + ms; t += 10) car.advance(t * 1000);
};

describe('mobil penggerak diferensial', () => {
  test('duty di bawah ambang tidak memutar roda TT', () => {
    expect(wheelTarget(0.2)).toBe(0);
    expect(wheelTarget(1)).toBe(MAX_WHEEL_CM_S);
    expect(wheelTarget(-0.5)).toBe(-0.5 * MAX_WHEEL_CM_S);
  });

  test('dua roda sama cepat: maju lurus ± 60 cm per detik', () => {
    const car = new CarSim({ track: 'rintangan', left: 'a', right: 'b' });
    car.pose = { x: 30, y: 140, h: 0 };
    car.setDrive(1, 1);
    run(car, 1000);
    expect(car.pose.x - 30).toBeGreaterThan(50);
    expect(car.pose.x - 30).toBeLessThan(62);
    expect(car.pose.y).toBeCloseTo(140, 3);
  });

  test('roda kanan lebih cepat membelokkan mobil ke kiri (ke atas layar)', () => {
    const car = new CarSim({ track: 'rintangan', left: 'a', right: 'b' });
    car.pose = { x: 30, y: 140, h: 0 };
    car.setDrive(0.4, 1);
    run(car, 300);
    expect(car.pose.h).toBeLessThan(0);
    expect(car.pose.y).toBeLessThan(140);
  });

  test('putar di tempat: roda berlawanan arah tidak menggeser posisi', () => {
    const car = new CarSim({ track: 'rintangan', left: 'a', right: 'b' });
    car.pose = { x: 30, y: 140, h: 0 };
    car.setDrive(1, -1);
    run(car, 500);
    expect(car.pose.h).toBeGreaterThan(2);
    expect(Math.hypot(car.pose.x - 30, car.pose.y - 140)).toBeLessThan(0.01);
  });

  test('dinding menghentikan mobil', () => {
    const car = new CarSim({ track: 'rintangan', left: 'a', right: 'b' });
    car.pose = { x: 200, y: 80, h: 0 };
    car.setDrive(1, 1);
    run(car, 2000);
    expect(car.hit).toBe(true);
    expect(car.pose.x).toBeLessThanOrEqual(240 - 9 + 0.5);
  });

  test('menabrak sudut kotak miring: mobil menggeser sepanjang sisi, tidak tersangkut', () => {
    const car = new CarSim({ track: 'rintangan', left: 'a', right: 'b' });
    car.pose = { x: 189, y: 125.5, h: 1.966 };
    car.setDrive(0.7, 0.7);
    run(car, 500);
    expect(car.pose.y).toBeGreaterThan(135);
  });

  test('di posisi awal oval hanya sensor tengah di atas garis', () => {
    const car = new CarSim({ track: 'oval', left: 'a', right: 'b' });
    expect(car.lineBits()).toEqual([false, false, true, false, false]);
    car.pose = { ...car.pose, y: car.pose.y - 2 };
    // Mobil bergeser ke kiri garis: garis terlihat di sensor kanan.
    expect(car.lineBits().slice(3).some(Boolean)).toBe(true);
  });

  test('semua lintasan garis dimulai tepat di atas garis', () => {
    for (const t of ['oval', 'angka-8', 'siku'] as const) {
      const car = new CarSim({ track: t, left: 'a', right: 'b' });
      expect(onLine(TRACKS[t], car.sensorPoint(2))).toBe(true);
    }
  });

  test('HC-SR04 mengukur jarak ke dinding di depan dan menoleh dengan servo', () => {
    const car = new CarSim({ track: 'rintangan', left: 'a', right: 'b' });
    car.pose = { x: 200, y: 80, h: 0 };
    // Ujung sensor 9 cm di depan poros: dinding kanan (x = 240) berjarak 31 cm.
    expect(car.sonarCm(90)).toBeCloseTo(31, 0);
    // Menoleh ke kanan (0°) = menghadap bawah layar: dinding bawah 80 cm di bawah poros.
    expect(car.sonarCm(0)).toBeGreaterThan(70);
    expect(car.sonarCm(0)).toBeLessThan(81);
  });
});
