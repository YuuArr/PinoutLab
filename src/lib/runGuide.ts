/** Langkah menjalankan program di alat asli, per board. Teks di antara `backtick` tampil sebagai kode. */
export interface RunGuide {
  tool: string;
  steps: string[];
  libraries: string[];
}

/** Library Arduino yang tidak ikut terpasang dan harus dipasang lewat Library Manager. */
const EXTRA_LIBRARIES: Record<string, string> = {
  'ESP32Servo.h': 'ESP32Servo (oleh Kevin Harrington)',
  'UniversalTelegramBot.h': 'UniversalTelegramBot (oleh Brian Lough) beserta ArduinoJson (oleh Benoît Blanchon)',
};

function librariesOf(source: string): string[] {
  const found = [...source.matchAll(/#include\s*<([^>]+)>/g)].map((m) => m[1]);
  return found.flatMap((h) => (EXTRA_LIBRARIES[h] ? [EXTRA_LIBRARIES[h]] : []));
}

export function runGuide(board: string, file: string, source: string): RunGuide {
  const libraries = librariesOf(source);
  const elf = file.replace(/\.c$/, '.elf');
  const hex = file.replace(/\.c$/, '.hex');
  switch (board) {
    case 'arduino-uno-r3':
      return {
        tool: 'Arduino IDE',
        libraries,
        steps: [
          'Buka Arduino IDE, buat sketch baru, lalu salin kode di atas.',
          'Sambungkan Uno ke komputer dengan kabel USB. Selama mengunggah, kabel ini sekaligus memberi daya.',
          'Pilih Tools › Board › Arduino AVR Boards › Arduino Uno, lalu pilih port-nya di Tools › Port.',
          'Klik Upload (ikon panah). Setelah muncul "Done uploading", lepas kabel dari komputer dan colokkan board ke adaptor USB 5V seperti di gambar rangkaian.',
        ],
      };
    case 'esp32-devkit-v1':
      return {
        tool: 'Arduino IDE + paket ESP32',
        libraries,
        steps: [
          'Di Arduino IDE, buka Boards Manager, cari "esp32", lalu pasang paket "esp32 by Espressif Systems" versi 3.x.',
          'Salin kode di atas ke sketch baru. Ganti nama/sandi Wi-Fi dan token bila kodenya memakainya.',
          'Sambungkan ESP32 lewat kabel micro-USB, pilih board "DOIT ESP32 DEVKIT V1" dan port-nya.',
          'Klik Upload. Bila berhenti di "Connecting....", tahan tombol BOOT di board sampai unggahan mulai.',
          'Setelah selesai, pindahkan kabel micro-USB ke adaptor USB 5V seperti di gambar rangkaian.',
        ],
      };
    case 'atmega328p-dip28':
      return {
        tool: 'avr-gcc + avrdude + programmer USBasp',
        libraries: [],
        steps: [
          `Simpan kode di atas sebagai \`${file}\`.`,
          `Kompilasi untuk 8 MHz: \`avr-gcc -mmcu=atmega328p -DF_CPU=8000000UL -Os -o ${elf} ${file}\` lalu \`avr-objcopy -O ihex ${elf} ${hex}\`.`,
          'Sambungkan USBasp ke pin MOSI, MISO, SCK, RESET, VCC, dan GND chip.',
          `Unggah: \`avrdude -c usbasp -p m328p -U flash:w:${hex}:i\`.`,
          'Chip baru berjalan 1 MHz, sedangkan program ini dihitung untuk 8 MHz. Untuk chip baru, tulis fuse sekali: `avrdude -c usbasp -p m328p -U lfuse:w:0xE2:m`.',
        ],
      };
    case 'rpi4-b':
      return {
        tool: 'Raspberry Pi OS + Python 3',
        libraries: [],
        steps: [
          'Matikan Pi sebelum memasang kabel ke header GPIO.',
          `Nyalakan Pi, simpan kode di atas sebagai \`${file}\` (misalnya dengan Thonny).`,
          `Jalankan di terminal: \`python3 ${file}\`. gpiozero dan RPi.GPIO sudah terpasang di Raspberry Pi OS.`,
          'Hentikan program dengan Ctrl+C.',
        ],
      };
    default:
      return { tool: '', libraries, steps: [] };
  }
}
