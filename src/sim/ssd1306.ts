/** Ukuran layar OLED 0.96" (SSD1306): 128 × 64 piksel, 8 halaman × 8 baris. */
export const OLED_W = 128;
export const OLED_H = 64;
const PAGES = OLED_H / 8;
/** Alamat I2C bawaan modul OLED 4 pin (SA0 = 0). */
export const OLED_ADDR = 0x3c;

/** Banyak byte argumen tiap perintah SSD1306 yang dipakai pustaka umum. */
const ARGS: Record<number, number> = {
  0x20: 1, 0x21: 2, 0x22: 2, 0x81: 1, 0x8d: 1, 0xa8: 1, 0xd3: 1, 0xd5: 1, 0xd9: 1, 0xda: 1, 0xdb: 1,
  0x26: 6, 0x27: 6, 0x29: 5, 0x2a: 5, 0xa3: 2,
};

/**
 * Pengendali SSD1306 lewat I2C. Byte pertama tiap transaksi adalah byte kontrol
 * (bit 6 = data/perintah, bit 7 = Co: hanya satu byte lalu byte kontrol lagi).
 */
export class Ssd1306 {
  readonly ram = new Uint8Array(OLED_W * PAGES);
  on = false;
  invert = false;
  contrast = 0x7f;
  /** Mode alamat: 0 horizontal, 1 vertikal, 2 halaman (bawaan setelah reset). */
  private mode = 2;
  private col = 0;
  private page = 0;
  private colStart = 0;
  private colEnd = OLED_W - 1;
  private pageStart = 0;
  private pageEnd = PAGES - 1;
  private expectControl = true;
  private singleByte = false;
  private isData = false;
  private cmd: number[] = [];

  start(): void {
    this.expectControl = true;
    this.cmd = [];
  }

  write(b: number): void {
    if (this.expectControl) {
      this.isData = (b & 0x40) !== 0;
      this.singleByte = (b & 0x80) !== 0;
      this.expectControl = false;
      return;
    }
    if (this.isData) this.data(b);
    else this.command(b);
    if (this.singleByte) this.expectControl = true;
  }

  private data(b: number): void {
    this.ram[this.page * OLED_W + this.col] = b;
    if (this.mode === 1) {
      if (this.page < this.pageEnd) this.page++;
      else {
        this.page = this.pageStart;
        this.col = this.col < this.colEnd ? this.col + 1 : this.colStart;
      }
      return;
    }
    if (this.mode === 2) {
      this.col = (this.col + 1) % OLED_W;
      return;
    }
    if (this.col < this.colEnd) this.col++;
    else {
      this.col = this.colStart;
      this.page = this.page < this.pageEnd ? this.page + 1 : this.pageStart;
    }
  }

  private command(b: number): void {
    this.cmd.push(b);
    const op = this.cmd[0];
    if (this.cmd.length <= (ARGS[op] ?? 0)) return;
    const [, a1, a2] = this.cmd;
    this.cmd = [];
    if (op === 0xae || op === 0xaf) this.on = op === 0xaf;
    else if (op === 0xa6 || op === 0xa7) this.invert = op === 0xa7;
    else if (op === 0x81) this.contrast = a1;
    else if (op === 0x20) this.mode = a1 & 3;
    else if (op === 0x21) {
      this.colStart = this.col = a1 & 0x7f;
      this.colEnd = a2 & 0x7f;
    } else if (op === 0x22) {
      this.pageStart = this.page = a1 & 7;
      this.pageEnd = a2 & 7;
    } else if (op >= 0xb0 && op <= 0xb7) this.page = op & 7;
    else if (op <= 0x0f) this.col = (this.col & 0xf0) | op;
    else if (op >= 0x10 && op <= 0x1f) this.col = ((op & 0x0f) << 4) | (this.col & 0x0f);
  }

  pixel(x: number, y: number): boolean {
    return ((this.ram[(y >> 3) * OLED_W + x] >> (y & 7)) & 1) === 1;
  }

  /** Isi RAM sebagai hex (urut halaman), untuk gambar. */
  hex(): string {
    let s = '';
    for (const b of this.ram) s += b.toString(16).padStart(2, '0');
    return s;
  }

  /** Banyak piksel menyala (sebelum invert). */
  litCount(): number {
    let n = 0;
    for (const b of this.ram) for (let v = b; v; v &= v - 1) n++;
    return n;
  }
}
