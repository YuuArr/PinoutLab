import { headerRow } from '../geometry/headers';
import { PITCH_MM, type PartDef } from '../geometry/types';

/** x pin pertama agar `count` pin berjarak 2.54 mm berada di tengah lebar `w`. */
const centered = (w: number, count: number) => w / 2 - ((count - 1) * PITCH_MM) / 2;

const VCC_MODULE = { kind: 'power', voltage: '5V' } as const;
const GND = { id: 'GND', label: 'GND', func: 'Ground', kind: 'ground', voltage: 'none' } as const;

/** Modul DHT22 (AM2302 di PCB kecil) dengan resistor pull-up 10 kΩ bawaan di jalur data. */
export const dht22: PartDef = {
  id: 'dht22',
  name: 'Sensor suhu & kelembapan DHT22',
  size: { w: 20, h: 38 },
  pins: headerRow({ x: centered(20, 3), y: 36.5 }, 'right', [
    { id: 'VCC', label: '+', func: 'Catu 3.3–5V. Tegangan ini juga menjadi level sinyal DATA.', ...VCC_MODULE },
    {
      id: 'DATA',
      label: 'out',
      func: 'Data satu kabel: board menarik LOW ≥ 1 ms, lalu sensor mengirim 40 bit (kelembapan, suhu, checksum)',
      kind: 'gpio',
      voltage: '5V',
      warn: 'Level DATA mengikuti VCC modul. Untuk ESP32/Raspberry Pi, beri VCC dari 3.3V.',
    },
    { ...GND, label: '−' },
  ]),
  source: 'Modul AM2302/DHT22 (Aosong) — sensor 15.1×25 mm di PCB ±20×38 mm, header 3 pin 2.54 mm, pull-up 10 kΩ bawaan. Datasheet AM2302: jeda baca minimal 2 detik.',
};

/** Modul sensor cahaya LDR dengan pembanding LM393 (keluaran digital DO dan analog AO). */
export const ldrModule: PartDef = {
  id: 'ldr-module',
  name: 'Modul sensor cahaya LDR',
  size: { w: 14, h: 32 },
  pins: headerRow({ x: centered(14, 4), y: 30.5 }, 'right', [
    { id: 'VCC', label: 'VCC', func: 'Catu 3.3–5V', ...VCC_MODULE },
    GND,
    {
      id: 'DO',
      label: 'DO',
      func: 'Keluaran digital: LOW saat terang (melewati ambang potensiometer biru), HIGH saat gelap',
      kind: 'gpio',
      voltage: '5V',
      warn: 'Level DO/AO mengikuti VCC modul. Untuk ESP32/Raspberry Pi, beri VCC dari 3.3V.',
    },
    { id: 'AO', label: 'AO', func: 'Keluaran analog: tegangan naik saat makin gelap', kind: 'gpio', voltage: '5V' },
  ]),
  source: 'Modul LDR LM393 4 pin umum (±32×14 mm) — LDR 5 mm, pembanding LM393, potensiometer ambang, header 2.54 mm.',
};

/** Sensor gerak PIR HC-SR501, tampak atas (kubah lensa Fresnel). */
export const pir: PartDef = {
  id: 'pir',
  name: 'Sensor gerak PIR HC-SR501',
  size: { w: 32, h: 34 },
  pins: headerRow({ x: centered(32, 3), y: 32.5 }, 'right', [
    { id: 'VCC', label: 'VCC', func: 'Catu 5–20V (regulator 3.3V di modul)', kind: 'power', voltage: '5V' },
    { id: 'OUT', label: 'OUT', func: 'Keluaran 3.3V: HIGH selama ada gerakan, lalu bertahan ± 3 detik (potensiometer Tx)', kind: 'gpio', voltage: '3V3' },
    GND,
  ]),
  source: 'HC-SR501 datasheet — PCB 32×24 mm, kubah 23 mm, keluaran 3.3V TTL, waktu tahan 0.3 s–5 menit (diatur ke ± 3 s).',
};

/** LCD 16×2 HD44780 dengan modul I2C PCF8574 di belakangnya. Header I2C menonjol di sisi kiri. */
export const lcdI2c: PartDef = {
  id: 'lcd-i2c',
  name: 'LCD 16×2 I2C',
  size: { w: 80, h: 36 },
  pins: headerRow({ x: 1.5, y: 14.2 }, 'down', [
    GND,
    { id: 'VCC', label: 'VCC', func: 'Catu 5V (lampu latar dan kontras dirancang untuk 5V)', kind: 'power', voltage: '5V' },
    { id: 'SDA', label: 'SDA', func: 'Data I2C — Uno A4, ESP32 GPIO21, Raspberry Pi GPIO2', kind: 'gpio', voltage: '5V' },
    { id: 'SCL', label: 'SCL', func: 'Clock I2C — Uno A5, ESP32 GPIO22, Raspberry Pi GPIO3', kind: 'gpio', voltage: '5V' },
  ]),
  source: 'LCD 1602 (HD44780) 80×36 mm + backpack PCF8574 — alamat I2C 0x27 (A0–A2 terbuka), header 4 pin 2.54 mm.',
};

