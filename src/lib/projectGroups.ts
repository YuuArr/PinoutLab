import type { Project } from './loadProject';

/** Kelompok proyek di beranda, berdasarkan modul atau sensor yang dipakai. */
export interface ProjectGroup {
  id: string;
  title: string;
  hint: string;
}

/** Urutan = prioritas: proyek masuk ke kelompok pertama yang cocok. */
export const PROJECT_GROUPS: readonly ProjectGroup[] = [
  { id: 'mobil', title: 'Mobil robot', hint: 'Line follower, penghindar rintangan, labirin, sumo, pencapit, mobil remote' },
  { id: 'rfid', title: 'RFID & kunci pintu', hint: 'Pembaca kartu RC522, akses kartu, kunci relay' },
  { id: 'iot', title: 'IoT & dua board', hint: 'Wi-Fi, Bluetooth, Telegram, dua board' },
  { id: 'tampilan', title: 'Layar & jam', hint: 'LCD, OLED, seven segment, TM1637, RTC' },
  { id: 'lingkungan', title: 'Sensor lingkungan', hint: 'Suhu, cahaya, gerak, tanah, gas, api, hujan, air' },
  { id: 'jarak', title: 'Sensor jarak', hint: 'Ultrasonik HC-SR04' },
  { id: 'motor', title: 'Motor & relay', hint: 'Servo, motor DC, stepper, relay' },
  { id: 'analog', title: 'Potensiometer & joystick', hint: 'Masukan analog' },
  { id: 'suara', title: 'Buzzer & suara', hint: 'Buzzer, nada, alarm' },
  { id: 'tombol', title: 'Tombol & keypad', hint: 'Push button, keypad' },
  { id: 'led', title: 'LED', hint: 'LED tunggal, LED RGB, lampu' },
  { id: 'dasar', title: 'Dasar tanpa modul', hint: 'LED bawaan board dan Serial Monitor' },
];

const PART_GROUP: Record<string, string> = {
  'lcd-i2c': 'tampilan',
  'seven-seg': 'tampilan',
  oled: 'tampilan',
  tm1637: 'tampilan',
  'line-sensor-5': 'mobil',
  rc522: 'rfid',
  rtc: 'tampilan',
  dht22: 'lingkungan',
  'ldr-module': 'lingkungan',
  pir: 'lingkungan',
  'soil-moisture': 'lingkungan',
  'mq2': 'lingkungan',
  flame: 'lingkungan',
  rain: 'lingkungan',
  'water-level': 'lingkungan',
  ds18b20: 'lingkungan',
  'hc-sr04': 'jarak',
  sg90: 'motor',
  l298n: 'motor',
  'tt-motor': 'motor',
  stepper: 'motor',
  relay: 'motor',
  potentiometer: 'analog',
  joystick: 'analog',
  buzzer: 'suara',
  'button-6mm': 'tombol',
  'keypad-4x4': 'tombol',
  'led-5mm': 'led',
  'rgb-led': 'led',
};

const IOT_CODE = /\b(WiFi|BluetoothSerial|BLEDevice|UniversalTelegramBot|Telegram|WebServer)\b/;

/** Semua kelompok yang disentuh proyek (untuk tombol filter), diurutkan menurut prioritas. */
export function projectTags(p: Pick<Project, 'meta' | 'circuit' | 'sketch'>): string[] {
  const tags = new Set<string>();
  if (p.meta.second || IOT_CODE.test(p.sketch)) tags.add('iot');
  if (p.circuit.car) tags.add('mobil');
  for (const part of p.circuit.parts) {
    const g = PART_GROUP[part.type];
    if (g) tags.add(g);
  }
  if (tags.size === 0) tags.add('dasar');
  return PROJECT_GROUPS.map((g) => g.id).filter((id) => tags.has(id));
}

/** Kelompok utama proyek: yang paling tinggi prioritasnya. */
export function projectGroup(p: Pick<Project, 'meta' | 'circuit' | 'sketch'>): string {
  return projectTags(p)[0];
}

/** Proyek dikelompokkan; kelompok kosong dibuang. Urutan proyek di dalam kelompok tetap. */
export function groupProjects<T extends Pick<Project, 'meta' | 'circuit' | 'sketch'>>(projects: readonly T[]): { group: ProjectGroup; projects: T[] }[] {
  return PROJECT_GROUPS.map((group) => ({ group, projects: projects.filter((p) => projectGroup(p) === group.id) })).filter((g) => g.projects.length > 0);
}
