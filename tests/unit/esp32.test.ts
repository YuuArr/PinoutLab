import { describe, expect, test } from 'vitest';
import { esp32DevkitV1 } from '../../src/boards/esp32DevkitV1';

const LEFT = ['EN', 'VP', 'VN', 'D34', 'D35', 'D32', 'D33', 'D25', 'D26', 'D27', 'D14', 'D12', 'D13', 'GND', 'VIN'];
const RIGHT = ['D23', 'D22', 'TX0', 'RX0', 'D21', 'D19', 'D18', 'D5', 'TX2', 'RX2', 'D4', 'D2', 'D15', 'GND', '3V3'];
const side = (prefix: string) => esp32DevkitV1.pins.filter((p) => p.id.startsWith(prefix));

describe('ESP32 DevKit V1 (30 pin)', () => {
  test('punya 30 pin', () => {
    expect(esp32DevkitV1.pins.filter((p) => p.kind !== 'usb')).toHaveLength(30);
  });

  test('label sisi kiri dan kanan sesuai silkscreen, urut atas ke bawah', () => {
    expect(side('L-').map((p) => p.label)).toEqual(LEFT);
    expect(side('R-').map((p) => p.label)).toEqual(RIGHT);
  });

  test('jarak antar pin berurutan 2.54 mm dan satu sisi segaris', () => {
    for (const s of [side('L-'), side('R-')]) {
      for (let i = 1; i < s.length; i++) {
        expect(s[i].at.y - s[i - 1].at.y).toBeCloseTo(2.54, 9);
        expect(s[i].at.x).toBe(s[0].at.x);
      }
    }
  });

  test('pin bermasalah punya peringatan', () => {
    for (const id of ['L-VP', 'L-VN', 'L-D34', 'L-D35', 'L-D12', 'R-D2', 'R-D15', 'R-TX0', 'R-RX0']) {
      expect(esp32DevkitV1.pins.find((p) => p.id === id)?.warn, id).toBeTruthy();
    }
  });

  test('tegangan logika GPIO 3.3V dan sumber data dicatat', () => {
    expect(esp32DevkitV1.pins.find((p) => p.id === 'R-D23')?.voltage).toBe('3V3');
    expect(esp32DevkitV1.pins.find((p) => p.id === 'L-VIN')?.voltage).toBe('VIN');
    expect(esp32DevkitV1.source.length).toBeGreaterThan(0);
  });
});
