import { headerRow } from '../geometry/headers';
import { PITCH_MM, type PartDef } from '../geometry/types';

const W = 40;
const PINS = 8;
const LOGIC_WARN = 'Logika RC522 3.3V. Di ESP32/Raspberry Pi langsung aman; di Uno banyak contoh menyambung langsung dan biasanya bekerja, tetapi di luar spesifikasi.';

/** Modul pembaca RFID RC522 (MFRC522, 13,56 MHz) biru dengan antena di papan dan header 8 pin. */
export const rc522: PartDef = {
  id: 'rc522',
  name: 'Pembaca RFID RC522',
  size: { w: W, h: 60 },
  pins: headerRow({ x: W / 2 - ((PINS - 1) * PITCH_MM) / 2, y: 58.5 }, 'right', [
    { id: 'SDA', label: 'SDA', func: 'Chip select SPI (SS/NSS) — aktif LOW. Uno D10, ESP32 GPIO5', kind: 'gpio', voltage: '3V3', warn: LOGIC_WARN },
    { id: 'SCK', label: 'SCK', func: 'Clock SPI — Uno D13, ESP32 GPIO18, Raspberry Pi GPIO11', kind: 'gpio', voltage: '3V3', warn: LOGIC_WARN },
    { id: 'MOSI', label: 'MOSI', func: 'Data board → RC522 — Uno D11, ESP32 GPIO23, Raspberry Pi GPIO10', kind: 'gpio', voltage: '3V3', warn: LOGIC_WARN },
    { id: 'MISO', label: 'MISO', func: 'Data RC522 → board — Uno D12, ESP32 GPIO19, Raspberry Pi GPIO9', kind: 'gpio', voltage: '3V3' },
    { id: 'IRQ', label: 'IRQ', func: 'Interupsi (tidak wajib, biasanya dibiarkan kosong)', kind: 'gpio', voltage: '3V3' },
    { id: 'GND', label: 'GND', func: 'Ground', kind: 'ground', voltage: 'none' },
    { id: 'RST', label: 'RST', func: 'Reset — LOW mematikan chip. Uno D9, ESP32 GPIO22, Raspberry Pi GPIO25', kind: 'gpio', voltage: '3V3', warn: LOGIC_WARN },
    { id: '3V3', label: '3.3V', func: 'Catu 3.3V. Jangan diberi 5V: chip MFRC522 bisa rusak', kind: 'power', voltage: '3V3' },
  ]),
  source: 'Modul RC522 biru 60×40 mm (NXP MFRC522), SPI hingga 10 MHz, jarak baca kartu MIFARE ± 3–5 cm. Header 8 pin: SDA, SCK, MOSI, MISO, IRQ, GND, RST, 3.3V.',
};