/** LED RGB 5 mm katoda bersama. Kaki terpanjang (ke-2) adalah katoda. */
export const rgbLed: PartDef = {
  id: 'rgb-led',
  name: 'LED RGB 5 mm (katoda bersama)',
  size: { w: 9.6, h: 16 },
  pins: headerRow({ x: centered(9.6, 4), y: 15 }, 'right', [
    { id: 'R', label: 'R', func: 'Anoda merah — lewat resistor 220 Ω', kind: 'gpio', voltage: 'none' },
    { id: 'K', label: 'K−', func: 'Katoda bersama (kaki terpanjang) — ke GND', kind: 'gpio', voltage: 'none' },
    { id: 'G', label: 'G', func: 'Anoda hijau — lewat resistor 220 Ω', kind: 'gpio', voltage: 'none' },
    { id: 'B', label: 'B', func: 'Anoda biru — lewat resistor 220 Ω', kind: 'gpio', voltage: 'none' },
  ]),
  source: 'LED RGB 5 mm 4 kaki katoda bersama — urutan kaki R, K, G, B dengan jarak 2.54 mm.',
};

const SEG_ROW_MM = 15.24;
const SEG_W = 12.7;

/** Seven segment 1 digit 0.56" katoda bersama (5161AS). Dua pin COM tersambung di dalam. */
export const sevenSeg: PartDef = {
  id: 'seven-seg',
  name: 'Seven segment 1 digit (katoda bersama)',
  size: { w: SEG_W, h: 19 },
  pins: [
    ...headerRow({ x: centered(SEG_W, 5), y: 1.88 }, 'right', [
      { id: 'g', label: 'g', func: 'Segmen g (tengah) — pin 10', kind: 'gpio', voltage: 'none' },
      { id: 'f', label: 'f', func: 'Segmen f (kiri atas) — pin 9', kind: 'gpio', voltage: 'none' },
      { id: 'COM1', label: 'COM', func: 'Katoda bersama — pin 8, ke GND', kind: 'gpio', voltage: 'none' },
      { id: 'a', label: 'a', func: 'Segmen a (atas) — pin 7', kind: 'gpio', voltage: 'none' },
      { id: 'b', label: 'b', func: 'Segmen b (kanan atas) — pin 6', kind: 'gpio', voltage: 'none' },
    ]),
    ...headerRow({ x: centered(SEG_W, 5), y: 1.88 + SEG_ROW_MM }, 'right', [
      { id: 'e', label: 'e', func: 'Segmen e (kiri bawah) — pin 1', kind: 'gpio', voltage: 'none' },
      { id: 'd', label: 'd', func: 'Segmen d (bawah) — pin 2', kind: 'gpio', voltage: 'none' },
      { id: 'COM2', label: 'COM', func: 'Katoda bersama — pin 3, tersambung dengan pin 8', kind: 'gpio', voltage: 'none' },
      { id: 'c', label: 'c', func: 'Segmen c (kanan bawah) — pin 4', kind: 'gpio', voltage: 'none' },
      { id: 'dp', label: 'dp', func: 'Titik desimal — pin 5', kind: 'gpio', voltage: 'none' },
    ]),
  ],
  source: '5161AS 0.56" — badan 12.7×19 mm, 10 pin 2.54 mm dalam dua baris berjarak 15.24 mm, COM di pin 3 dan 8.',
};

/** Urutan tombol keypad (baris × kolom). */
export const KEYPAD_KEYS = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'];

/** Keypad membran 4×4: ditekan = baris Rr tersambung ke kolom Cc. */
export const keypad4x4: PartDef = {
  id: 'keypad-4x4',
  name: 'Keypad membran 4×4',
  size: { w: 69, h: 96 },
  pins: headerRow({ x: centered(69, 8), y: 94.5 }, 'right', [
    ...[1, 2, 3, 4].map((r) => ({ id: `R${r}`, label: `R${r}`, func: `Baris ${r} (tombol ${KEYPAD_KEYS.slice((r - 1) * 4, r * 4).join(' ')})`, kind: 'gpio' as const, voltage: 'none' as const })),
    ...[1, 2, 3, 4].map((c) => ({ id: `C${c}`, label: `C${c}`, func: `Kolom ${c} (tombol ${[0, 1, 2, 3].map((r) => KEYPAD_KEYS[r * 4 + c - 1]).join(' ')})`, kind: 'gpio' as const, voltage: 'none' as const })),
  ]),
  source: 'Keypad membran 4×4 umum — 69×76 mm, kabel pita 8 pin 2.54 mm: R1–R4 lalu C1–C4.',
};

