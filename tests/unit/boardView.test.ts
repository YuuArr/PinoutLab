import { describe, expect, test } from 'vitest';
import { FIT, MAX_ZOOM, MIN_ZOOM, panBy, viewBoxOf, zoomAt } from '../../src/simulator/view';

const BASE = '0 0 400 200';

describe('tampilan papan kerja', () => {
  test('tampilan pas memakai viewBox dasar apa adanya', () => {
    expect(viewBoxOf(BASE, FIT)).toBe('0 0 400 200');
  });

  test('perbesar 2× di tengah membuat viewBox setengah lebar, tetap berpusat', () => {
    expect(viewBoxOf(BASE, zoomAt(FIT, BASE, 2))).toBe('100 50 200 100');
  });

  test('perbesar di sebuah titik menjaga titik itu tetap di tempat', () => {
    const v = zoomAt(FIT, BASE, 2, { x: 0, y: 0 });
    expect(viewBoxOf(BASE, v)).toBe('0 0 200 100');
  });

  test('zoom dibatasi', () => {
    expect(zoomAt(FIT, BASE, 100).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(FIT, BASE, 0.001).zoom).toBe(MIN_ZOOM);
  });

  test('geser memindahkan pusat tampilan', () => {
    expect(viewBoxOf(BASE, panBy(FIT, -50, 20))).toBe('-50 20 400 200');
  });
});
