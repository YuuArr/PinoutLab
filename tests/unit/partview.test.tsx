import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { PartView } from '../../src/render/PartView';
import type { PartId } from '../../src/geometry/types';

function draw(partId: PartId, extra: Partial<Parameters<typeof PartView>[0]> = {}) {
  return render(
    <svg>
      <PartView partId={partId} x={0} y={0} {...extra} />
    </svg>,
  ).container;
}

describe('PartView', () => {
  test('menggambar satu elemen per pin dari data (header + soket USB)', () => {
    expect(draw('arduino-uno-r3').querySelectorAll('[data-pin]')).toHaveLength(33);
    expect(draw('esp32-devkit-v1').querySelectorAll('[data-pin]')).toHaveLength(31);
    expect(draw('esp32-devkit-v1').querySelectorAll('[data-usb]')).toHaveLength(1);
  });

  test('label pin tampil persis seperti silkscreen, tanpa escape', () => {
    const pin = draw('arduino-uno-r3').querySelector('[data-pin="D1"]');
    expect(pin?.textContent).toContain('TX→1');
    expect(pin?.innerHTML).not.toContain('&amp;');
  });

  test('tooltip pin memuat fungsinya', () => {
    const title = draw('esp32-devkit-v1').querySelector('[data-pin="R-D2"] title');
    expect(title?.textContent).toContain('LED biru onboard');
  });

  test('pin dengan peringatan menampilkan peringatan di tooltip', () => {
    const title = draw('hc-sr04').querySelector('[data-pin="ECHO"] title');
    expect(title?.textContent).toMatch(/5V/);
  });

  test('posisi pin = posisi data × 10 px/mm', () => {
    const pin = draw('hc-sr04').querySelector('[data-pin="TRIG"]');
    expect(pin?.getAttribute('data-x')).toBe('212.3');
  });

  test('rotasi dan skala diterapkan sebagai transform', () => {
    const g = draw('esp32-devkit-v1', { x: 50, y: 60, rotation: 90, scale: 0.5 }).querySelector('[data-part="esp32-devkit-v1"]');
    expect(g?.getAttribute('transform')).toBe('translate(50 60) rotate(90) scale(0.5)');
  });

  test('state diteruskan ke gambar part (LED D2 menyala)', () => {
    const lit = draw('esp32-devkit-v1', { state: { led: true } }).querySelector('[data-led="D2"]');
    const off = draw('esp32-devkit-v1').querySelector('[data-led="D2"]');
    expect(lit?.getAttribute('fill')).not.toBe(off?.getAttribute('fill'));
  });
});
