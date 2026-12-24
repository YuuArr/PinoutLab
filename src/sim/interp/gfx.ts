// Adafruit_GFX + Adafruit_SSD1306 untuk penerjemah: sama dengan pustaka C++ Rangkai
// (compiler/arduino-libs/Rangkai), supaya gambar hasil penerjemah dan hasil kompilasi sama.
import { FONT5X7 } from '../font5x7';

export const BLACK = 0;
export const WHITE = 1;
export const INVERSE = 2;
const div = (a: number, b: number) => Math.trunc(a / b);

/** Penyangga OLED monokrom dan operasi gambar GFX. */
export class Gfx {
  readonly buffer: Uint8Array;
  width: number;
  height: number;
  cursorX = 0;
  cursorY = 0;
  textColor = 0xffff;
  textBg = 0xffff;
  sizeX = 1;
  sizeY = 1;
  rotation = 0;
  wrap = true;
  cp437 = false;

  constructor(
    readonly W: number,
    readonly H: number,
  ) {
    this.width = W;
    this.height = H;
    this.buffer = new Uint8Array(W * ((H + 7) >> 3));
  }

  setRotation(r: number): void {
    this.rotation = r & 3;
    this.width = this.rotation & 1 ? this.H : this.W;
    this.height = this.rotation & 1 ? this.W : this.H;
  }

  pixel(x: number, y: number, color: number): void {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    if (this.rotation === 1) [x, y] = [this.W - y - 1, x];
    else if (this.rotation === 2) [x, y] = [this.W - x - 1, this.H - y - 1];
    else if (this.rotation === 3) [x, y] = [y, this.H - x - 1];
    const i = x + (y >> 3) * this.W;
    const bit = 1 << (y & 7);
    if (color === WHITE) this.buffer[i] |= bit;
    else if (color === BLACK) this.buffer[i] &= ~bit;
    else if (color === INVERSE) this.buffer[i] ^= bit;
  }

  getPixel(x: number, y: number): boolean {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return false;
    return ((this.buffer[x + (y >> 3) * this.W] >> (y & 7)) & 1) === 1;
  }

  vline(x: number, y: number, h: number, c: number): void {
    for (let i = 0; i < h; i++) this.pixel(x, y + i, c);
  }

  hline(x: number, y: number, w: number, c: number): void {
    for (let i = 0; i < w; i++) this.pixel(x + i, y, c);
  }

  fillRect(x: number, y: number, w: number, h: number, c: number): void {
    for (let i = x; i < x + w; i++) this.vline(i, y, h, c);
  }

  rect(x: number, y: number, w: number, h: number, c: number): void {
    this.hline(x, y, w, c);
    this.hline(x, y + h - 1, w, c);
    this.vline(x, y, h, c);
    this.vline(x + w - 1, y, h, c);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number): void {
    if (x0 === x1) return this.vline(x0, Math.min(y0, y1), Math.abs(y1 - y0) + 1, c);
    if (y0 === y1) return this.hline(Math.min(x0, x1), y0, Math.abs(x1 - x0) + 1, c);
    const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    if (steep) [x0, y0, x1, y1] = [y0, x0, y1, x1];
    if (x0 > x1) [x0, x1, y0, y1] = [x1, x0, y1, y0];
    const dx = x1 - x0;
    const dy = Math.abs(y1 - y0);
    const ystep = y0 < y1 ? 1 : -1;
    let err = div(dx, 2);
    for (; x0 <= x1; x0++) {
      if (steep) this.pixel(y0, x0, c);
      else this.pixel(x0, y0, c);
      err -= dy;
      if (err < 0) {
        y0 += ystep;
        err += dx;
      }
    }
  }

