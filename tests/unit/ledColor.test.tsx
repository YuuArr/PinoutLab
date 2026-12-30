import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { CircuitView } from '../../src/render/CircuitView';
import { LED_COLORS } from '../../src/art/BasicArt';
import type { Circuit } from '../../src/circuit/types';

const circuit: Circuit = {
  parts: [
    { id: 'merah', type: 'led-5mm', x: 0, y: 0 },
    { id: 'hijau', type: 'led-5mm', x: 100, y: 0, props: { value: 'hijau' } },
    { id: 'green', type: 'led-5mm', x: 300, y: 0, props: { value: 'green' } },
    { id: 'r', type: 'resistor', x: 200, y: 0, props: { value: '220 Ω' } },
  ],
  wires: [],
};

describe('warna LED dan nilai resistor di gambar rangkaian', () => {
  test('LED memakai warna dari props.value, bawaannya merah', () => {
    const svg = render(<CircuitView circuit={circuit} label="uji" />).container;
    const leds = svg.querySelectorAll('[data-part="led-5mm"]');
    const fills = (i: number) => [...leds[i].querySelectorAll('path')].map((p) => p.getAttribute('fill'));
    expect(fills(0)).toContain(LED_COLORS.merah.body);
    expect(fills(1)).toContain(LED_COLORS.hijau.body);
  });

  test('nama warna bahasa Inggris juga dikenali', () => {
    const svg = render(<CircuitView circuit={circuit} label="uji" />).container;
    const led = svg.querySelectorAll('[data-part="led-5mm"]')[2];
    expect([...led.querySelectorAll('path')].map((p) => p.getAttribute('fill'))).toContain(LED_COLORS.hijau.body);
  });

  test('nilai resistor tertulis di halaman proyek', () => {
    const svg = render(<CircuitView circuit={circuit} label="uji" />).container;
    expect(svg.textContent).toContain('220 Ω');
  });
});
