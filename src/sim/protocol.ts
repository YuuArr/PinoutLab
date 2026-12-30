import type { PrefData } from './prefs';
import type { PartState } from '../art/types';
import type { Circuit } from '../circuit/types';

/** Kejadian dari mesin simulasi ke UI. */
export type SimEvent =
  | { t: 'state'; ms: number; parts: Record<string, PartState> }
  | { t: 'serial'; text: string }
  /** Log aktivitas pin board (mode, level, PWM, nada) untuk Serial Monitor. */
  | { t: 'trace'; lines: string[] }
  /** Keluaran UART kedua (Serial2 ESP32 di TX2). */
  | { t: 'uart2'; text: string }
  | { t: 'bt'; text: string }
  | { t: 'bt-begin'; name: string }
  | { t: 'wifi'; ssid: string; connected: boolean }
  | { t: 'telegram'; chat: string; text: string }
  /** server.begin(): web server siap di alamat ini. */
  | { t: 'web'; ip: string }
  /** Isi Preferences (memori tetap ESP32) setelah berubah. */
  | { t: 'prefs'; data: PrefData }
  /** Jawaban web server untuk permintaan browser HP bernomor id. */
  | { t: 'http'; id: number; status: number; type: string; body: string; location?: string }
  | { t: 'warn'; message: string }
  | { t: 'error'; message: string }
  | { t: 'status'; text: string }
  | { t: 'stopped'; reason: string };

export type EngineBoard = 'esp32' | 'uno' | 'atmega328p' | 'pi';

/** Pesan UI → worker untuk memulai simulasi. */
export interface StartMessage {
  t: 'start';
  board: EngineBoard;
  /** wasm/hex hasil kompilasi, atau kode Python untuk Raspberry Pi. */
  program: Uint8Array | string;
  /** true: program berisi kode sumber Arduino/C yang dijalankan penerjemah di browser. */
  interpret?: boolean;
  circuit: Circuit;
  boardId: string;
  inputs: SharedArrayBuffer;
  partIds: string[];
  /** Isi Preferences dari run sebelumnya (memori tetap ESP32). */
  prefs?: PrefData;
}
