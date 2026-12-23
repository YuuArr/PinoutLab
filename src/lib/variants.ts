/**
 * Menautkan "Proyek ini untuk board lain" ke proyek yang benar-benar ada.
 * Judul yang memuat kode "(RK-xxx)" ditautkan otomatis; sisanya lewat tabel di bawah,
 * dengan judul yang disesuaikan supaya cocok dengan isi proyek tujuannya.
 */
export interface ResolvedVariant {
  title: string;
  href: string;
}

const MANUAL: Record<string, ResolvedVariant> = {
  'RK-012|ESP32 + notifikasi Telegram': { title: 'ESP32: alarm jarak ke Telegram (RK-034)', href: '/proyek/rk-034/' },
  'RK-012|ATmega328P (register)': { title: 'ATmega328P: pintu servo dengan tombol (RK-065)', href: '/proyek/rk-065/' },
  'RK-012|Raspberry Pi (Python)': { title: 'Raspberry Pi: servo dengan RPi.GPIO (RK-059)', href: '/proyek/rk-059/' },
  'RK-013|ESP32 dengan ledcWrite': { title: 'ESP32: dimmer lampu Bluetooth (RK-068)', href: '/proyek/rk-068/' },
  'RK-014|ESP32: lampu penyeberangan': { title: 'ESP32: lampu penyeberangan (RK-033)', href: '/proyek/rk-033/' },
  'RK-015|ESP32 dengan lima pin GPIO': { title: 'ATmega328P: lampu berjalan dengan geser bit (RK-042)', href: '/proyek/rk-042/' },
  'RK-016|ESP32: tombol dan LED': { title: 'ESP32: LED dan tombol (RK-030)', href: '/proyek/rk-030/' },
  'RK-017|ESP32 lewat Bluetooth': { title: 'Raspberry Pi: pengirim kode Morse (RK-056)', href: '/proyek/rk-056/' },
  'RK-018|ESP32 dengan pembagi tegangan': { title: 'ESP32: alarm jarak ke Telegram (RK-034)', href: '/proyek/rk-034/' },
  'RK-019|ESP32 dengan ESP32Servo': { title: 'ESP32: servo dan potensiometer (RK-037)', href: '/proyek/rk-037/' },
  'RK-020|ESP32 dengan ADC 12-bit': { title: 'ESP32: servo dan potensiometer, ADC 12-bit (RK-037)', href: '/proyek/rk-037/' },
  'RK-021|ESP32 dengan notifikasi Telegram': { title: 'ATmega328P: kunci kombinasi dua tombol (RK-061)', href: '/proyek/rk-061/' },
  'RK-022|ESP32 dengan Bluetooth': { title: 'ESP32: kipas Bluetooth (RK-036)', href: '/proyek/rk-036/' },
  'RK-023|ESP32 lewat Bluetooth': { title: 'ESP32: lampu Bluetooth (RK-035)', href: '/proyek/rk-035/' },
  'RK-024|ESP32 dengan skor di Telegram': { title: 'Raspberry Pi: uji refleks (RK-069)', href: '/proyek/rk-069/' },
  'RK-030|Arduino Uno': { title: 'Arduino Uno: tombol saklar (RK-016)', href: '/proyek/rk-016/' },
  'RK-031|Kecepatan dengan PWM di ENA/ENB': { title: 'Arduino Uno: pengatur kecepatan motor (RK-022)', href: '/proyek/rk-022/' },
  'RK-032|Arduino Uno dengan analogWrite': { title: 'Arduino Uno: dimmer LED dengan analogWrite (RK-013)', href: '/proyek/rk-013/' },
  'RK-033|Arduino Uno': { title: 'Arduino Uno: lampu lalu lintas (RK-014)', href: '/proyek/rk-014/' },
  'RK-035|Arduino Uno lewat Serial Monitor': { title: 'Arduino Uno: LED lewat Serial Monitor (RK-023)', href: '/proyek/rk-023/' },
  'RK-036|Arduino Uno dengan potensiometer': { title: 'Arduino Uno: pengatur kecepatan motor (RK-022)', href: '/proyek/rk-022/' },
  'RK-037|Arduino Uno dengan Servo.h': { title: 'Arduino Uno: servo ikut potensiometer (RK-019)', href: '/proyek/rk-019/' },
  'RK-038|Tambah sensor HC-SR04': { title: 'ESP32: alarm jarak ke Telegram (RK-034)', href: '/proyek/rk-034/' },
  'RK-039|Arduino Uno tanpa pembagi': { title: 'Arduino Uno: indikator jarak tiga LED (RK-027)', href: '/proyek/rk-027/' },
};

const CODE = /\(RK-(\d{3})\)/;

/** Tautan untuk satu varian, atau undefined bila belum ada proyeknya. */
export function resolveVariant(projectCode: string, v: { title: string; href: string }): ResolvedVariant | undefined {
  if (v.href !== '#') return v;
  const manual = MANUAL[`${projectCode}|${v.title}`];
  if (manual) return manual;
  const m = CODE.exec(v.title);
  return m ? { title: v.title, href: `/proyek/rk-${m[1]}/` } : undefined;
}

/** Semua varian yang tertaut, tanpa tujuan ganda. */
export function resolveVariants(projectCode: string, variants: { title: string; href: string }[]): ResolvedVariant[] {
  const seen = new Set<string>();
  const out: ResolvedVariant[] = [];
  for (const v of variants) {
    const r = resolveVariant(projectCode, v);
    if (!r || seen.has(r.href)) continue;
    seen.add(r.href);
    out.push(r);
  }
  return out;
}
