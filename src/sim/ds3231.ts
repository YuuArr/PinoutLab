/** Alamat I2C DS3231. */
export const RTC_ADDR = 0x68;
const SECONDS_PER_DAY = 86_400;

const bcd = (v: number) => ((Math.floor(v / 10) << 4) | v % 10) & 0xff;
const unbcd = (b: number) => (b >> 4) * 10 + (b & 0x0f);

/** Detik sejak 2000-01-01 00:00:00 untuk tanggal dan jam tertentu (tanpa zona waktu). */
export function secondsSince2000(y: number, mo: number, d: number, h: number, mi: number, s: number): number {
  return Math.floor((Date.UTC(y, mo - 1, d, h, mi, s) - Date.UTC(2000, 0, 1)) / 1000);
}

/** Tanggal dan jam dari detik sejak 2000. Hari: 1 = Senin … 7 = Minggu (seperti yang ditulis RTClib). */
export function fromSeconds(sec: number): { y: number; mo: number; d: number; h: number; mi: number; s: number; dow: number } {
  const dt = new Date(Date.UTC(2000, 0, 1) + sec * 1000);
  return {
    y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate(),
    h: dt.getUTCHours(), mi: dt.getUTCMinutes(), s: dt.getUTCSeconds(),
    dow: ((Math.floor(sec / SECONDS_PER_DAY) + 5) % 7) + 1,
  };
}

/** Jam lokal komputer saat ini sebagai detik sejak 2000 (modul RTC baru dianggap sudah disetel). */
export function localNowSeconds(): number {
  const d = new Date();
  return secondsSince2000(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
}

/**
 * RTC DS3231 lewat I2C: register 0x00–0x06 waktu (BCD), 0x0E kontrol, 0x0F status (bit 7 OSF),
 * 0x11–0x12 suhu. Waktu berjalan mengikuti jam simulasi.
 */
export class Ds3231 {
  private readonly regs = new Uint8Array(0x13);
  private ptr = 0;
  private first = true;
  /** Detik sejak 2000 pada saat simulasi `baseUs`. */
  private baseSec: number;
  private baseUs = 0;
  /** Tulisan register waktu yang belum diterapkan (diterapkan saat STOP). */
  private pendingTime = false;
  private nowUs = 0;

  constructor(startSec: number, private readonly tempC: () => number = () => 25) {
    this.baseSec = startSec;
    this.regs[0x0e] = 0x1c;
  }

  /** Detik sejak 2000 pada waktu simulasi t (µs). */
  seconds(t: number): number {
    return this.baseSec + Math.floor((t - this.baseUs) / 1e6);
  }

  start(t: number, read: boolean): void {
    this.nowUs = t;
    this.first = !read;
    if (read) this.latch();
  }

  /** Salin waktu berjalan ke register 0x00–0x06 sebelum dibaca. */
  private latch(): void {
    const c = fromSeconds(this.seconds(this.nowUs));
    this.regs.set([bcd(c.s), bcd(c.mi), bcd(c.h), c.dow, bcd(c.d), bcd(c.mo) | (c.y >= 2100 ? 0x80 : 0), bcd(c.y % 100)], 0);
    const q = Math.round(this.tempC() * 4);
    this.regs[0x11] = (q >> 2) & 0xff;
    this.regs[0x12] = (q & 3) << 6;
  }

  write(b: number): void {
    if (this.first) {
      this.latch();
      this.ptr = b % this.regs.length;
      this.first = false;
      return;
    }
    if (this.ptr <= 6) this.pendingTime = true;
    if (this.ptr === 0x0f) b &= 0x8f;
    this.regs[this.ptr] = b;
    this.ptr = (this.ptr + 1) % this.regs.length;
  }

  read(): number {
    const v = this.regs[this.ptr];
    this.ptr = (this.ptr + 1) % this.regs.length;
    return v;
  }

  stop(): void {
    if (!this.pendingTime) return;
    this.pendingTime = false;
    const r = this.regs;
    const h = r[2] & 0x40 ? (unbcd(r[2] & 0x1f) % 12) + (r[2] & 0x20 ? 12 : 0) : unbcd(r[2] & 0x3f);
    const y = 2000 + unbcd(r[6]) + (r[5] & 0x80 ? 100 : 0);
    this.baseSec = secondsSince2000(y, unbcd(r[5] & 0x1f), unbcd(r[4]), h, unbcd(r[1]), unbcd(r[0] & 0x7f));
    this.baseUs = this.nowUs;
  }
}
