// Pemeriksaan sumber sebelum compiler dijalankan. Kode pengguna tidak pernah dieksekusi di server,
// tetapi preprocessor bisa membaca berkas (#include, .incbin), jadi semua jalan itu ditutup di sini.

export const MAX_SOURCE_BYTES = 64 * 1024;

/** Header yang boleh di-include, per board. */
export const ALLOWED_INCLUDES = {
  esp32: ['Arduino.h', 'BluetoothSerial.h', 'WiFi.h', 'WiFiClientSecure.h', 'UniversalTelegramBot.h', 'ESP32Servo.h', 'Wire.h', 'LiquidCrystal_I2C.h', 'DHT.h', 'Keypad.h', 'OneWire.h', 'DallasTemperature.h', 'Adafruit_GFX.h', 'Adafruit_SSD1306.h', 'SPI.h', 'RTClib.h', 'TM1637Display.h', 'MFRC522.h', 'WebServer.h', 'Preferences.h'],
  uno: ['Arduino.h', 'Servo.h', 'Wire.h', 'LiquidCrystal_I2C.h', 'DHT.h', 'Keypad.h', 'OneWire.h', 'DallasTemperature.h', 'Adafruit_GFX.h', 'Adafruit_SSD1306.h', 'SPI.h', 'RTClib.h', 'TM1637Display.h', 'MFRC522.h'],
  atmega328p: ['avr/io.h', 'util/delay.h', 'avr/interrupt.h', 'stdint.h', 'stdbool.h'],
};

const FORBIDDEN = [
  [/%:/, 'Digraph %: tidak diizinkan.'],
  [/\basm\b|__asm__|__asm\b/, 'Assembly (asm) tidak diizinkan di server kompilasi.'],
  [/\.incbin/, '.incbin tidak diizinkan.'],
  [/_Pragma/, '_Pragma tidak diizinkan.'],
];

const DIRECTIVE = /^\s*#\s*([A-Za-z_]+)(.*)$/;
const DENIED_DIRECTIVES = new Set(['include_next', 'import', 'pragma', 'line', 'embed']);

/** @returns {string | null} alasan penolakan, atau null bila sumber aman dikompilasi. */
export function sanitize(source, board) {
  const allowed = ALLOWED_INCLUDES[board];
  if (!allowed) return `Board "${board}" tidak dikenal. Pilih esp32, uno, atau atmega328p.`;
  if (typeof source !== 'string') return 'Kode harus berupa teks.';
  if (new TextEncoder().encode(source).length > MAX_SOURCE_BYTES) return 'Kode terlalu panjang (maksimal 64 KiB).';

  for (const [re, msg] of FORBIDDEN) if (re.test(source)) return msg;

  // Gabungkan baris yang disambung "\" seperti yang dilakukan preprocessor.
  const joined = source.replace(/\\\r?\n/g, '');
  for (const line of joined.split(/\r?\n/)) {
    const m = DIRECTIVE.exec(line);
    if (!m) continue;
    const [, name, rest] = m;
    if (DENIED_DIRECTIVES.has(name)) return `Perintah #${name} tidak diizinkan di server kompilasi.`;
    if (name !== 'include') continue;
    const inc = /^\s*<([A-Za-z0-9_/]+\.h)>\s*(\/\/.*)?$/.exec(rest);
    if (!inc) return `Bentuk #include${rest} tidak diizinkan. Gunakan #include <NamaLibrary.h> dari daftar yang didukung.`;
    if (!allowed.includes(inc[1])) {
      return `Library <${inc[1]}> tidak didukung simulator untuk board ini. Yang didukung: ${allowed.map((h) => `<${h}>`).join(', ')}.`;
    }
  }
  return null;
}
