import { describe, expect, test } from 'vitest';
import { render } from '@testing-library/react';
import { findPin, getPart } from '../../src/parts/registry';
import { PartView } from '../../src/render/PartView';
import type { PartId } from '../../src/geometry/types';

const NEW: PartId[] = ['led-5mm', 'resistor', 'button-6mm', 'buzzer', 'potentiometer', 'l298n', 'tt-motor', 'battery-2x18650', 'power-5v'];

describe('part tahap 1', () => {
  test('setiap part baru terdaftar, punya pin, dan mencatat sumber data', () => {
    for (const id of NEW) {
      const p = getPart(id);
      expect(p.pins.length, id).toBeGreaterThan(0);
      expect(p.source.length, id).toBeGreaterThan(10);
      for (const pin of p.pins) {
        expect(pin.at.x, `${id}.${pin.id}`).toBeGreaterThanOrEqual(0);
        expect(pin.at.x, `${id}.${pin.id}`).toBeLessThanOrEqual(p.size.w);
        expect(pin.at.y, `${id}.${pin.id}`).toBeLessThanOrEqual(p.size.h);
      }
    }
  });

  test('LED: kaki anoda A dan katoda K berjarak 2.54 mm', () => {
    const led = getPart('led-5mm');
    expect(led.pins.map((p) => p.id)).toEqual(['A', 'K']);
    expect(findPin(led, 'K').at.x - findPin(led, 'A').at.x).toBeCloseTo(2.54, 9);
    expect(findPin(led, 'A').func).toMatch(/anoda/i);
  });

  test('resistor: kaki berjarak 10.16 mm (4 pitch)', () => {
    const r = getPart('resistor');
    expect(findPin(r, '2').at.x - findPin(r, '1').at.x).toBeCloseTo(10.16, 9);
  });

  test('tombol 6 mm: 1a-1b dan 2a-2b berjarak 6.5 mm, baris berjarak 4.5 mm', () => {
    const b = getPart('button-6mm');
    expect(findPin(b, '1b').at.x - findPin(b, '1a').at.x).toBeCloseTo(6.5, 9);
    expect(findPin(b, '2a').at.y - findPin(b, '1a').at.y).toBeCloseTo(4.5, 9);
  });

  test('L298N: header kontrol berurutan ENA IN1 IN2 IN3 IN4 ENB dengan pitch 2.54', () => {
    const pins = getPart('l298n').pins;
    const ctl = ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].map((id) => pins.find((p) => p.id === id)!);
    for (let i = 1; i < ctl.length; i++) expect(ctl[i].at.x - ctl[i - 1].at.x).toBeCloseTo(2.54, 9);
    for (const id of ['12V', 'GND', '5V', 'OUT1', 'OUT2', 'OUT3', 'OUT4']) expect(pins.some((p) => p.id === id), id).toBe(true);
    expect(findPin(getPart('l298n'), '12V').warn).toMatch(/12/);
  });

  test('baterai 2×18650 bertegangan 7.4V', () => {
    expect(getPart('battery-2x18650').name).toMatch(/7\.4 ?V/);
    expect(findPin(getPart('battery-2x18650'), 'P').kind).toBe('power');
    expect(findPin(getPart('battery-2x18650'), 'N').kind).toBe('ground');
  });

  test('PartView menggambar semua part baru', () => {
    for (const id of NEW) {
      const { container } = render(<svg><PartView partId={id} x={0} y={0} /></svg>);
      expect(container.querySelectorAll('[data-pin]').length, id).toBe(getPart(id).pins.length);
    }
  });

  test('LED menyala menurut state.on, motor berputar menurut state.speed', () => {
    const off = render(<svg><PartView partId="led-5mm" x={0} y={0} state={{ on: false }} /></svg>);
    expect(off.container.querySelector('[data-led-glow]')).toBeNull();
    const on = render(<svg><PartView partId="led-5mm" x={0} y={0} state={{ on: true, brightness: 1 }} /></svg>);
    expect(on.container.querySelector('[data-led-glow]')).not.toBeNull();
    const m = render(<svg><PartView partId="tt-motor" x={0} y={0} state={{ speed: -1 }} /></svg>);
    expect(m.container.querySelector('[data-motor]')?.getAttribute('data-motor')).toBe('mundur');
  });

  test('resistor menampilkan nilainya', () => {
    const { container } = render(<svg><PartView partId="resistor" x={0} y={0} state={{ value: '220 Ω' }} /></svg>);
    expect(container.textContent).toContain('220 Ω');
  });
});
