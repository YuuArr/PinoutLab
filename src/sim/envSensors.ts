/**
 * Sensor lingkungan murah berpembanding LM393 (tanah, gas, api, hujan) dan sensor level air.
 * Masukan slider 0..1 = kondisi fisik (kebasahan, kadar gas, kedekatan api, kedalaman air).
 */
export interface EnvSensor {
  /** Nilai slider bawaan. */
  initial: number;
  /** Tegangan AO/S sebagai pecahan catu, dari nilai slider. */
  ao: (x: number) => number;
  /** Pin keluaran analog. */
  aoPin: string;
  /** DO aktif LOW bila nilai slider ≥ ambang ini (posisi tengah potensiometer biru). */
  doThreshold?: number;
}

export const ENV_SENSORS: Record<string, EnvSensor> = {
  // Tanah kering ± 1023 di Uno, terendam air ± 300.
  'soil-moisture': { initial: 0.3, ao: (x) => 1 - 0.7 * x, aoPin: 'AO', doThreshold: 0.5 },
  // Udara bersih ± 80/1023, asap pekat ± 950/1023.
  mq2: { initial: 0.1, ao: (x) => 0.08 + 0.85 * x, aoPin: 'AO', doThreshold: 0.5 },
  // Tanpa api ± 1000/1023, api sangat dekat ± 50/1023.
  flame: { initial: 0, ao: (x) => 1 - 0.95 * x, aoPin: 'AO', doThreshold: 0.4 },
  // Pelat kering ± 1023, basah kuyup ± 300.
  rain: { initial: 0, ao: (x) => 1 - 0.7 * x, aoPin: 'AO', doThreshold: 0.4 },
  // Terendam penuh ± 65% catu.
  'water-level': { initial: 0, ao: (x) => 0.65 * x, aoPin: 'S' },
};

export const isEnvSensor = (type: string): boolean => type in ENV_SENSORS;

/** DO modul: true = aktif (LOW). */
export function envDoActive(type: string, x: number): boolean {
  const t = ENV_SENSORS[type]?.doThreshold;
  return t !== undefined && x >= t;
}
