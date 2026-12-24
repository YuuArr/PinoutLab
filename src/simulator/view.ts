import type { Point } from '../geometry/types';

/** Zoom dan pergeseran papan kerja, relatif terhadap viewBox dasar (tampilan pas). */
export interface BoardView {
  zoom: number;
  /** Pergeseran pusat tampilan dari pusat viewBox dasar, dalam satuan SVG. */
  dx: number;
  dy: number;
}

export const FIT: BoardView = { zoom: 1, dx: 0, dy: 0 };
export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 4;

const parse = (viewBox: string) => viewBox.split(' ').map(Number) as [number, number, number, number];
const round = (n: number) => Math.round(n * 10) / 10;

export function viewBoxOf(base: string, v: BoardView): string {
  const [x, y, w, h] = parse(base);
  const vw = w / v.zoom;
  const vh = h / v.zoom;
  const cx = x + w / 2 + v.dx;
  const cy = y + h / 2 + v.dy;
  return [cx - vw / 2, cy - vh / 2, vw, vh].map(round).join(' ');
}

/** Ubah zoom dengan faktor tertentu; bila `at` diberikan, titik itu tetap di posisi layarnya. */
export function zoomAt(v: BoardView, base: string, factor: number, at?: Point): BoardView {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor));
  if (!at) return { ...v, zoom };
  const [x, y, w, h] = parse(base);
  const cx = x + w / 2 + v.dx;
  const cy = y + h / 2 + v.dy;
  const k = v.zoom / zoom;
  const ncx = at.x - (at.x - cx) * k;
  const ncy = at.y - (at.y - cy) * k;
  return { zoom, dx: ncx - (x + w / 2), dy: ncy - (y + h / 2) };
}

export function panBy(v: BoardView, dx: number, dy: number): BoardView {
  return { ...v, dx: v.dx + dx, dy: v.dy + dy };
}
