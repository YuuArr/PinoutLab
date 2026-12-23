// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { compile } from '../../compiler/compile.mjs';
import { createAvr } from '../../src/sim/avr/runtime';
import { MemoryInputs } from '../../src/sim/inputs';
import { SimBus } from '../../src/sim/bus';
import type { SimEvent } from '../../src/sim/protocol';
import type { Circuit, PinRef, PlacedPart } from '../../src/circuit/types';
import rk012 from '../../src/content/projects/rk-012/circuit.json';
import { withUsb } from './power';

const r = (part: string, pin: string): PinRef => ({ part, pin });
const w = (a: PinRef, b: PinRef) => ({ from: a, to: b, color: 'red' as const });
const P = (id: string, type: PlacedPart['type']): PlacedPart => ({ id, type, x: 0, y: 0 });

async function boot(board: 'uno' | 'atmega328p', source: string, circuit: Circuit, boardId: string) {
  const res = await compile(board, source);
  if (!res.ok) throw new Error(JSON.stringify(res.errors));
  const inputs = new MemoryInputs();
  const bus = new SimBus(withUsb(circuit), boardId);
  const events: SimEvent[] = [];
  const engine = createAvr(new TextDecoder().decode(res.data), { inputs, bus, emit: (e) => events.push(e) }, board);
  return { engine, inputs, bus, events };
}

const serialText = (events: SimEvent[]) => events.flatMap((e) => (e.t === 'serial' ? [e.text] : [])).join('');

describe('mesin AVR (avr8js)', () => {
  test('Uno: blink D13 dengan delay 100 ms', async () => {
    const s = await boot('uno', 'void setup(){ pinMode(13, OUTPUT); }\nvoid loop(){ digitalWrite(13, HIGH); delay(100); digitalWrite(13, LOW); delay(100); }\n', { parts: [P('uno', 'arduino-uno-r3')], wires: [] }, 'uno');
    s.engine.run(350);
    expect(s.bus.levelAt('D13', 50_000)).toBe(1);
    expect(s.bus.levelAt('D13', 150_000)).toBe(0);
    expect(s.bus.levelAt('D13', 250_000)).toBe(1);
  }, 120_000);

  test('Uno: Serial.println dan Serial masukan', async () => {
    const s = await boot('uno', 'void setup(){ Serial.begin(9600); Serial.println("Halo"); }\nvoid loop(){ if (Serial.available()) { char c = Serial.read(); Serial.print(c); Serial.print(c); } }\n', { parts: [P('uno', 'arduino-uno-r3')], wires: [] }, 'uno');
    s.engine.run(30);
    s.inputs.push('serial', 'k');
    s.engine.run(30);
    expect(serialText(s.events)).toBe('Halo\r\nkk');
  }, 120_000);

  test('RK-012: palang tertutup saat jauh (100 cm), terbuka saat dekat (10 cm)', async () => {
    const src = readFileSync('src/content/projects/rk-012/palang_pintu.ino', 'utf8');
    const s = await boot('uno', src, rk012 as Circuit, 'uno');
    s.inputs.setValue('hc', 100);
    s.engine.run(300);
    expect(s.bus.models.partStates(s.engine.nowUs()).servo.servoAngle).toBeCloseTo(0, -1);
    s.inputs.setValue('hc', 10);
    s.engine.run(300);
    expect(s.bus.models.partStates(s.engine.nowUs()).servo.servoAngle).toBeCloseTo(90, -1);
  }, 180_000);

  test('Uno: pulseIn mengukur ECHO HC-SR04 dengan tepat sejak pengukuran pertama', async () => {
    const src = readFileSync('src/content/projects/rk-018/alarm_parkir.ino', 'utf8');
    const circuit = JSON.parse(readFileSync('src/content/projects/rk-018/circuit.json', 'utf8')) as Circuit;
    const s = await boot('uno', src, circuit, 'uno');
    s.inputs.setValue('hc', 30);
    s.engine.run(700);
    // Sebelumnya tepi naik ECHO baru terlihat di penyegaran masukan berikutnya (±0,5 ms terlambat → 20 cm).
    const cm = serialText(s.events).split('\r\n').slice(0, 2).map((l) => Number(l.match(/\d+/)?.[0]));
    for (const v of cm) expect(Math.abs(v - 30)).toBeLessThanOrEqual(1);
  }, 120_000);

  test('Uno: potensiometer 50% → analogWrite D9 duty ± 0.5', async () => {
    const c: Circuit = {
      parts: [P('uno', 'arduino-uno-r3'), P('pot', 'potentiometer')],
      wires: [w(r('pot', '1'), r('uno', 'GND-1')), w(r('pot', '3'), r('uno', '5V')), w(r('pot', 'W'), r('uno', 'A0'))],
    };
    const s = await boot('uno', 'void setup(){ pinMode(9, OUTPUT); }\nvoid loop(){ analogWrite(9, analogRead(A0) / 4); delay(10); }\n', c, 'uno');
    s.inputs.setValue('pot', 0.5);
    s.engine.run(50);
    expect(s.bus.pins.get('D9')?.pwm?.duty).toBeCloseTo(0.5, 1);
  }, 120_000);

  test('ATmega328P register: PB5 (pin 19) berkedip 500 ms bila diberi catu 5V', async () => {
    const c: Circuit = {
      parts: [P('mcu', 'atmega328p-dip28'), P('psu', 'power-5v')],
      wires: [w(r('psu', '5V'), r('mcu', 'P7')), w(r('psu', 'GND'), r('mcu', 'P8'))],
    };
    const src = '#include <avr/io.h>\n#include <util/delay.h>\nint main(void){ DDRB |= _BV(PB5); for(;;){ PORTB ^= _BV(PB5); _delay_ms(500);} }\n';
    const s = await boot('atmega328p', src, c, 'mcu');
    s.engine.run(1200);
    expect(s.bus.levelAt('P19', 100_000)).toBe(1);
    expect(s.bus.levelAt('P19', 700_000)).toBe(0);
    expect(s.bus.levelAt('P19', 1_100_000)).toBe(1);
  }, 120_000);

  test('ATmega328P tanpa catu daya tidak berjalan dan memberi tahu', async () => {
    const src = '#include <avr/io.h>\nint main(void){ DDRB |= _BV(PB5); PORTB |= _BV(PB5); for(;;){} }\n';
    const s = await boot('atmega328p', src, { parts: [P('mcu', 'atmega328p-dip28')], wires: [] }, 'mcu');
    s.engine.run(50);
    expect(s.bus.levelAt('P19', 40_000)).toBeUndefined();
    expect(s.events.some((e) => e.t === 'error' && /catu daya/.test(e.message))).toBe(true);
  }, 120_000);
});
