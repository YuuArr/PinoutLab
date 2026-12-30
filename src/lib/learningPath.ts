import type { PartId } from '../geometry/types';

/** Satu tahap jalur belajar: apa yang dipelajari dan proyeknya, berurutan dari yang termudah. */
export type TopicId = 'led-output' | 'tombol-input' | 'sensor' | 'motor-servo' | 'bluetooth' | 'iot' | 'mahir';

export interface Topic {
  id: TopicId;
  title: string;
  intro: string;
}

/** Tujuh topik yang sama untuk semua board, ditampilkan di beranda. */
export const TOPICS: Topic[] = [
  { id: 'led-output', title: 'LED & output', intro: 'Menyalakan LED, membuat pola waktu, bunyi, dan meredupkan dengan PWM.' },
  { id: 'tombol-input', title: 'Tombol & input', intro: 'Membaca tombol dengan pull-up, mendeteksi tekanan, dan mengukur waktu reaksi.' },
  { id: 'sensor', title: 'Sensor', intro: 'Membaca potensiometer dan mengukur jarak dengan sensor ultrasonik HC-SR04.' },
  { id: 'motor-servo', title: 'Motor & servo', intro: 'Mengatur sudut servo dan kecepatan motor DC lewat driver.' },
  { id: 'bluetooth', title: 'Bluetooth', intro: 'Mengendalikan alat dari HP Android lewat Bluetooth ESP32.' },
  { id: 'iot', title: 'IoT & notifikasi', intro: 'Menyambung ke Wi-Fi dan mengirim atau menerima pesan bot Telegram.' },
  { id: 'mahir', title: 'Modul & proyek Mahir', intro: 'LCD I2C, OLED, TM1637, RTC, DHT22, DS18B20, sensor tanah, gas, api, dan hujan, keypad, stepper, relay, PIR, dan dua board yang saling mengirim data.' },
];

