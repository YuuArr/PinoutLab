import type { SimBus } from './bus';
import type { Clock } from './clock';
import { PinTracer, pinLabeler, type TraceLine } from './pinTrace';
import type { SimEvent } from './protocol';

/** Status komponen dikirim paling sering sekali per frame (± 30 fps). */
export const FRAME_US = 33_000;
const SERIAL_FLUSH_BYTES = 4096;

/** Mengumpulkan keluaran mesin dan mengirimnya ke UI dengan laju terbatas. */
export class Emitter {
  private isDirty = true;
  private lastEmit = Number.NEGATIVE_INFINITY;
  /** Keluaran Serial yang belum dikirim; `seq` = jumlah kejadian pin sebelum potongan ini. */
  private chunks: { seq: number; text: string }[] = [];
  private chunkLen = 0;
  private seq = 0;
  private readonly tracer: PinTracer;
  private readonly polls: (() => SimEvent | undefined)[] = [];

  constructor(
    private readonly send: (e: SimEvent) => void,
    private readonly clock: Clock,
    private readonly bus: SimBus,
  ) {
    this.tracer = new PinTracer(pinLabeler(bus));
    bus.trace = (e) => this.tracer.observe(e, ++this.seq);
  }

  /** Sumber kejadian yang diperiksa setiap kali keluaran dikirim (mis. perubahan Preferences). */
  poll(fn: () => SimEvent | undefined): void {
    this.polls.push(fn);
  }

  dirty(): void {
    this.isDirty = true;
  }

  serial(text: string): void {
    const last = this.chunks[this.chunks.length - 1];
    if (last?.seq === this.seq) last.text += text;
    else this.chunks.push({ seq: this.seq, text });
    this.chunkLen += text.length;
    if (this.chunkLen >= SERIAL_FLUSH_BYTES) this.flushSerial();
  }

  event(e: SimEvent): void {
    this.flushSerial();
    this.send(e);
  }

  /** Kirim keluaran Serial dan log pin yang tertunda, berurutan sesuai kejadiannya. */
  private flushSerial(): void {
    for (const p of this.polls) {
      const e = p();
      if (e) this.send(e);
    }
    const lines = this.tracer.flushTagged(this.clock.nowUs());
    const chunks = this.chunks;
    if (!lines.length && !chunks.length) return;
    this.chunks = [];
    this.chunkLen = 0;
    let i = 0;
    let j = 0;
    while (i < chunks.length || j < lines.length) {
      // Baris log dengan seq s terjadi sebelum potongan Serial ber-seq s.
      if (j < lines.length && (i >= chunks.length || lines[j].seq <= chunks[i].seq)) {
        const batch: TraceLine[] = [];
        while (j < lines.length && (i >= chunks.length || lines[j].seq <= chunks[i].seq)) batch.push(lines[j++]);
        this.send({ t: 'trace', lines: batch.map((l) => l.text) });
      } else {
        let text = '';
        while (i < chunks.length && (j >= lines.length || chunks[i].seq < lines[j].seq)) text += chunks[i++].text;
        this.send({ t: 'serial', text });
      }
    }
  }

  private emitState(): void {
    const t = this.clock.nowUs();
    this.isDirty = false;
    this.lastEmit = t;
    this.send({ t: 'state', ms: t / 1000, parts: this.bus.models.partStates(t) });
  }

  /** Kirim status bila sudah lewat satu frame. */
  maybeFlush(): void {
    if (this.clock.nowUs() - this.lastEmit < FRAME_US) return;
    this.flushSerial();
    if (this.needsFrame()) this.emitState();
  }

  flush(): void {
    this.flushSerial();
    if (this.needsFrame()) this.emitState();
  }

  /**
   * delay(): kirim status yang tertunda tepat setelah frame berikutnya, lalu tidur sisanya.
   * Selama ada yang bergerak sendiri (mobil), status dikirim setiap frame sepanjang jeda.
   */
  sleep(us: number): void {
    this.flushSerial();
    while (this.needsFrame()) {
      const wait = Math.max(0, this.lastEmit + FRAME_US - this.clock.nowUs());
      if (wait > us) break;
      this.clock.sleepUs(wait);
      this.emitState();
      us -= wait;
    }
    this.clock.sleepUs(us);
  }

  private needsFrame(): boolean {
    return this.isDirty || this.bus.models.animating;
  }
}
