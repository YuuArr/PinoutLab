import { headerRow, type PinSpec } from '../geometry/headers';
import { PITCH_MM, type PartDef } from '../geometry/types';

/** x pin pertama agar `count` pin berjarak 2.54 mm berada di tengah lebar `w`. */
const centered = (w: number, count: number) => w / 2 - ((count - 1) * PITCH_MM) / 2;

const VCC_5V = { kind: 'power', voltage: '5V' } as const;
const GND: PinSpec = { id: 'GND', label: 'GND', func: 'Ground', kind: 'ground', voltage: 'none' };
const LEVEL_WARN = 'Level keluaran mengikuti VCC modul. Untuk ESP32/Raspberry Pi, beri VCC dari 3.3V.';

/** Header 4 pin modul pembanding LM393 (VCC, GND, DO, AO) yang dipakai banyak sensor murah. */
function lm393Header(w: number, y: number, doFunc: string, aoFunc: string) {
  return headerRow({ x: centered(w, 4), y }, 'right', [
    { id: 'VCC', label: 'VCC', func: 'Catu 3.3–5V', ...VCC_5V },
    GND,
    { id: 'DO', label: 'DO', func: doFunc, kind: 'gpio', voltage: '5V', warn: LEVEL_WARN },
    { id: 'AO', label: 'AO', func: aoFunc, kind: 'gpio', voltage: '5V' },
  ]);
}

/** Sensor kelembapan tanah: garpu probe YL-69 yang sudah disambung ke papan pembanding LM393. */
export const soilMoisture: PartDef = {
  id: 'soil-moisture',
  name: 'Sensor kelembapan tanah',
  size: { w: 20, h: 76 },
  pins: lm393Header(20, 74.5, 'Keluaran digital: LOW saat tanah basah (melewati ambang potensiometer)', 'Keluaran analog: tegangan turun saat tanah makin basah'),
  source: 'Probe YL-69 (20×60 mm) + papan LM393 4 pin (VCC, GND, DO, AO). Probe berkarat bila dialiri arus terus-menerus; nyalakan VCC hanya saat membaca.',
};

/** Modul sensor gas MQ-2 (LPG, asap, propana, hidrogen). */
export const mq2: PartDef = {
  id: 'mq2',
  name: 'Sensor gas & asap MQ-2',
  size: { w: 22, h: 34 },
  pins: lm393Header(22, 32.5, 'Keluaran digital: LOW saat kadar gas melewati ambang', 'Keluaran analog: tegangan naik saat kadar gas/asap naik'),
  source: 'Modul MQ-2 (32×22 mm), pemanas 5V ± 150 mA, header VCC, GND, DO, AO. Sensor perlu pemanasan ± 20 detik sebelum bacaannya stabil.',
};

/** Modul sensor api (fototransistor inframerah 760–1100 nm) dengan pembanding LM393. */
export const flame: PartDef = {
  id: 'flame',
  name: 'Sensor api inframerah',
  size: { w: 15, h: 36 },
  pins: lm393Header(15, 34.5, 'Keluaran digital: LOW saat ada nyala api', 'Keluaran analog: tegangan turun saat nyala api makin dekat'),
  source: 'Modul flame sensor 4 pin (36×15 mm), sudut deteksi ± 60°, jarak ± 80 cm untuk nyala korek api.',
};

/** Sensor hujan: pelat FC-37 yang disambung ke papan pembanding LM393. */
export const rain: PartDef = {
  id: 'rain',
  name: 'Sensor hujan',
  size: { w: 54, h: 70 },
  pins: lm393Header(54, 68.5, 'Keluaran digital: LOW saat pelat basah', 'Keluaran analog: tegangan turun saat pelat makin basah'),
  source: 'Pelat FC-37/YL-83 (54×40 mm) + papan LM393 4 pin (VCC, GND, DO, AO).',
};

/** Sensor level air (jalur tembaga sejajar + transistor), keluaran analog saja. */
export const waterLevel: PartDef = {
  id: 'water-level',
  name: 'Sensor level air',
  size: { w: 20, h: 65 },
  pins: headerRow({ x: centered(20, 3), y: 63.5 }, 'right', [
    { id: 'S', label: 'S', func: 'Keluaran analog: tegangan naik saat air makin tinggi', kind: 'gpio', voltage: '5V', warn: LEVEL_WARN },
    { id: 'VCC', label: '+', func: 'Catu 3.3–5V', ...VCC_5V },
    { ...GND, label: '−' },
  ]),
  source: 'Water level sensor merah 62×20 mm, 10 jalur tembaga, header S, +, −. Bacaan maksimum ± 65% catu saat terendam penuh.',
};

