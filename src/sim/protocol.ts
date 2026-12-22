import type { PartState } from '../art/types';

/** Kejadian dari mesin simulasi ke UI. */
export type SimEvent =
  | { t: 'state'; ms: number; parts: Record<string, PartState> }
  | { t: 'serial'; text: string }
  | { t: 'bt'; text: string }
  | { t: 'bt-begin'; name: string }
  | { t: 'wifi'; ssid: string; connected: boolean }
  | { t: 'telegram'; chat: string; text: string }
  | { t: 'warn'; message: string }
  | { t: 'error'; message: string }
  | { t: 'stopped'; reason: string };
