import { PX_PER_MM, type PartId, type PinDef, type Point } from '../geometry/types';
import { findPin, getPart, UnknownPinError } from '../parts/registry';
import type { Circuit, CircuitIssue, ConnectionRow, PinRef, PlacedPart } from './types';
import { WIRE_NAME_ID } from './types';

const SHORT_NAME: Record<PartId, string> = {
  'esp32-devkit-v1': 'ESP32',
  'arduino-uno-r3': 'Arduino',
  'atmega328p-dip28': 'ATmega328P',
  'rpi4-b': 'Raspberry Pi',
  'hc-sr04': 'HC-SR04',
  sg90: 'Servo',
  'power-rail': 'Breadboard',
  'led-5mm': 'LED',
  resistor: 'Resistor',
  'button-6mm': 'Tombol',
  buzzer: 'Buzzer',
  potentiometer: 'Potensiometer',
  l298n: 'L298N',
  'tt-motor': 'Motor',
  'battery-2x18650': 'Baterai',
  'power-5v': 'Catu 5V',
  'usb-power': 'Adaptor USB',
  dht22: 'DHT22',
  'ldr-module': 'Modul LDR',
  pir: 'PIR',
  'lcd-i2c': 'LCD',
  'rgb-led': 'LED RGB',
  'seven-seg': '7-segmen',
  'keypad-4x4': 'Keypad',
  joystick: 'Joystick',
  relay: 'Relay',
  stepper: 'Stepper',
  'soil-moisture': 'Sensor tanah',
  mq2: 'MQ-2',
  flame: 'Sensor api',
  rain: 'Sensor hujan',
  'water-level': 'Sensor air',
  ds18b20: 'DS18B20',
  oled: 'OLED',
  rtc: 'RTC',
  tm1637: 'TM1637',
  'line-sensor-5': 'Sensor garis',
  rc522: 'RFID RC522',
};

function placed(c: Circuit, id: string): PlacedPart {
  const part = c.parts.find((p) => p.id === id);
  if (!part) throw new Error(`Part "${id}" tidak ada di rangkaian.`);
  return part;
}

function resolvePin(c: Circuit, ref: PinRef): { part: PlacedPart; pin: PinDef } {
  const part = placed(c, ref.part);
  return { part, pin: findPin(getPart(part.type), ref.pin) };
}

/** Posisi pin dalam px gambar, sama dengan transform translate→rotate→scale pada PartView. */
export function pinPosition(c: Circuit, ref: PinRef): Point {
  const { part, pin } = resolvePin(c, ref);
  const s = part.scale ?? 1;
  const rad = ((part.rotation ?? 0) * Math.PI) / 180;
  const lx = pin.at.x * PX_PER_MM * s;
  const ly = pin.at.y * PX_PER_MM * s;
  return {
    x: part.x + lx * Math.cos(rad) - ly * Math.sin(rad),
    y: part.y + lx * Math.sin(rad) + ly * Math.cos(rad),
  };
}

export function validateCircuit(c: Circuit): CircuitIssue[] {
  const issues: CircuitIssue[] = [];
  c.wires.forEach((wire, wireIndex) => {
    for (const ref of [wire.from, wire.to]) {
      const part = c.parts.find((p) => p.id === ref.part);
      if (!part) {
        issues.push({ wireIndex, ref, message: `Kabel #${wireIndex + 1}: part "${ref.part}" tidak ada di rangkaian.` });
        continue;
      }
      try {
        findPin(getPart(part.type), ref.pin);
      } catch (err) {
        if (!(err instanceof UnknownPinError)) throw err;
        issues.push({ wireIndex, ref, message: `Kabel #${wireIndex + 1}: ${err.message}` });
      }
    }
  });
  return issues;
}

/** Nama sambungan yang dibaca pemula: "<nama pendek part> <label silkscreen>". */
export function describePin(c: Circuit, ref: PinRef): string {
  const { part, pin } = resolvePin(c, ref);
  const name = SHORT_NAME[part.type];
  if (part.type === 'power-rail') return `${name} jalur ${pin.label}`;
  if (part.type === 'usb-power') return `${name} 5V (kabel USB)`;
  if (pin.kind === 'usb') return `${name} soket ${pin.label}`;
  if (part.type === 'sg90') return `${name} kabel ${pin.label.toLowerCase()}`;
  return `${name} ${pin.label || pin.id}`;
}

export function connectionRows(c: Circuit): ConnectionRow[] {
  return c.wires.map((w, i) => ({
    n: i + 1,
    from: describePin(c, w.from),
    to: describePin(c, w.to),
    color: w.color,
    colorName: WIRE_NAME_ID[w.color],
  }));
}