/** Sensor suhu DS18B20 versi probe tahan air dengan papan adaptor (pull-up 4.7 kΩ bawaan). */
export const ds18b20: PartDef = {
  id: 'ds18b20',
  name: 'Sensor suhu DS18B20 (probe tahan air)',
  size: { w: 20, h: 70 },
  pins: headerRow({ x: centered(20, 3), y: 68.5 }, 'right', [
    { id: 'VCC', label: 'VCC', func: 'Catu 3.0–5.5V (kabel merah probe)', ...VCC_5V },
    { id: 'DAT', label: 'DAT', func: 'Data 1-Wire (kabel kuning) — pull-up 4.7 kΩ sudah ada di papan adaptor', kind: 'gpio', voltage: '5V', warn: LEVEL_WARN },
    GND,
  ]),
  source: 'DS18B20 (Maxim) — rentang −55 s.d. 125 °C, akurasi ±0.5 °C, konversi 12 bit 750 ms. Probe baja tahan karat 6×50 mm + adaptor 3 pin dengan pull-up 4.7 kΩ.',
};

/** OLED 0.96" 128×64 SSD1306, antarmuka I2C. */
export const oled: PartDef = {
  id: 'oled',
  name: 'OLED 0.96" 128×64 I2C',
  size: { w: 27, h: 27 },
  pins: headerRow({ x: centered(27, 4), y: 1.5 }, 'right', [
    GND,
    { id: 'VCC', label: 'VCC', func: 'Catu 3.3–5V (regulator di modul)', ...VCC_5V },
    { id: 'SCL', label: 'SCL', func: 'Clock I2C — Uno A5, ESP32 GPIO22', kind: 'gpio', voltage: '3V3' },
    { id: 'SDA', label: 'SDA', func: 'Data I2C — Uno A4, ESP32 GPIO21', kind: 'gpio', voltage: '3V3' },
  ]),
  source: 'Modul OLED SSD1306 0.96" 27×27 mm, layar aktif 21.7×10.9 mm, alamat I2C 0x3C, header GND, VCC, SCL, SDA.',
};

/** Modul jam waktu nyata DS3231 (ZS-042) dengan baterai CR2032 di belakang. */
export const rtc: PartDef = {
  id: 'rtc',
  name: 'Modul jam RTC DS3231',
  size: { w: 38, h: 22 },
  pins: headerRow({ x: 1.5, y: centered(22, 6) }, 'down', [
    { id: '32K', label: '32K', func: 'Keluaran 32 kHz (tidak dipakai)', kind: 'nc', voltage: 'none' },
    { id: 'SQW', label: 'SQW', func: 'Keluaran alarm/gelombang kotak (tidak dipakai)', kind: 'nc', voltage: 'none' },
    { id: 'SCL', label: 'SCL', func: 'Clock I2C — Uno A5, ESP32 GPIO22', kind: 'gpio', voltage: '5V' },
    { id: 'SDA', label: 'SDA', func: 'Data I2C — Uno A4, ESP32 GPIO21', kind: 'gpio', voltage: '5V' },
    { id: 'VCC', label: 'VCC', func: 'Catu 3.3–5V', ...VCC_5V },
    GND,
  ]),
  source: 'ZS-042: DS3231 (alamat 0x68, akurasi ±2 ppm) + EEPROM AT24C32, 38×22 mm, baterai CR2032 menjaga jam saat catu dilepas.',
};

/** Modul sensor garis 5 titik (5 × TCRT5000 + pembanding LM339) untuk mobil line follower. */
export const lineSensor5: PartDef = {
  id: 'line-sensor-5',
  name: 'Sensor garis 5 titik (TCRT5000)',
  size: { w: 80, h: 22 },
  pins: headerRow({ x: centered(80, 7), y: 20.5 }, 'right', [
    { id: 'VCC', label: 'VCC', func: 'Catu 3.3–5V', ...VCC_5V },
    GND,
    ...[1, 2, 3, 4, 5].map((i) => ({
      id: `S${i}`,
      label: `S${i}`,
      func: `Keluaran digital sensor ${i}${i === 1 ? ' (paling kiri)' : i === 5 ? ' (paling kanan)' : i === 3 ? ' (tengah)' : ''}: HIGH di atas garis hitam, LOW di lantai putih`,
      kind: 'gpio' as const,
      voltage: '5V' as const,
      warn: LEVEL_WARN,
    })),
  ]),
  source: 'Modul tracking 5 kanal TCRT5000 (80×22 mm), jarak antar sensor ± 18 mm, tinggi ideal 1–2 cm dari lantai. Keluaran HIGH saat sensor di atas garis hitam (pantulan inframerah lemah).',
};

/** Display 4 digit 0.36" dengan driver TM1637 (titik dua di tengah). */
export const tm1637: PartDef = {
  id: 'tm1637',
  name: 'Display 4 digit TM1637',
  size: { w: 42, h: 24 },
  pins: headerRow({ x: 40.5, y: centered(24, 4) }, 'down', [
    { id: 'CLK', label: 'CLK', func: 'Clock protokol 2 kabel TM1637 (bukan I2C)', kind: 'gpio', voltage: '5V' },
    { id: 'DIO', label: 'DIO', func: 'Data dua arah, pull-up 10 kΩ di modul', kind: 'gpio', voltage: '5V' },
    { id: 'VCC', label: 'VCC', func: 'Catu 3.3–5V', ...VCC_5V },
    GND,
  ]),
  source: 'Modul TM1637 4 digit 0.36" (42×24 mm), titik dua di digit 2, header CLK, DIO, VCC, GND.',
};
