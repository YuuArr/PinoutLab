import type { ByteStream, HttpIn, InputChannel, TelegramIn } from './inputs';

/** Jumlah part maksimum yang punya masukan (tombol/slider) per rangkaian. */
const MAX_PARTS = 64;
const RING = { serial: 4096, serial2: 4096, bt: 4096, tg: 16384, http: 16384 } as const;
type Ring = keyof typeof RING;
/** Antrean berisi satu JSON per baris. */
type JsonRing = 'tg' | 'http';
const HEAD: Record<Ring, number> = { serial: 0, bt: 2, tg: 4, serial2: 6, http: 8 };
const PRESSED_AT = 10;
const CTRL_INTS = PRESSED_AT + MAX_PARTS;
const VALUES_AT = CTRL_INTS * 4;
const DATA_AT = VALUES_AT + MAX_PARTS * 8;
const OFFSET: Record<Ring, number> = {
  serial: DATA_AT,
  bt: DATA_AT + RING.serial,
  tg: DATA_AT + RING.serial + RING.bt,
  serial2: DATA_AT + RING.serial + RING.bt + RING.tg,
  http: DATA_AT + RING.serial + RING.bt + RING.tg + RING.serial2,
};
const TOTAL = OFFSET.http + RING.http;
const NEWLINE = 10;

export function createInputBuffer(): SharedArrayBuffer {
  const sab = new SharedArrayBuffer(TOTAL);
  new Float64Array(sab, VALUES_AT, MAX_PARTS).fill(Number.NaN);
  return sab;
}

/**
 * Masukan bersama antara UI (penulis) dan worker simulasi (pembaca).
 * Ring buffer satu-penulis-satu-pembaca: head milik UI, tail milik worker.
 */
export class SharedInputs implements InputChannel {
  private readonly ctrl: Int32Array;
  private readonly values: Float64Array;
  private readonly bytes: Uint8Array;
  private readonly index: Map<string, number>;
  private readonly encoder = new TextEncoder();
  private readonly decoder = new TextDecoder();

  constructor(
    sab: SharedArrayBuffer,
    partIds: readonly string[],
  ) {
    this.ctrl = new Int32Array(sab, 0, CTRL_INTS);
    this.values = new Float64Array(sab, VALUES_AT, MAX_PARTS);
    this.bytes = new Uint8Array(sab);
    this.index = new Map(partIds.slice(0, MAX_PARTS).map((id, i) => [id, i]));
  }

  private used(r: Ring): number {
    const head = Atomics.load(this.ctrl, HEAD[r]);
    const tail = Atomics.load(this.ctrl, HEAD[r] + 1);
    return (head - tail + RING[r]) % RING[r];
  }

  private write(r: Ring, data: Uint8Array): boolean {
    if (data.length >= RING[r] - this.used(r)) return false;
    let head = Atomics.load(this.ctrl, HEAD[r]);
    for (const b of data) {
      this.bytes[OFFSET[r] + head] = b;
      head = (head + 1) % RING[r];
    }
    Atomics.store(this.ctrl, HEAD[r], head);
    return true;
  }

  private byteAt(r: Ring, k: number): number {
    const tail = Atomics.load(this.ctrl, HEAD[r] + 1);
    return this.bytes[OFFSET[r] + ((tail + k) % RING[r])];
  }

  private skip(r: Ring, n: number): void {
    const tail = Atomics.load(this.ctrl, HEAD[r] + 1);
    Atomics.store(this.ctrl, HEAD[r] + 1, (tail + n) % RING[r]);
  }

  // ---- sisi UI
  push(stream: ByteStream, text: string): boolean {
    return this.write(stream, this.encoder.encode(text));
  }
  pushTelegram(m: TelegramIn): boolean {
    return this.write('tg', this.encoder.encode(`${JSON.stringify(m)}\n`));
  }
  pushHttp(r: HttpIn): boolean {
    return this.write('http', this.encoder.encode(`${JSON.stringify(r)}\n`));
  }
  setPressed(partId: string, down: boolean): void {
    const i = this.index.get(partId);
    if (i !== undefined) Atomics.store(this.ctrl, PRESSED_AT + i, down ? 1 : 0);
  }
  setValue(partId: string, v: number): void {
    const i = this.index.get(partId);
    if (i !== undefined) this.values[i] = v;
  }

  // ---- sisi worker
  available(stream: ByteStream): number {
    return this.used(stream);
  }
  read(stream: ByteStream): number {
    if (!this.used(stream)) return -1;
    const b = this.byteAt(stream, 0);
    this.skip(stream, 1);
    return b;
  }
  private jsonCount(r: JsonRing): number {
    let n = 0;
    const used = this.used(r);
    for (let k = 0; k < used; k++) if (this.byteAt(r, k) === NEWLINE) n++;
    return n;
  }
  private jsonLength(r: JsonRing): number {
    const used = this.used(r);
    for (let k = 0; k < used; k++) if (this.byteAt(r, k) === NEWLINE) return k;
    return -1;
  }
  private jsonPeek(r: JsonRing): unknown {
    const len = this.jsonLength(r);
    if (len < 0) return undefined;
    const raw = new Uint8Array(len);
    for (let k = 0; k < len; k++) raw[k] = this.byteAt(r, k);
    return JSON.parse(this.decoder.decode(raw));
  }
  private jsonPop(r: JsonRing): void {
    const len = this.jsonLength(r);
    if (len >= 0) this.skip(r, len + 1);
  }
  telegramCount(): number {
    return this.jsonCount('tg');
  }
  telegramPeek(): TelegramIn | undefined {
    return this.jsonPeek('tg') as TelegramIn | undefined;
  }
  telegramPop(): void {
    this.jsonPop('tg');
  }
  httpCount(): number {
    return this.jsonCount('http');
  }
  httpPeek(): HttpIn | undefined {
    return this.jsonPeek('http') as HttpIn | undefined;
  }
  httpPop(): void {
    this.jsonPop('http');
  }
  pressed(): ReadonlySet<string> {
    const s = new Set<string>();
    this.index.forEach((i, id) => {
      if (Atomics.load(this.ctrl, PRESSED_AT + i)) s.add(id);
    });
    return s;
  }
  value(partId: string): number | undefined {
    const i = this.index.get(partId);
    if (i === undefined) return undefined;
    const v = this.values[i];
    return Number.isNaN(v) ? undefined : v;
  }
}