  circle(x0: number, y0: number, r: number, c: number): void {
    let f = 1 - r;
    let ddx = 1;
    let ddy = -2 * r;
    let x = 0;
    let y = r;
    this.pixel(x0, y0 + r, c);
    this.pixel(x0, y0 - r, c);
    this.pixel(x0 + r, y0, c);
    this.pixel(x0 - r, y0, c);
    while (x < y) {
      if (f >= 0) {
        y--;
        ddy += 2;
        f += ddy;
      }
      x++;
      ddx += 2;
      f += ddx;
      for (const [a, b] of [[x, y], [-x, y], [x, -y], [-x, -y], [y, x], [-y, x], [y, -x], [-y, -x]]) this.pixel(x0 + a, y0 + b, c);
    }
  }

  private circleHelper(x0: number, y0: number, r: number, corners: number, c: number): void {
    let f = 1 - r;
    let ddx = 1;
    let ddy = -2 * r;
    let x = 0;
    let y = r;
    while (x < y) {
      if (f >= 0) {
        y--;
        ddy += 2;
        f += ddy;
      }
      x++;
      ddx += 2;
      f += ddx;
      if (corners & 4) (this.pixel(x0 + x, y0 + y, c), this.pixel(x0 + y, y0 + x, c));
      if (corners & 2) (this.pixel(x0 + x, y0 - y, c), this.pixel(x0 + y, y0 - x, c));
      if (corners & 8) (this.pixel(x0 - y, y0 + x, c), this.pixel(x0 - x, y0 + y, c));
      if (corners & 1) (this.pixel(x0 - y, y0 - x, c), this.pixel(x0 - x, y0 - y, c));
    }
  }

  private fillCircleHelper(x0: number, y0: number, r: number, corners: number, delta: number, c: number): void {
    let f = 1 - r;
    let ddx = 1;
    let ddy = -2 * r;
    let x = 0;
    let y = r;
    let px = x;
    let py = y;
    delta++;
    while (x < y) {
      if (f >= 0) {
        y--;
        ddy += 2;
        f += ddy;
      }
      x++;
      ddx += 2;
      f += ddx;
      if (x < y + 1) {
        if (corners & 1) this.vline(x0 + x, y0 - y, 2 * y + delta, c);
        if (corners & 2) this.vline(x0 - x, y0 - y, 2 * y + delta, c);
      }
      if (y !== py) {
        if (corners & 1) this.vline(x0 + py, y0 - px, 2 * px + delta, c);
        if (corners & 2) this.vline(x0 - py, y0 - px, 2 * px + delta, c);
        py = y;
      }
      px = x;
    }
  }

  fillCircle(x0: number, y0: number, r: number, c: number): void {
    this.vline(x0, y0 - r, 2 * r + 1, c);
    this.fillCircleHelper(x0, y0, r, 3, 0, c);
  }

  roundRect(x: number, y: number, w: number, h: number, r: number, c: number): void {
    r = Math.min(r, div(Math.min(w, h), 2));
    this.hline(x + r, y, w - 2 * r, c);
    this.hline(x + r, y + h - 1, w - 2 * r, c);
    this.vline(x, y + r, h - 2 * r, c);
    this.vline(x + w - 1, y + r, h - 2 * r, c);
    this.circleHelper(x + r, y + r, r, 1, c);
    this.circleHelper(x + w - r - 1, y + r, r, 2, c);
    this.circleHelper(x + w - r - 1, y + h - r - 1, r, 4, c);
    this.circleHelper(x + r, y + h - r - 1, r, 8, c);
  }

  fillRoundRect(x: number, y: number, w: number, h: number, r: number, c: number): void {
    r = Math.min(r, div(Math.min(w, h), 2));
    this.fillRect(x + r, y, w - 2 * r, h, c);
    this.fillCircleHelper(x + w - r - 1, y + r, r, 1, h - 2 * r - 1, c);
    this.fillCircleHelper(x + r, y + r, r, 2, h - 2 * r - 1, c);
  }

  triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number): void {
    this.line(x0, y0, x1, y1, c);
    this.line(x1, y1, x2, y2, c);
    this.line(x2, y2, x0, y0, c);
  }

  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number): void {
    if (y0 > y1) [y0, y1, x0, x1] = [y1, y0, x1, x0];
    if (y1 > y2) [y2, y1, x2, x1] = [y1, y2, x1, x2];
    if (y0 > y1) [y0, y1, x0, x1] = [y1, y0, x1, x0];
    if (y0 === y2) {
      const a = Math.min(x0, x1, x2);
      const b = Math.max(x0, x1, x2);
      this.hline(a, y0, b - a + 1, c);
      return;
    }
    const [dx01, dy01, dx02, dy02, dx12, dy12] = [x1 - x0, y1 - y0, x2 - x0, y2 - y0, x2 - x1, y2 - y1];
    let sa = 0;
    let sb = 0;
    const last = y1 === y2 ? y1 : y1 - 1;
    let y = y0;
    for (; y <= last; y++) {
      let a = x0 + div(sa, dy01);
      let b = x0 + div(sb, dy02);
      sa += dx01;
      sb += dx02;
      if (a > b) [a, b] = [b, a];
      this.hline(a, y, b - a + 1, c);
    }
    sa = dx12 * (y - y1);
    sb = dx02 * (y - y0);
    for (; y <= y2; y++) {
      let a = x1 + div(sa, dy12);
      let b = x0 + div(sb, dy02);
      sa += dx12;
      sb += dx02;
      if (a > b) [a, b] = [b, a];
      this.hline(a, y, b - a + 1, c);
    }
  }

  bitmap(x: number, y: number, bits: readonly number[], w: number, h: number, c: number, bg?: number): void {
    const bw = (w + 7) >> 3;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const on = ((bits[j * bw + (i >> 3)] ?? 0) << (i & 7)) & 0x80;
        if (on) this.pixel(x + i, y + j, c);
        else if (bg !== undefined) this.pixel(x + i, y + j, bg);
      }
    }
  }

  drawChar(x: number, y: number, code: number, c: number, bg: number, sx: number, sy: number): void {
    if (x >= this.width || y >= this.height || x + 6 * sx - 1 < 0 || y + 8 * sy - 1 < 0) return;
    if (!this.cp437 && code >= 176) code++;
    code &= 0xff;
    const plot = (px: number, py: number, col: number) => {
      if (sx === 1 && sy === 1) this.pixel(x + px, y + py, col);
      else this.fillRect(x + px * sx, y + py * sy, sx, sy, col);
    };
    for (let i = 0; i < 5; i++) {
      let line = FONT5X7[code * 5 + i];
      for (let j = 0; j < 8; j++, line >>= 1) {
        if (line & 1) plot(i, j, c);
        else if (bg !== c) plot(i, j, bg);
      }
    }
    if (bg !== c) for (let j = 0; j < 8; j++) plot(5, j, bg);
  }

  writeChar(code: number): void {
    if (code === 10) {
      this.cursorX = 0;
      this.cursorY += this.sizeY * 8;
      return;
    }
    if (code === 13) return;
    if (this.wrap && this.cursorX + this.sizeX * 6 > this.width) {
      this.cursorX = 0;
      this.cursorY += this.sizeY * 8;
    }
    this.drawChar(this.cursorX, this.cursorY, code, this.textColor, this.textBg, this.sizeX, this.sizeY);
    this.cursorX += this.sizeX * 6;
  }

  /** Kotak pembatas teks: [x1, y1, w, h] seperti getTextBounds(). */
  textBounds(text: string, x: number, y: number): [number, number, number, number] {
    let minx = this.width;
    let miny = this.height;
    let maxx = -1;
    let maxy = -1;
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      if (code === 10) {
        x = 0;
        y += this.sizeY * 8;
        continue;
      }
      if (code === 13) continue;
      if (this.wrap && x + this.sizeX * 6 > this.width) {
        x = 0;
        y += this.sizeY * 8;
      }
      maxx = Math.max(maxx, x + this.sizeX * 6 - 1);
      maxy = Math.max(maxy, y + this.sizeY * 8 - 1);
      minx = Math.min(minx, x);
      miny = Math.min(miny, y);
      x += this.sizeX * 6;
    }
    return maxx >= minx ? [minx, miny, maxx - minx + 1, maxy - miny + 1] : [x, y, 0, 0];
  }
}
