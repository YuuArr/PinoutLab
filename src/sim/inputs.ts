/** serial = Serial/RX board (Serial Monitor atau board lain), serial2 = Serial2 ESP32 (RX2), bt = HP virtual. */
export type ByteStream = 'serial' | 'serial2' | 'bt';

export interface TelegramIn {
  text: string;
  chat: string;
  from: string;
}

/** Permintaan HTTP dari browser HP virtual ke web server di board. */
export interface HttpIn {
  id: number;
  method: 'GET' | 'POST';
  /** Path tanpa query, mis. "/led". */
  path: string;
  /** Argumen yang sudah didekode dari query dan formulir; badan non-formulir sebagai "plain". */
  args: [string, string][];
}

/** Masukan dari UI ke mesin yang sedang berjalan (Serial Monitor, HP virtual, Telegram, tombol, slider). */
export interface InputChannel {
  available(stream: ByteStream): number;
  read(stream: ByteStream): number;
  telegramCount(): number;
  telegramPeek(): TelegramIn | undefined;
  telegramPop(): void;
  httpCount(): number;
  httpPeek(): HttpIn | undefined;
  httpPop(): void;
  pressed(): ReadonlySet<string>;
  /** Nilai slider per part: jarak cm (HC-SR04), posisi 0..1 (potensiometer). */
  value(partId: string): number | undefined;
}

/** Masukan di memori, untuk tes dan mesin yang berjalan di thread yang sama. */
export class MemoryInputs implements InputChannel {
  private readonly bytes: Record<ByteStream, number[]> = { serial: [], serial2: [], bt: [] };
  private readonly tg: TelegramIn[] = [];
  private readonly http: HttpIn[] = [];
  private readonly down = new Set<string>();
  private readonly values = new Map<string, number>();

  push(stream: ByteStream, text: string): void {
    this.bytes[stream].push(...new TextEncoder().encode(text));
  }
  pushTelegram(m: TelegramIn): void {
    this.tg.push(m);
  }
  pushHttp(r: HttpIn): void {
    this.http.push(r);
  }
  setPressed(partId: string, pressed: boolean): void {
    if (pressed) this.down.add(partId);
    else this.down.delete(partId);
  }
  setValue(partId: string, v: number): void {
    this.values.set(partId, v);
  }

  available(stream: ByteStream): number {
    return this.bytes[stream].length;
  }
  read(stream: ByteStream): number {
    return this.bytes[stream].shift() ?? -1;
  }
  telegramCount(): number {
    return this.tg.length;
  }
  telegramPeek(): TelegramIn | undefined {
    return this.tg[0];
  }
  telegramPop(): void {
    this.tg.shift();
  }
  httpCount(): number {
    return this.http.length;
  }
  httpPeek(): HttpIn | undefined {
    return this.http[0];
  }
  httpPop(): void {
    this.http.shift();
  }
  pressed(): ReadonlySet<string> {
    return this.down;
  }
  value(partId: string): number | undefined {
    return this.values.get(partId);
  }
}
