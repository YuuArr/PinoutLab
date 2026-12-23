// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { Circuit, PlacedPart, Wire } from '../../src/circuit/types';
import type { PartId } from '../../src/geometry/types';
import { SimBus } from '../../src/sim/bus';
import { dhtFrame, DHT_MIN_INTERVAL_US, LCD_ADDR, PIR_HOLD_US, STEPPER_HALF_STEPS } from '../../src/sim/devices';
import { MemoryInputs } from '../../src/sim/inputs';
import { withUsb } from './power';

type Link = [string, string, string, string];

function uno(parts: [string, PartId][], links: Link[]): { bus: SimBus; inputs: MemoryInputs } {
  const placed: PlacedPart[] = [{ id: 'uno', type: 'arduino-uno-r3', x: 0, y: 0 }, ...parts.map(([id, type]) => ({ id, type, x: 0, y: 0 }))];
  const wires: Wire[] = links.map(([a, ap, b, bp]) => ({ from: { part: a, pin: ap }, to: { part: b, pin: bp }, color: 'red' }));
  const c: Circuit = withUsb({ parts: placed, wires });
  const bus = new SimBus(c, 'uno');
  const inputs = new MemoryInputs();
  bus.inputs = inputs;
  return { bus, inputs };
}

const power = (id: string, vcc = 'VCC', gnd = 'GND'): Link[] => [
  [id, vcc, 'uno', '5V'],
  [id, gnd, 'uno', 'GND-1'],
];

describe('modul LDR', () => {
  test('AO turun saat terang, DO LOW saat melewati ambang', () => {
    const { bus, inputs } = uno([['ldr', 'ldr-module']], [...power('ldr'), ['ldr', 'AO', 'uno', 'A0'], ['ldr', 'DO', 'uno', 'D7']]);
    inputs.setValue('ldr', 0.2);
    expect(bus.volts('A0', 0)).toBeCloseTo(4, 5);
    expect(bus.read('D7', 0)).toBe(1);
    inputs.setValue('ldr', 0.9);
    expect(bus.volts('A0', 0)).toBeCloseTo(0.5, 5);
    expect(bus.read('D7', 0)).toBe(0);
  });

  test('tanpa catu, AO 0 V', () => {
    const { bus } = uno([['ldr', 'ldr-module']], [['ldr', 'AO', 'uno', 'A0']]);
    expect(bus.volts('A0', 0)).toBe(0);
  });
});

describe('sensor PIR', () => {
  test('OUT HIGH saat ada gerakan dan bertahan 3 detik', () => {
    const { bus, inputs } = uno([['pir', 'pir']], [...power('pir'), ['pir', 'OUT', 'uno', 'D2']]);
    expect(bus.read('D2', 0)).toBe(0);
    inputs.setPressed('pir', true);
    expect(bus.read('D2', 1000)).toBe(1);
    inputs.setPressed('pir', false);
    expect(bus.read('D2', 1000 + PIR_HOLD_US - 10)).toBe(1);
    expect(bus.read('D2', 1000 + PIR_HOLD_US + 10)).toBe(0);
    expect(bus.models.nextTransition(2000)).toBe(1000 + PIR_HOLD_US);
  });
});

