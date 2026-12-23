import type { PartId } from '../geometry/types';

/** Satu tahap jalur belajar: apa yang dipelajari dan proyeknya, berurutan dari yang termudah. */
export interface Stage {
  title: string;
  goal: string;
  projects: string[];
}

export interface BoardPath {
  /** Potongan URL: /belajar/<slug>/ */
  slug: string;
  board: PartId;
  title: string;
  intro: string;
  stages: Stage[];
}

export const PATHS: BoardPath[] = [
  {
    slug: 'uno',
    board: 'arduino-uno-r3',
    title: 'Arduino Uno',
    intro: 'Board paling ramah pemula: logika 5V, kode C++ Arduino, dan banyak contoh di internet.',
    stages: [
      { title: 'LED & output', goal: 'Menyalakan LED, mengatur waktu dengan delay, dan mengirim teks ke Serial Monitor.', projects: ['rk-010', 'rk-014', 'rk-015', 'rk-023', 'rk-017'] },
      { title: 'Tombol & input', goal: 'Membaca tombol dengan INPUT_PULLUP, debounce, dan mengukur waktu dengan millis().', projects: ['rk-016', 'rk-026', 'rk-024'] },
      { title: 'Sensor', goal: 'Membaca potensiometer lewat analogRead dan mengukur jarak dengan HC-SR04.', projects: ['rk-013', 'rk-020', 'rk-025', 'rk-027', 'rk-018'] },
      { title: 'Motor & servo', goal: 'Menggerakkan servo SG90 dan motor DC lewat driver L298N.', projects: ['rk-019', 'rk-012', 'rk-022', 'rk-021'] },
    ],
  },
  {
    slug: 'esp32',
    board: 'esp32-devkit-v1',
    title: 'ESP32',
    intro: 'Board 3,3V dengan Wi-Fi dan Bluetooth bawaan: cocok untuk proyek IoT dan kendali dari HP.',
    stages: [
      { title: 'LED & output', goal: 'Mengatur LED dan PWM dengan ledcAttach dan ledcWrite.', projects: ['rk-032', 'rk-033'] },
      { title: 'Tombol & input', goal: 'Membaca tombol dan memakai fungsi dengan parameter.', projects: ['rk-030', 'rk-067'] },
      { title: 'Sensor', goal: 'Mengukur jarak dengan HC-SR04 dan pembagi tegangan untuk pin 3,3V.', projects: ['rk-039'] },
      { title: 'Motor & servo', goal: 'Mengatur sudut servo dari potensiometer.', projects: ['rk-037'] },
      { title: 'Bluetooth', goal: 'Menerima perintah dari HP lewat BluetoothSerial.', projects: ['rk-035', 'rk-068', 'rk-036', 'rk-031'] },
      { title: 'IoT & notifikasi', goal: 'Tersambung ke Wi-Fi, mengirim dan menerima pesan bot Telegram.', projects: ['rk-038', 'rk-066', 'rk-034'] },
    ],
  },
  {
    slug: 'atmega328p',
    board: 'atmega328p-dip28',
    title: 'ATmega328P',
    intro: 'Chip di dalam Arduino Uno, diprogram langsung lewat register. Untuk yang ingin tahu cara kerja di balik digitalWrite.',
    stages: [
      { title: 'Register & output', goal: 'Mengatur pin dengan DDRx dan PORTx, serta menggeser bit.', projects: ['rk-040', 'rk-041', 'rk-042'] },
      { title: 'Membaca tombol (PINx)', goal: 'Membaca masukan lewat register PINx dan menghitung dalam biner.', projects: ['rk-043', 'rk-044', 'rk-063', 'rk-060', 'rk-061'] },
      { title: 'Waktu, suara & PWM', goal: 'Membuat pola waktu, bunyi, dan PWM buatan sendiri.', projects: ['rk-045', 'rk-062', 'rk-048', 'rk-049'] },
      { title: 'Sensor & servo', goal: 'Mengukur pulsa HC-SR04 dan membuat sinyal servo tanpa library.', projects: ['rk-046', 'rk-064', 'rk-047', 'rk-065'] },
    ],
  },
  {
    slug: 'rpi',
    board: 'rpi4-b',
    title: 'Raspberry Pi 4',
    intro: 'Komputer mini dengan header GPIO 40 pin, diprogram dengan Python (gpiozero dan RPi.GPIO).',
    stages: [
      { title: 'LED & output', goal: 'Menyalakan LED, PWMLED, dan mengatur urutan dengan sleep().', projects: ['rk-050', 'rk-052', 'rk-053', 'rk-055', 'rk-056'] },
      { title: 'Tombol & input', goal: 'Membaca tombol, memakai when_pressed, dan bilangan acak.', projects: ['rk-051', 'rk-054', 'rk-069', 'rk-070', 'rk-057', 'rk-071'] },
      { title: 'Sensor', goal: 'Mengukur jarak dengan HC-SR04 dan pembagi tegangan untuk GPIO 3,3V.', projects: ['rk-058'] },
      { title: 'Motor & servo', goal: 'Mengatur sudut servo dengan PWM RPi.GPIO.', projects: ['rk-059'] },
    ],
  },
];

/** Semua proyek satu jalur, berurutan dari tahap pertama. */
export function pathProjects(p: BoardPath): string[] {
  return p.stages.flatMap((s) => s.projects);
}

export interface PathPosition {
  path: BoardPath;
  stage: Stage;
  /** Urutan 1..total di seluruh jalur. */
  index: number;
  total: number;
  prev?: string;
  next?: string;
}

/** Letak satu proyek di jalur board-nya, atau undefined bila tidak ada di jalur mana pun. */
export function positionOf(slug: string): PathPosition | undefined {
  for (const path of PATHS) {
    const all = pathProjects(path);
    const i = all.indexOf(slug);
    if (i < 0) continue;
    const stage = path.stages.find((s) => s.projects.includes(slug))!;
    return { path, stage, index: i + 1, total: all.length, prev: all[i - 1], next: all[i + 1] };
  }
  return undefined;
}
