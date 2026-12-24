// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { crc8, romFor, tempRaw } from '../../src/sim/onewire';
import { power, uno } from './rig';

/** Master 1-Wire dengan pewaktuan pustaka OneWire, lewat pin D2 board. */
function master() {
  const { bus, inputs } = uno([['t', 'ds18b20']], [...power('t'), ['t', 'DAT', 'uno', 'D2']]);
  let t = 1000;
  const low = () => {
    bus.write('D2', 0, t);
    bus.setMode('D2', 'output', t);
  };
  const release = () => bus.setMode('D2', 'input', t);
  const reset = () => {
    low();
    t += 480;
    release();
    t += 70;
    const present = bus.read('D2', t) === 0;
    t += 410;
    return present;
  };
  const writeBit = (b: number) => {
    low();
    t += b ? 10 : 65;
    bus.write('D2', 1, t);
    t += b ? 55 : 5;
    release();
  };
  const readBit = () => {
    low();
    t += 3;
    release();
    t += 10;
    const r = bus.read('D2', t);
    t += 53;
    return r;
  };
  const write = (byte: number) => {
    for (let i = 0; i < 8; i++) writeBit((byte >> i) & 1);
  };
  const read = () => {
    let v = 0;
    for (let i = 0; i < 8; i++) v |= readBit() << i;
    return v;
  };
  return { bus, inputs, reset, write, read, readBit, writeBit, wait: (us: number) => (t += us) };
}

describe('DS18B20 1-Wire', () => {
  test('CRC8 Dallas dari contoh datasheet Maxim', () => {
    expect(crc8([0x02, 0x1c, 0xb8, 0x01, 0x00, 0x00, 0x00])).toBe(0xa2);
  });

  test('register suhu: 25.0625 °C = 0x0191, −10.125 °C = 0xFF5E', () => {
    expect(tempRaw(25.0625, 12)).toBe(0x0191);
    expect(tempRaw(-10.125, 12)).toBe(0xff5e);
  });

  test('reset dijawab pulsa kehadiran; tanpa catu tidak ada jawaban', () => {
    expect(master().reset()).toBe(true);
    const { bus } = uno([['t', 'ds18b20']], [['t', 'DAT', 'uno', 'D2']]);
    bus.write('D2', 0, 0);
    bus.setMode('D2', 'output', 0);
    bus.setMode('D2', 'input', 480);
    expect(bus.read('D2', 550)).toBe(0);
  });

  test('Skip ROM, Convert T, Read Scratchpad memberi suhu slider dan CRC benar', () => {
    const m = master();
    m.inputs.setValue('t', 31.5);
    expect(m.reset()).toBe(true);
    m.write(0xcc);
    m.write(0x44);
    expect(m.readBit()).toBe(0);
    m.wait(750_000);
    expect(m.readBit()).toBe(1);
    m.reset();
    m.write(0xcc);
    m.write(0xbe);
    const pad = Array.from({ length: 9 }, () => m.read());
    expect(crc8(pad.slice(0, 8))).toBe(pad[8]);
    expect(((pad[1] << 8) | pad[0]) / 16).toBe(31.5);
  });

  test('sebelum konversi pertama register berisi 85 °C seperti chip asli', () => {
    const m = master();
    m.reset();
    m.write(0xcc);
    m.write(0xbe);
    const lo = m.read();
    const hi = m.read();
    expect(((hi << 8) | lo) / 16).toBe(85);
  });

  test('Read ROM memberi alamat keluarga 0x28 dan Search ROM menemukannya', () => {
    const m = master();
    m.reset();
    m.write(0x33);
    const rom = Array.from({ length: 8 }, () => m.read());
    expect(rom).toEqual(romFor('t'));
    m.reset();
    m.write(0xf0);
    const found: number[] = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 64; i++) {
      const a = m.readBit();
      const b = m.readBit();
      expect(a).not.toBe(b);
      found[i >> 3] |= a << (i & 7);
      m.writeBit(a);
    }
    expect(found).toEqual(rom);
  });
});
