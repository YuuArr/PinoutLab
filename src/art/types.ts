import type { ReactNode } from 'react';
import type { PinDef } from '../geometry/types';

export interface PartState {
  [key: string]: string | number | boolean;
}

export interface LabelPos {
  x: number;
  y: number;
  anchor: 'start' | 'middle' | 'end';
  rotate?: number;
}

/** Gambar satu part dalam satuan px lokal (10 px/mm, origin pojok kiri atas). Pin digambar oleh PartView. */
export interface PartArt {
  draw: (state: PartState) => ReactNode;
  /** Bentuk kaki/lubang pin di titik (x, y) px. */
  pad: (pin: PinDef, x: number, y: number) => ReactNode;
  /** Posisi label silkscreen; null = tanpa label. */
  label: (pin: PinDef, x: number, y: number) => LabelPos | null;
  labelColor?: string;
}

export const MONO = "'IBM Plex Mono', ui-monospace, monospace";