describe('DHT22', () => {
  test('bingkai 40 bit memuat kelembapan, suhu, dan checksum', () => {
    const bits = dhtFrame(27.5, 65.2);
    const bytes = Array.from({ length: 5 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
    expect((bytes[0] << 8) | bytes[1]).toBe(652);
    expect((bytes[2] << 8) | bytes[3]).toBe(275);
    expect(bytes[4]).toBe((bytes[0] + bytes[1] + bytes[2] + bytes[3]) & 0xff);
  });

  test('suhu negatif memakai bit tanda', () => {
    const bits = dhtFrame(-10.1, 50);
    expect(bits[16]).toBe(1);
  });

  test('menjawab setelah board menarik DATA LOW ≥ 1 ms lalu melepasnya', () => {
    const { bus, inputs } = uno([['dht', 'dht22']], [...power('dht'), ['dht', 'DATA', 'uno', 'D4']]);
    inputs.setValue('dht', 30);
    inputs.setValue('dht.h', 60);
    expect(bus.read('D4', 0)).toBe(1); // pull-up modul
    bus.setMode('D4', 'output', 0);
    bus.write('D4', 0, 0);
    bus.setMode('D4', 'input', 1100);
    expect(bus.read('D4', 1100 + 40)).toBe(0); // respons LOW 80 µs
    expect(bus.read('D4', 1100 + 150)).toBe(1); // respons HIGH 80 µs
    // Baca semua bit dari lebar pulsa HIGH.
    const bits: number[] = [];
    let t = 1100 + 30 + 160;
    for (let i = 0; i < 40; i++) {
      t += 50;
      let w = 0;
      while (bus.read('D4', t + w) === 1) w += 2;
      bits.push(w > 40 ? 1 : 0);
      t += w;
    }
    expect(bits).toEqual(dhtFrame(30, 60));
  });

  test('tidak menjawab bila dibaca lagi kurang dari 2 detik', () => {
    const { bus } = uno([['dht', 'dht22']], [...power('dht'), ['dht', 'DATA', 'uno', 'D4']]);
    bus.setMode('D4', 'output', 0);
    bus.write('D4', 0, 0);
    bus.setMode('D4', 'input', 1100);
    const again = DHT_MIN_INTERVAL_US / 2;
    bus.setMode('D4', 'output', again);
    bus.write('D4', 0, again);
    bus.setMode('D4', 'input', again + 1100);
    expect(bus.read('D4', again + 1100 + 40)).toBe(1);
  });

  test('pembacaan tingkat tinggi butuh sensor bertenaga di pin itu', () => {
    const { bus, inputs } = uno([['dht', 'dht22']], [...power('dht'), ['dht', 'DATA', 'uno', 'D4']]);
    inputs.setValue('dht', 31.26);
    expect(bus.models.devices.readDht('D4', 0)).toEqual({ tempC: 31.3, humidity: 70 });
    expect(bus.models.devices.readDht('D5', 0)).toBeUndefined();
  });
});

describe('LCD I2C', () => {
  /** Kirim satu byte dalam dua nibble seperti LiquidCrystal_I2C. */
  function send(bus: SimBus, byte: number, rs: boolean) {
    const d = bus.models.devices;
    for (const nib of [byte & 0xf0, (byte << 4) & 0xf0]) {
      const v = nib | 0x08 | (rs ? 1 : 0);
      d.i2cWrite(v | 0x04);
      d.i2cWrite(v);
    }
  }
  function init(bus: SimBus) {
    const d = bus.models.devices;
    for (const nib of [0x30, 0x30, 0x30, 0x20]) {
      d.i2cWrite(nib | 0x08 | 0x04);
      d.i2cWrite(nib | 0x08);
    }
    send(bus, 0x28, false);
    send(bus, 0x0c, false);
    send(bus, 0x01, false);
  }

  test('menampilkan teks dan berpindah baris lewat setCursor', () => {
    const { bus } = uno([['lcd', 'lcd-i2c']], [...power('lcd'), ['lcd', 'SDA', 'uno', 'A4'], ['lcd', 'SCL', 'uno', 'A5']]);
    expect(bus.models.devices.i2cConnect(LCD_ADDR, 'A4', 'A5', 0)).toBe(true);
    init(bus);
    for (const ch of 'Halo') send(bus, ch.charCodeAt(0), true);
    send(bus, 0x80 | 0x40, false);
    for (const ch of '23.5') send(bus, ch.charCodeAt(0), true);
    const st = bus.models.partStates(0).lcd;
    expect(st.line0).toBe('Halo            ');
    expect(st.line1).toBe('23.5            ');
    expect(st.backlight).toBe(true);
    expect(st.displayOn).toBe(true);
  });

  test('pin SDA/SCL di dekat AREF sama dengan A4/A5', () => {
    const { bus } = uno([['lcd', 'lcd-i2c']], [...power('lcd'), ['lcd', 'SDA', 'uno', 'SDA'], ['lcd', 'SCL', 'uno', 'SCL']]);
    expect(bus.models.devices.i2cConnect(LCD_ADDR, 'A4', 'A5', 0)).toBe(true);
  });

  test('alamat salah, kabel tertukar, atau tanpa catu: tidak ada ACK', () => {
    const ok = uno([['lcd', 'lcd-i2c']], [...power('lcd'), ['lcd', 'SDA', 'uno', 'A4'], ['lcd', 'SCL', 'uno', 'A5']]);
    expect(ok.bus.models.devices.i2cConnect(0x3f, 'A4', 'A5', 0)).toBe(false);
    const swapped = uno([['lcd', 'lcd-i2c']], [...power('lcd'), ['lcd', 'SDA', 'uno', 'A5'], ['lcd', 'SCL', 'uno', 'A4']]);
    expect(swapped.bus.models.devices.i2cConnect(LCD_ADDR, 'A4', 'A5', 0)).toBe(false);
    const dark = uno([['lcd', 'lcd-i2c']], [['lcd', 'SDA', 'uno', 'A4'], ['lcd', 'SCL', 'uno', 'A5']]);
    expect(dark.bus.models.devices.i2cConnect(LCD_ADDR, 'A4', 'A5', 0)).toBe(false);
  });
});

describe('keypad 4×4', () => {
  test('tombol 5 menyambungkan baris 2 ke kolom 2', () => {
    const { bus, inputs } = uno([['kp', 'keypad-4x4']], [['kp', 'R2', 'uno', 'D8'], ['kp', 'C2', 'uno', 'D4']]);
    bus.setMode('D4', 'pullup', 0);
    bus.setMode('D8', 'output', 0);
    bus.write('D8', 0, 0);
    expect(bus.read('D4', 0)).toBe(1);
    inputs.setValue('kp', 5);
    inputs.setPressed('kp', true);
    expect(bus.read('D4', 0)).toBe(0);
    expect(bus.models.partStates(0).kp.key).toBe('5');
    inputs.setValue('kp', 6);
    expect(bus.read('D4', 0)).toBe(1);
  });
});

describe('joystick', () => {
  test('VRx/VRy mengikuti posisi, SW tersambung ke GND saat ditekan', () => {
    const { bus, inputs } = uno([['joy', 'joystick']], [...power('joy', '5V'), ['joy', 'VRx', 'uno', 'A0'], ['joy', 'VRy', 'uno', 'A1'], ['joy', 'SW', 'uno', 'D2']]);
    expect(bus.volts('A0', 0)).toBeCloseTo(2.5, 5);
    inputs.setValue('joy.x', 1);
    inputs.setValue('joy.y', 0);
    expect(bus.volts('A0', 0)).toBeCloseTo(5, 5);
    expect(bus.volts('A1', 0)).toBeCloseTo(0, 5);
    bus.setMode('D2', 'pullup', 0);
    expect(bus.read('D2', 0)).toBe(1);
    inputs.setPressed('joy', true);
    expect(bus.read('D2', 0)).toBe(0);
  });
});

describe('LED RGB, seven segment, relay', () => {
  test('LED RGB mencampur warna dari PWM tiap kaki', () => {
    const { bus } = uno(
      [['rgb', 'rgb-led'], ['r1', 'resistor'], ['r2', 'resistor']],
      [['uno', 'D9', 'r1', '1'], ['r1', '2', 'rgb', 'R'], ['uno', 'D10', 'r2', '1'], ['r2', '2', 'rgb', 'B'], ['rgb', 'K', 'uno', 'GND-1']],
    );
    bus.setPwm('D9', 490, 0.5, 0);
    bus.setMode('D10', 'output', 0);
    bus.write('D10', 1, 0);
    expect(bus.models.partStates(0).rgb).toEqual({ r: 0.5, g: 0, b: 1 });
  });

  test('seven segment menyalakan ruas yang HIGH bila COM ke GND', () => {
    const { bus } = uno([['seg', 'seven-seg']], [['uno', 'D2', 'seg', 'a'], ['uno', 'D3', 'seg', 'b'], ['seg', 'COM2', 'uno', 'GND-1']]);
    bus.setMode('D2', 'output', 0);
    bus.write('D2', 1, 0);
    expect(bus.models.partStates(0).seg.segments).toBe('a');
  });

  test('relay aktif HIGH dan butuh catu', () => {
    const { bus } = uno([['rl', 'relay']], [...power('rl'), ['rl', 'IN', 'uno', 'D7']]);
    bus.setMode('D7', 'output', 0);
    expect(bus.models.partStates(0).rl.on).toBe(false);
    bus.write('D7', 1, 0);
    expect(bus.models.partStates(0).rl.on).toBe(true);
  });
});

describe('stepper 28BYJ-48', () => {
  const SEQ = ['1000', '1100', '0100', '0110', '0010', '0011', '0001', '1001'];
  const pins = ['D8', 'D9', 'D10', 'D11'];
  function setup() {
    const { bus } = uno([['st', 'stepper']], [...power('st'), ...pins.map((p, i): Link => ['uno', p, 'st', `IN${i + 1}`])]);
    for (const p of pins) bus.setMode(p, 'output', 0);
    return bus;
  }
  function apply(bus: SimBus, pattern: string, t: number) {
    pins.forEach((p, i) => bus.write(p, pattern[i] === '1' ? 1 : 0, t));
  }

  test('512 setengah langkah maju = 45°', () => {
    const bus = setup();
    for (let i = 0; i <= 512; i++) apply(bus, SEQ[i % 8], i * 1000);
    expect(bus.models.partStates(0).st.angle).toBeCloseTo((512 * 360) / STEPPER_HALF_STEPS, 5);
  });

  test('urutan terbalik memutar mundur', () => {
    const bus = setup();
    for (let i = 0; i <= 8; i++) apply(bus, SEQ[(80 - i) % 8], i * 1000);
    expect(bus.models.partStates(0).st.halfSteps).toBe(-8);
  });

  test('langkah terlalu cepat membuat motor tertahan', () => {
    const bus = setup();
    for (let i = 0; i <= 8; i++) apply(bus, SEQ[i % 8], i * 100);
    const st = bus.models.partStates(0).st;
    expect(st.halfSteps).toBe(0);
    expect(st.stalled).toBe(true);
  });
});
