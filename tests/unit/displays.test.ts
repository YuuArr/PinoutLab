// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { Ds3231, fromSeconds, RTC_ADDR, secondsSince2000 } from '../../src/sim/ds3231';
import { OLED_ADDR, Ssd1306 } from '../../src/sim/ssd1306';
import { Tm1637 } from '../../src/sim/tm1637';
import { power, uno } from './rig';

describe('SSD1306', () => {
  test('perintah tampil + data mode horizontal mengisi RAM berurutan dan pindah halaman', () => {
    const o = new Ssd1306();
    o.start();
    for (const b of [0x00, 0xaf, 0x20, 0x00, 0x21, 126, 127, 0x22, 0, 7]) o.write(b);
    o.start();
    for (const b of [0x40, 0x01, 0x02, 0x03]) o.write(b);
    expect(o.on).toBe(true);
    expect([o.ram[126], o.ram[127], o.ram[128 + 126]]).toEqual([1, 2, 3]);
    expect(o.pixel(126, 0)).toBe(true);
    expect(o.pixel(127, 1)).toBe(true);
    expect(o.pixel(126, 8)).toBe(true);
  });

  test('byte kontrol dengan Co=1 hanya berlaku untuk satu byte', () => {
    const o = new Ssd1306();
    o.start();
    for (const b of [0x80, 0xa7, 0xc0, 0xff]) o.write(b);
    expect(o.invert).toBe(true);
    expect(o.ram[0]).toBe(0xff);
  });

  test('alamat I2C 0x3C, hanya bila tersambung dan bertenaga', () => {
    const { bus } = uno([['o', 'oled']], [...power('o'), ['o', 'SDA', 'uno', 'A4'], ['o', 'SCL', 'uno', 'A5']]);
    const d = bus.models.devices;
    expect(d.i2cConnect(OLED_ADDR, 'A4', 'A5', 0)).toBe(true);
    d.i2cWrite(0x00);
    d.i2cWrite(0xaf);
    d.i2cStop();
    expect(bus.models.partStates(0).o).toMatchObject({ powered: true, on: true });
    const off = uno([['o', 'oled']], [['o', 'SDA', 'uno', 'A4'], ['o', 'SCL', 'uno', 'A5']]);
    expect(off.bus.models.devices.i2cConnect(OLED_ADDR, 'A4', 'A5', 0)).toBe(false);
  });
});

describe('DS3231', () => {
  const read = (r: Ds3231, t: number) => {
    r.start(t, false);
    r.write(0x00);
    r.stop();
    r.start(t, true);
    const b = Array.from({ length: 7 }, () => r.read());
    r.stop();
    return b;
  };

  test('waktu berjalan mengikuti jam simulasi dan register BCD', () => {
    const r = new Ds3231(secondsSince2000(2026, 12, 24, 23, 59, 58));
    expect(read(r, 0)).toEqual([0x58, 0x59, 0x23, 4, 0x24, 0x12, 0x26]);
    expect(read(r, 3_000_000)).toEqual([0x01, 0x00, 0x00, 5, 0x25, 0x12, 0x26]);
  });

  test('menulis register waktu menyetel jam (adjust)', () => {
    const r = new Ds3231(0);
    r.start(5_000_000, false);
    for (const b of [0x00, 0x30, 0x15, 0x08, 1, 0x17, 0x08, 0x25]) r.write(b);
    r.stop();
    expect(fromSeconds(r.seconds(6_000_000))).toMatchObject({ y: 2025, mo: 8, d: 17, h: 8, mi: 15, s: 31, dow: 7 });
  });

  test('suhu chip di register 0x11–0x12 (kelipatan 0.25 °C)', () => {
    const r = new Ds3231(0, () => 27.3);
    r.start(0, false);
    r.write(0x11);
    r.start(0, true);
    expect([r.read(), r.read()]).toEqual([27, 0x40]);
  });

  test('alamat 0x68 dibaca lewat Devices', () => {
    const { bus } = uno([['r', 'rtc']], [...power('r'), ['r', 'SDA', 'uno', 'A4'], ['r', 'SCL', 'uno', 'A5']]);
    const d = bus.models.devices;
    expect(d.i2cConnect(RTC_ADDR, 'A4', 'A5', 0)).toBe(true);
    d.i2cWrite(0x0e);
    d.i2cStop();
    expect(d.i2cConnect(RTC_ADDR, 'A4', 'A5', 0, true)).toBe(true);
    expect(d.i2cRead()).toBe(0x1c);
  });
});

describe('TM1637', () => {
  /** Bit-bang seperti pustaka TM1637Display: CLK/DIO open-drain. */
  const send = (chip: Tm1637, bytes: number[]) => {
    chip.lines(1, 1);
    chip.lines(1, 0);
    let ack = true;
    for (const b of bytes) {
      for (let i = 0; i < 8; i++) {
        chip.lines(0, 0);
        chip.lines(0, (b >> i) & 1);
        chip.lines(1, (b >> i) & 1);
      }
      chip.lines(0, 1);
      ack &&= chip.holdsDio;
      chip.lines(1, 1);
      chip.lines(0, 1);
      ack &&= !chip.holdsDio;
    }
    chip.lines(0, 0);
    chip.lines(1, 0);
    chip.lines(1, 1);
    return ack;
  };

  test('perintah data, alamat + 4 digit, kontrol tampilan', () => {
    const t = new Tm1637();
    expect(send(t, [0x40])).toBe(true);
    send(t, [0xc0, 0x06, 0x5b | 0x80, 0x4f, 0x66]);
    send(t, [0x88 | 5]);
    expect(t.text()).toBe('06,db,4f,66');
    expect([t.on, t.brightness]).toEqual([true, 5]);
    send(t, [0x80]);
    expect(t.on).toBe(false);
  });
});
