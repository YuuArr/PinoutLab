import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import valid from '../fixtures/circuit-valid.json';
import type { Circuit } from '../../src/circuit/types';
import { CircuitView } from '../../src/render/CircuitView';

const circuit = valid as Circuit;

describe('CircuitView', () => {
  test('svg berlabel untuk pembaca layar', () => {
    const { getByRole } = render(<CircuitView circuit={circuit} label="Rangkaian uji" />);
    expect(getByRole('img', { name: 'Rangkaian uji' }).tagName.toLowerCase()).toBe('svg');
  });

  test('menggambar semua part dan satu kabel per sambungan', () => {
    const { container } = render(<CircuitView circuit={circuit} label="x" />);
    expect(container.querySelectorAll('[data-part]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-wire]')).toHaveLength(4);
  });

  test('kabel punya tooltip asal → tujuan dan melewati titik belok', () => {
    const { container } = render(<CircuitView circuit={circuit} label="x" />);
    const wire = container.querySelector('[data-wire="2"]');
    expect(wire?.querySelector('title')?.textContent).toBe('Arduino GND → HC-SR04 Gnd');
    expect(wire?.querySelector('path')?.getAttribute('d')).toContain('L700 300');
  });

  test('state diteruskan ke part berdasarkan id instance', () => {
    const { container } = render(<CircuitView circuit={circuit} label="x" state={{ hc: { distanceCm: 33 } }} />);
    expect(container.textContent).toContain('33 cm');
  });

  test('viewBox mencakup semua part', () => {
    const { container } = render(<CircuitView circuit={circuit} label="x" />);
    const [x, y, w, h] = container.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number);
    expect(x).toBeLessThan(0);
    expect(y).toBeLessThan(0);
    expect(x + w).toBeGreaterThan(685.8);
    expect(y + h).toBeGreaterThan(680);
  });
});