/** Joystick analog KY-023: dua potensiometer 10 kΩ (X, Y) dan sakelar tekan. */
export const joystick: PartDef = {
  id: 'joystick',
  name: 'Joystick analog KY-023',
  size: { w: 26, h: 36 },
  pins: headerRow({ x: centered(26, 5), y: 34.5 }, 'right', [
    GND,
    { id: '5V', label: '+5V', func: 'Catu potensiometer (3.3V untuk ESP32/Raspberry Pi)', ...VCC_MODULE },
    { id: 'VRx', label: 'VRx', func: 'Tegangan sumbu X — tengah = setengah catu', kind: 'gpio', voltage: '5V' },
    { id: 'VRy', label: 'VRy', func: 'Tegangan sumbu Y — tengah = setengah catu', kind: 'gpio', voltage: '5V' },
    { id: 'SW', label: 'SW', func: 'Sakelar tekan ke GND (pakai INPUT_PULLUP)', kind: 'gpio', voltage: 'none' },
  ]),
  source: 'KY-023 — PCB 34×26 mm, dua potensiometer 10 kΩ, header 5 pin 2.54 mm: GND, +5V, VRx, VRy, SW.',
};

const RELAY_TERM_MM = 5;

/** Modul relay 1 kanal 5V, jumper pemicu di posisi H (aktif HIGH). */
export const relay: PartDef = {
  id: 'relay',
  name: 'Modul relay 5V 1 kanal',
  size: { w: 50, h: 26 },
  pins: [
    ...headerRow({ x: 1.5, y: 9.46 }, 'down', [
      { id: 'VCC', label: 'VCC', func: 'Catu kumparan relay 5V (± 70 mA)', ...VCC_MODULE },
      GND,
      { id: 'IN', label: 'IN', func: 'Sinyal kendali: HIGH = relay menyala (jumper H)', kind: 'gpio', voltage: '5V' },
    ]),
    ...headerRow({ x: 47, y: 8 }, 'down', [
      { id: 'NO', label: 'NO', func: 'Normally open — tersambung ke COM saat relay menyala', kind: 'nc', voltage: 'none' },
      { id: 'COM', label: 'COM', func: 'Kontak bersama beban', kind: 'nc', voltage: 'none' },
      { id: 'NC', label: 'NC', func: 'Normally closed — tersambung ke COM saat relay mati', kind: 'nc', voltage: 'none' },
    ], RELAY_TERM_MM),
  ],
  source: 'Modul relay SRD-05VDC-SL-C 1 kanal (50×26 mm) dengan optocoupler dan jumper pemicu H/L; terminal sekrup 5 mm. Kontak 10 A 250 VAC — beban listrik rumah hanya dipasang oleh orang yang paham.',
};

/** Motor stepper 28BYJ-48 yang sudah dicolok ke papan driver ULN2003. */
export const stepper: PartDef = {
  id: 'stepper',
  name: 'Motor stepper 28BYJ-48 + driver ULN2003',
  size: { w: 35, h: 64 },
  pins: [
    ...headerRow({ x: 3.5, y: 62.5 }, 'right', [
      { id: 'IN1', label: 'IN1', func: 'Kumparan A (LED A)', kind: 'gpio', voltage: '5V' },
      { id: 'IN2', label: 'IN2', func: 'Kumparan B (LED B)', kind: 'gpio', voltage: '5V' },
      { id: 'IN3', label: 'IN3', func: 'Kumparan C (LED C)', kind: 'gpio', voltage: '5V' },
      { id: 'IN4', label: 'IN4', func: 'Kumparan D (LED D)', kind: 'gpio', voltage: '5V' },
    ]),
    ...headerRow({ x: 26.5, y: 62.5 }, 'right', [
      { id: 'GND', label: '−', func: 'Ground — satukan dengan GND board', kind: 'ground', voltage: 'none' },
      { id: 'VCC', label: '+', func: 'Catu motor 5V (± 240 mA saat berputar)', ...VCC_MODULE },
    ]),
  ],
  source: '28BYJ-48 5V (gir 1:64, 4096 setengah langkah per putaran) + papan ULN2003 35×32 mm; header IN1–IN4 dan catu 2.54 mm.',
};
