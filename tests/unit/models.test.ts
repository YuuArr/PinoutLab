import { describe, expect, test } from 'vitest';
import { SimBus } from '../../src/sim/bus';
import { MemoryInputs } from '../../src/sim/inputs';
import type { Circuit, PinRef, PlacedPart } from '../../src/circuit/types';
import { withUsb } from './power';

const r = (part: string, pin: string): PinRef => ({ part, pin });
const w = (a: PinRef, b: PinRef) => ({ from: a, to: b, color: 'red' as const });
const P = (id: string, type: PlacedPart['type'], value?: string): PlacedPart => ({ id, type, x: 0, y: 0, ...(value ? { props: { value } } : {}) });

const ledCircuit: Circuit = {
  parts: [P('esp', 'esp32-devkit-v1'), P('r', 'resistor', '220 Ω'), P('led', 'led-5mm')],
  wires: [w(r('esp', 'R-D4'), r('r', '1')), w(r('r', '2'), r('led', 'A')), w(r('led', 'K'), r('esp', 'R-GND'))],
};

describe('model komponen', () => {
  test('LED menyala saat GPIO HIGH lewat resistor, padam saat LOW', () => {
    const bus = new SimBus(ledCircuit, 'esp');
    bus.setMode('R-D4', 'output', 0);
    bus.write('R-D4', 1, 10);
    expect(bus.models.partStates(10).led).toMatchObject({ on: true, brightness: 1 });
    bus.write('R-D4', 0, 20);
    expect(bus.models.partStates(20).led).toMatchObject({ on: false });
  });

  test('pin di kode berbeda dengan pin rangkaian: LED tetap padam, seperti alat asli', () => {
    const bus = new SimBus(ledCircuit, 'esp');
    bus.setMode('R-D5', 'output', 0);
    bus.write('R-D5', 1, 10);
    expect(bus.models.partStates(10).led.on).toBe(false);
  });

  test('kecerahan LED mengikuti duty PWM', () => {
    const bus = new SimBus(ledCircuit, 'esp');
    bus.setPwm('R-D4', 5000, 0.25, 0);
    expect(bus.models.partStates(0).led).toMatchObject({ on: true, brightness: 0.25 });
  });

  test('LED onboard D2 ESP32 dan nilai resistor ikut dalam state', () => {
    const bus = new SimBus(ledCircuit, 'esp');
    bus.setMode('R-D2', 'output', 0);
    bus.write('R-D2', 1, 1);
    const s = bus.models.partStates(1);
    expect(s.esp.led).toBe(true);
    expect(s.r.value).toBe('220 Ω');
  });

  const servoCircuit: Circuit = {
    parts: [P('uno', 'arduino-uno-r3'), P('s', 'sg90')],
    wires: [w(r('uno', '5V'), r('s', '5V')), w(r('uno', 'GND-1'), r('s', 'GND')), w(r('uno', 'D6'), r('s', 'SIG'))],
  };

  test('servo: sudut dari PWM 50 Hz (1500 µs → ± 90°)', () => {
    const bus = new SimBus(withUsb(servoCircuit), 'uno');
    bus.setPwm('D6', 50, 1950 / 20000, 0);
    expect(bus.models.partStates(0).s.servoAngle).toBeCloseTo(137, 0);
  });

  test('servo: sudut dari lebar pulsa yang diukur (500 µs → 0°, 2400 µs → 180°)', () => {
    const bus = new SimBus(withUsb(servoCircuit), 'uno');
    bus.setMode('D6', 'output', 0);
    bus.write('D6', 1, 1000);
    bus.write('D6', 0, 3400);
    expect(bus.models.partStates(3400).s.servoAngle).toBeCloseTo(180, 0);
    bus.write('D6', 1, 21000);
    bus.write('D6', 0, 21500);
    expect(bus.models.partStates(21500).s.servoAngle).toBeCloseTo(0, 0);
  });

  test('servo tanpa catu daya tidak bergerak', () => {
    const c: Circuit = { ...servoCircuit, wires: servoCircuit.wires.slice(1) };
    const bus = new SimBus(c, 'uno');
    bus.setPwm('D6', 50, 2400 / 20000, 0);
    expect(bus.models.partStates(0).s).toMatchObject({ servoAngle: 90, powered: false });
  });

  const car = (opts: { ground?: boolean; battery?: boolean } = {}): Circuit => ({
    parts: [P('esp', 'esp32-devkit-v1'), P('drv', 'l298n'), P('bat', 'battery-2x18650'), P('m', 'tt-motor')],
    wires: [
      w(r('esp', 'L-D25'), r('drv', 'IN1')),
      w(r('esp', 'L-D26'), r('drv', 'IN2')),
      ...(opts.battery === false ? [] : [w(r('bat', 'P'), r('drv', '12V'))]),
      w(r('bat', 'N'), r('drv', 'GND')),
      ...(opts.ground === false ? [] : [w(r('drv', 'GND'), r('esp', 'L-GND'))]),
      w(r('drv', 'OUT1'), r('m', 'M1')),
      w(r('drv', 'OUT2'), r('m', 'M2')),
    ],
  });
  const drive = (c: Circuit, in1: 0 | 1, in2: 0 | 1) => {
    const bus = new SimBus(c, 'esp');
    bus.setMode('L-D25', 'output', 0);
    bus.setMode('L-D26', 'output', 0);
    bus.write('L-D25', in1, 1);
    bus.write('L-D26', in2, 2);
    return bus.models.partStates(2);
  };

  test('L298N: IN1=1, IN2=0 → motor maju; dibalik → mundur; sama → berhenti', () => {
    expect(drive(car(), 1, 0).m.speed).toBe(1);
    expect(drive(car(), 0, 1).m.speed).toBe(-1);
    expect(drive(car(), 1, 1).m.speed).toBe(0);
    expect(drive(car(), 1, 0).drv.powered).toBe(true);
  });

  test('L298N: tanpa baterai atau tanpa ground bersama, motor diam', () => {
    expect(drive(car({ battery: false }), 1, 0).m.speed).toBe(0);
    expect(drive(car({ ground: false }), 1, 0).m.speed).toBe(0);
  });

  test('buzzer, tombol, HC-SR04 dan potensiometer', () => {
    const c: Circuit = {
      parts: [P('esp', 'esp32-devkit-v1'), P('bz', 'buzzer'), P('btn', 'button-6mm'), P('hc', 'hc-sr04'), P('pot', 'potentiometer')],
      wires: [w(r('esp', 'R-D19'), r('bz', 'P')), w(r('bz', 'N'), r('esp', 'R-GND'))],
    };
    const bus = new SimBus(c, 'esp');
    const inputs = new MemoryInputs();
    inputs.setPressed('btn', true);
    inputs.setValue('hc', 42);
    inputs.setValue('pot', 0.3);
    bus.inputs = inputs;
    bus.setMode('R-D19', 'output', 0);
    bus.write('R-D19', 1, 1);
    const s = bus.models.partStates(1);
    expect(s.bz.on).toBe(true);
    expect(s.btn.pressed).toBe(true);
    expect(s.hc.distanceCm).toBe(42);
    expect(s.pot.value).toBe(0.3);
  });
});