export interface Stage {
  topic: TopicId;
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
      { topic: 'led-output', title: 'LED & output', goal: 'Menyalakan LED, mengatur waktu dengan delay, dan mengirim teks ke Serial Monitor.', projects: ['rk-010', 'rk-014', 'rk-015', 'rk-023', 'rk-017'] },
      { topic: 'tombol-input', title: 'Tombol & input', goal: 'Membaca tombol dengan INPUT_PULLUP, debounce, dan mengukur waktu dengan millis().', projects: ['rk-016', 'rk-026', 'rk-028', 'rk-072', 'rk-080', 'rk-081', 'rk-082', 'rk-024'] },
      { topic: 'sensor', title: 'Sensor', goal: 'Membaca potensiometer lewat analogRead dan mengukur jarak dengan HC-SR04.', projects: ['rk-013', 'rk-020', 'rk-025', 'rk-027', 'rk-073', 'rk-018'] },
      { topic: 'motor-servo', title: 'Motor & servo', goal: 'Menggerakkan servo SG90 dan motor DC lewat driver L298N.', projects: ['rk-019', 'rk-012', 'rk-022', 'rk-083', 'rk-029', 'rk-021'] },
      { topic: 'mahir', title: 'Sensor lingkungan & layar', goal: 'Membaca sensor tanah, gas, dan DS18B20, lalu menampilkan jam dan suhu di OLED dan TM1637.', projects: ['rk-124', 'rk-125', 'rk-126', 'rk-123'] },
      { topic: 'mahir', title: 'Modul & dua board', goal: 'Memakai LCD I2C, DHT22, keypad, stepper, relay, lalu menyambung Uno dengan ESP32 lewat Serial.', projects: ['rk-111', 'rk-113', 'rk-112', 'rk-121', 'rk-122'] },
      { topic: 'mahir', title: 'RFID', goal: 'Membaca UID kartu RC522 lewat SPI dan memutuskan akses dengan LED dan buzzer.', projects: ['rk-142'] },
    ],
  },
  {
    slug: 'esp32',
    board: 'esp32-devkit-v1',
    title: 'ESP32',
    intro: 'Board 3,3V dengan Wi-Fi dan Bluetooth bawaan: cocok untuk proyek IoT dan kendali dari HP.',
    stages: [
      { topic: 'led-output', title: 'LED & output', goal: 'Mengatur LED dan PWM dengan ledcAttach dan ledcWrite.', projects: ['rk-032', 'rk-084', 'rk-033', 'rk-085'] },
      { topic: 'tombol-input', title: 'Tombol & input', goal: 'Membaca tombol, menghitung skor, dan membedakan tekan singkat dari tekan lama.', projects: ['rk-030', 'rk-067', 'rk-092', 'rk-093'] },
      { topic: 'sensor', title: 'Sensor', goal: 'Mengukur jarak dengan HC-SR04 dan pembagi tegangan untuk pin 3,3V.', projects: ['rk-039'] },
      { topic: 'motor-servo', title: 'Motor & servo', goal: 'Mengatur sudut servo dari potensiometer dan dari HP.', projects: ['rk-037', 'rk-075', 'rk-089'] },
      { topic: 'bluetooth', title: 'Bluetooth', goal: 'Menerima perintah dari HP lewat BluetoothSerial.', projects: ['rk-035', 'rk-088', 'rk-068', 'rk-074', 'rk-086', 'rk-087', 'rk-090', 'rk-036', 'rk-031'] },
      { topic: 'motor-servo', title: 'Mobil robot', goal: 'Mengendalikan mobil dua roda lewat L298N: remote Bluetooth, line follower 5 sensor dan PID, lalu penghindar rintangan HC-SR04.', projects: ['rk-137', 'rk-133', 'rk-135', 'rk-134', 'rk-136'] },
      { topic: 'motor-servo', title: 'Mobil robot lanjutan', goal: 'Menggabungkan beberapa sensor dan servo di satu mobil: pencapit Bluetooth dan otomatis, penelusur labirin dua sonar, lalu robot sumo melawan robot bawaan.', projects: ['rk-140', 'rk-141', 'rk-138', 'rk-139'] },
      { topic: 'iot', title: 'IoT & notifikasi', goal: 'Tersambung ke Wi-Fi, mengirim dan menerima pesan bot Telegram.', projects: ['rk-038', 'rk-066', 'rk-034', 'rk-091'] },
      { topic: 'iot', title: 'Web server', goal: 'Menjadikan ESP32 web server: tombol di browser HP, data sensor JSON dengan fetch(), dan WiFi access point tanpa router.', projects: ['rk-146', 'rk-147', 'rk-148'] },
      { topic: 'iot', title: 'Proyek besar', goal: 'Menggabungkan sensor, aktuator, web server, dan memori Preferences menjadi alat utuh: absensi RFID, smart home, dan parkir pintar.', projects: ['rk-149', 'rk-150', 'rk-151'] },
      { topic: 'mahir', title: 'Sensor lingkungan & layar', goal: 'Sensor hujan dengan servo, level air dengan OLED, dan jam alarm RTC dengan TM1637.', projects: ['rk-129', 'rk-127', 'rk-128'] },
      { topic: 'mahir', title: 'Kunci pintu RFID', goal: 'Membuka relay kunci pintu dengan kartu RC522 dan menutupnya lagi memakai millis().', projects: ['rk-143'] },
      { topic: 'mahir', title: 'Modul Mahir', goal: 'Menggabungkan sensor DHT22, PIR, dan LDR dengan LCD, relay, LED RGB, dan Bluetooth.', projects: ['rk-115', 'rk-114', 'rk-116'] },
    ],
  },
  {
    slug: 'atmega328p',
    board: 'atmega328p-dip28',
    title: 'ATmega328P',
    intro: 'Chip di dalam Arduino Uno, diprogram langsung lewat register. Untuk yang ingin tahu cara kerja di balik digitalWrite.',
    stages: [
      { topic: 'led-output', title: 'Register & output', goal: 'Mengatur pin dengan DDRx dan PORTx, serta menggeser bit.', projects: ['rk-040', 'rk-041', 'rk-042'] },
      { topic: 'tombol-input', title: 'Membaca tombol (PINx)', goal: 'Membaca masukan lewat register PINx dan menghitung dalam biner.', projects: ['rk-076', 'rk-094', 'rk-095', 'rk-043', 'rk-044', 'rk-063', 'rk-096', 'rk-060', 'rk-061'] },
      { topic: 'led-output', title: 'Waktu, suara & PWM', goal: 'Membuat pola waktu, bunyi, dan PWM buatan sendiri.', projects: ['rk-045', 'rk-062', 'rk-077', 'rk-097', 'rk-098', 'rk-048', 'rk-049'] },
      { topic: 'sensor', title: 'Sensor ultrasonik', goal: 'Mengukur lebar pulsa ECHO HC-SR04 dengan hitungan waktu sendiri.', projects: ['rk-046', 'rk-064', 'rk-099'] },
      { topic: 'motor-servo', title: 'Servo tanpa library', goal: 'Membuat pulsa servo 50 Hz sendiri dengan register dan jeda.', projects: ['rk-047', 'rk-065', 'rk-100'] },
      { topic: 'mahir', title: 'Sensor api', goal: 'Membaca DO sensor api lewat PIND dan membuat sirine dua nada dengan register.', projects: ['rk-130'] },
      { topic: 'mahir', title: 'Seven segment & stepper', goal: 'Menulis pola seven segment dan urutan kumparan stepper langsung ke register.', projects: ['rk-117', 'rk-118'] },
      { topic: 'mahir', title: 'SPI lewat register', goal: 'Mengirim perintah ke chip MFRC522 lewat SPCR dan SPDR, lalu membaca UID kartu tanpa pustaka.', projects: ['rk-145'] },
    ],
  },
  {
    slug: 'rpi',
    board: 'rpi4-b',
    title: 'Raspberry Pi 4',
    intro: 'Komputer mini dengan header GPIO 40 pin, diprogram dengan Python (gpiozero dan RPi.GPIO).',
    stages: [
      { topic: 'led-output', title: 'LED & output', goal: 'Menyalakan LED, PWMLED, dan mengatur urutan dengan sleep().', projects: ['rk-050', 'rk-052', 'rk-053', 'rk-055', 'rk-101', 'rk-056', 'rk-109'] },
      { topic: 'tombol-input', title: 'Tombol & input', goal: 'Membaca tombol, memakai when_pressed, dan bilangan acak.', projects: ['rk-051', 'rk-054', 'rk-069', 'rk-070', 'rk-078', 'rk-102', 'rk-103', 'rk-106', 'rk-057', 'rk-071', 'rk-104', 'rk-105'] },
      { topic: 'sensor', title: 'Sensor', goal: 'Mengukur jarak dengan HC-SR04 dan pembagi tegangan untuk GPIO 3,3V.', projects: ['rk-058', 'rk-079', 'rk-108', 'rk-110'] },
      { topic: 'motor-servo', title: 'Motor & servo', goal: 'Mengatur sudut servo dengan PWM RPi.GPIO.', projects: ['rk-059', 'rk-107'] },
      { topic: 'mahir', title: 'Sensor lingkungan & layar', goal: 'Membaca sensor api dan hujan dengan callback, lalu DS18B20 lewat 1-Wire ke layar TM1637.', projects: ['rk-132', 'rk-131'] },
      { topic: 'mahir', title: 'Modul Mahir', goal: 'Membaca DHT22 dan PIR, menampilkan di LCD I2C dengan RPLCD, dan mengatur LED RGB.', projects: ['rk-120', 'rk-119'] },
      { topic: 'mahir', title: 'RFID', goal: 'Membaca ID kartu RC522 dengan SimpleMFRC522 lewat SPI0.', projects: ['rk-144'] },
    ],
  },
];

/** Tahap dari setiap board yang termasuk satu topik. */
export function stagesOfTopic(id: TopicId): { path: BoardPath; stages: Stage[] }[] {
  return PATHS.map((path) => ({ path, stages: path.stages.filter((s) => s.topic === id) })).filter((x) => x.stages.length > 0);
}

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
