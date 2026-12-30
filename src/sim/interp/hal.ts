// Lapisan perangkat keras untuk penerjemah: pin, waktu, Serial, Bluetooth, WiFi, Telegram, register AVR.
// Perilakunya mengikuti SDK ESP32 tiruan (esp32/runtime.ts) dan core Arduino AVR.
import { PrefStore, type PrefData } from '../prefs';
import { ESP32_INPUT_ONLY, atmegaPinId, esp32PinId, unoPinId } from '../boardPins';
import type { CompileBoard } from '../boards';
import type { SimBus } from '../bus';
import type { Clock } from '../clock';
import { Emitter } from '../emitter';
import type { ByteStream, InputChannel, TelegramIn } from '../inputs';
import type { SimEvent } from '../protocol';
import { Halt } from './errors';
import { AP_IP, STA_IP, WebHost } from '../webServer';

export interface InterpHost {
  clock: Clock;
  inputs: InputChannel;
  bus: SimBus;
  emit: (e: SimEvent) => void;
  /** Isi Preferences dari run sebelumnya. */
  prefs?: PrefData;
}

export type AvrPort = 'B' | 'C' | 'D';
type Mode = 'input' | 'output' | 'pullup' | 'pulldown';

/** Nilai konstanta mode pin seperti di Arduino.h board masing-masing. */
export const PIN_MODES: Record<CompileBoard, Record<string, number>> = {
  esp32: { INPUT: 0x01, OUTPUT: 0x03, INPUT_PULLUP: 0x05, INPUT_PULLDOWN: 0x09 },
  uno: { INPUT: 0x0, OUTPUT: 0x1, INPUT_PULLUP: 0x2 },
  atmega328p: {},
};

const WL_CONNECTED = 3;
const WL_DISCONNECTED = 6;
const WIFI_CONNECT_US = 1_500_000;
const TELEGRAM_SEND_US = 150_000;
const TELEGRAM_POLL_US = 50_000;
/** SPI 4 MHz: ± 2 µs per byte. */
const SPI_BYTE_US = 2;
const I2C_BYTE_US = 90;
const DHT_READ_US = 5000;
/** Pencarian ROM 1-Wire (64 × 3 slot ± 70 µs). */
const DS_SEARCH_US = 13_000;
/** analogWrite Uno: pin PWM dan frekuensinya. */
const UNO_PWM: Record<number, number> = { 3: 490.2, 5: 976.5, 6: 976.5, 9: 490.2, 10: 490.2, 11: 490.2 };

export class Hal {
  readonly out: Emitter;
  private readonly warned = new Set<string>();
  private readonly peeked: Record<ByteStream, number | undefined> = { serial: undefined, serial2: undefined, bt: undefined };
  private wifi?: { ssid: string; at: number; announced: boolean; ap?: boolean };
  /** Web server ESP32 (WebServer.h). */
  readonly web: WebHost;
  /** Memori tetap ESP32 (Preferences.h). */
  readonly prefs: PrefStore;
  private readonly toneStops = new Map<number, number>();
  /** Isi latch PORT per pin Arduino (AVR). */
  private readonly latch = new Map<number, number>();
  private readonly ddr: Record<AvrPort, number> = { B: 0, C: 0, D: 0 };
  private readonly port: Record<AvrPort, number> = { B: 0, C: 0, D: 0 };
  /** Batas waktu (µs) untuk tes; Halt dilempar saat terlewati. */
  deadline = Number.POSITIVE_INFINITY;
  private readonly modes: Record<number, Mode>;

  constructor(
    readonly board: CompileBoard,
    readonly host: InterpHost,
  ) {
    host.bus.inputs = host.inputs;
    this.out = new Emitter(host.emit, host.clock, host.bus);
    this.web = new WebHost(host.inputs, (e) => this.out.event(e), () => this.online());
    this.prefs = new PrefStore(host.prefs, (message) => this.warnOnce(`prefs:${message}`, message));
    this.out.poll(() => this.prefs.takeChange());
    const m = PIN_MODES[board];
    this.modes = Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k === 'OUTPUT' ? 'output' : k === 'INPUT_PULLUP' ? 'pullup' : k === 'INPUT_PULLDOWN' ? 'pulldown' : 'input']));
  }

  get bus(): SimBus {
    return this.host.bus;
  }

  warnOnce(key: string, message: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    this.out.event({ t: 'warn', message });
  }

  now(): number {
    this.host.clock.tick();
    const t = this.host.clock.nowUs();
    if (this.toneStops.size) this.serviceTones(t);
    return t;
  }

  /** Dipanggil berkala saat kode berputar tanpa delay. */
  periodic(): void {
    this.host.clock.tick();
    if (this.host.clock.nowUs() >= this.deadline) throw new Halt();
    this.out.maybeFlush();
  }

  sleepUs(us: number): void {
    if (!(us > 0)) {
      this.periodic();
      return;
    }
    let left = us;
    while (left > 0) {
      const t = this.host.clock.nowUs();
      if (t >= this.deadline) throw new Halt();
      let step = Math.min(left, this.deadline - t);
      for (const at of this.toneStops.values()) if (at > t && at - t < step) step = at - t;
      this.out.sleep(step);
      left -= step;
      if (this.toneStops.size) this.serviceTones(this.host.clock.nowUs());
    }
    if (this.host.clock.nowUs() >= this.deadline) throw new Halt();
  }

  private serviceTones(t: number): void {
    for (const [pin, at] of [...this.toneStops]) {
      if (at > t) continue;
      this.toneStops.delete(pin);
      this.tone(pin, 0);
    }
  }

  // ---------- pin ----------

  /** Nomor pin di kode → id pin board; peringatan sekali bila tidak ada. */
  pinId(pin: number): string | undefined {
    if (this.board === 'esp32') {
      const id = esp32PinId(pin);
      if (!id) this.warnOnce(`gpio${pin}`, `GPIO${pin} tidak tersedia di header ESP32 DevKit V1, jadi perintah untuk pin ini diabaikan.`);
      return id;
    }
    const id = unoPinId(pin);
    if (!id) this.warnOnce(`pin${pin}`, `Pin ${pin} tidak ada di Arduino Uno (0–13 dan A0–A5), jadi perintah untuk pin ini diabaikan.`);
    return id;
  }

  private inputOnly(pin: number): boolean {
    return this.board === 'esp32' && ESP32_INPUT_ONLY.has(pin);
  }

  pinMode(pin: number, mode: number): void {
    const id = this.pinId(pin);
    const m = this.modes[mode] ?? 'input';
    if (!id) return;
    if (this.inputOnly(pin) && m !== 'input') {
      this.warnOnce(`io${pin}`, `GPIO${pin} hanya bisa input (tanpa pull-up/pull-down), jadi tidak bisa dipakai sebagai OUTPUT. Pindahkan ke pin lain.`);
      return;
    }
    const t = this.now();
    if (this.board !== 'esp32') {
      // AVR: mode INPUT/INPUT_PULLUP juga mengatur latch PORT; OUTPUT langsung mengeluarkan isi latch.
      if (m !== 'output') this.latch.set(pin, m === 'pullup' ? 1 : 0);
      this.bus.setMode(id, m, t);
      if (m === 'output') this.bus.write(id, this.latch.get(pin) ? 1 : 0, t);
    } else this.bus.setMode(id, m, t);
    this.out.dirty();
  }

  digitalWrite(pin: number, v: number): void {
    const id = this.pinId(pin);
    if (!id || this.inputOnly(pin)) return;
    const level = v ? 1 : 0;
    const t = this.now();
    if (this.board !== 'esp32') {
      this.latch.set(pin, level);
      const mode = this.bus.pins.get(id)?.mode;
      // Di AVR, menulis ke pin masukan hanya menyalakan/mematikan pull-up.
      if (mode !== 'output') {
        if (mode || level) this.bus.setMode(id, level ? 'pullup' : 'input', t);
        this.out.dirty();
        return;
      }
    }
    this.bus.write(id, level, t);
    this.out.dirty();
  }

  digitalRead(pin: number): number {
    const id = this.pinId(pin);
    return id ? this.bus.read(id, this.now()) : 0;
  }

  analogRead(pin: number): number {
    if (this.board === 'esp32') {
      const id = this.pinId(pin);
      if (!id) return 0;
      return Math.round(Math.max(0, Math.min(1, this.bus.volts(id, this.now()) / 3.3)) * 4095);
    }
    const ch = pin >= 14 ? pin - 14 : pin;
    const id = ch >= 0 && ch <= 5 ? unoPinId(14 + ch) : undefined;
    if (!id) {
      this.warnOnce(`adc${pin}`, `analogRead(${pin}): Arduino Uno hanya punya A0–A5.`);
      return 0;
    }
    const v = Math.min(5, this.bus.volts(id, this.now()));
    return Math.min(Math.max(Math.floor((v / 5) * 1024), 0), 1023);
  }

  analogWrite(pin: number, v: number): void {
    if (this.board === 'esp32') {
      this.pwm(pin, 1000, Math.max(0, Math.min(255, v)) / 255);
      return;
    }
    const id = this.pinId(pin);
    if (!id) return;
    const t = this.now();
    this.bus.setMode(id, 'output', t);
    const freq = UNO_PWM[pin];
    if (v <= 0 || !freq) this.bus.write(id, !freq && v >= 128 ? 1 : 0, t);
    else if (v >= 255) this.bus.write(id, 1, t);
    else this.bus.setPwm(id, freq, v / 255, t);
    this.out.dirty();
  }

  pwm(pin: number, freq: number, duty: number): void {
    const id = this.pinId(pin);
    if (!id || this.inputOnly(pin)) return;
    this.bus.setPwm(id, freq, duty, this.now());
    this.out.dirty();
  }

  tone(pin: number, freq: number, durationMs = 0): void {
    const id = this.pinId(pin);
    if (!id) return;
    this.bus.setTone(id, freq, this.now());
    this.out.dirty();
    if (!durationMs || !freq) {
      this.toneStops.delete(pin);
      return;
    }
    // ESP32 tiruan: tone() menunggu sampai selesai; Uno: tone() langsung kembali, berhenti sendiri.
    if (this.board === 'esp32') {
      this.sleepUs(durationMs * 1000);
      this.tone(pin, 0);
    } else this.toneStops.set(pin, this.host.clock.nowUs() + durationMs * 1000);
  }

  pulseIn(pin: number, level: number, timeoutUs: number): number {
    const id = this.pinId(pin);
    if (!id) return 0;
    const r = this.bus.pulseIn(id, level ? 1 : 0, timeoutUs, this.now());
    this.sleepUs(r.wait);
    return r.width;
  }

  // ---------- Serial dan Bluetooth ----------

  write(stream: ByteStream, text: string): void {
    if (stream === 'serial') this.out.serial(text);
    else if (stream === 'serial2') this.out.event({ t: 'uart2', text });
    else this.out.event({ t: 'bt', text });
  }

  available(stream: ByteStream): number {
    this.periodic();
    return this.host.inputs.available(stream) + (this.peeked[stream] === undefined ? 0 : 1);
  }

  read(stream: ByteStream): number {
    const p = this.peeked[stream];
    if (p !== undefined) {
      this.peeked[stream] = undefined;
      return p;
    }
    return this.host.inputs.read(stream);
  }

  peek(stream: ByteStream): number {
    if (this.peeked[stream] === undefined) {
      const c = this.host.inputs.read(stream);
      if (c < 0) return -1;
      this.peeked[stream] = c;
    }
    return this.peeked[stream]!;
  }

  // ---------- I2C dan DHT ----------

  /** Pin SDA/SCL bawaan board. */
  private i2cPins(): [string, string] {
    return this.board === 'esp32' ? ['R-D21', 'R-D22'] : ['A4', 'A5'];
  }

  /** Satu transaksi tulis I2C; false bila alamat tidak menjawab. */
  i2cWrite(addr: number, bytes: readonly number[]): boolean {
    this.sleepUs((bytes.length + 1) * I2C_BYTE_US);
    const [sda, scl] = this.i2cPins();
    const dev = this.bus.models.devices;
    if (!dev.i2cConnect(addr, sda, scl, this.now())) {
      this.warnOnce(`i2c${addr}`, `Tidak ada perangkat I2C yang menjawab di alamat 0x${addr.toString(16)}. Periksa kabel SDA/SCL, catu modul, dan alamatnya.`);
      return false;
    }
    for (const b of bytes) dev.i2cWrite(b & 0xff);
    dev.i2cStop();
    this.out.dirty();
    return true;
  }

  /** Satu transaksi baca I2C; undefined bila alamat tidak menjawab. */
  i2cRead(addr: number, n: number): number[] | undefined {
    this.sleepUs((n + 1) * I2C_BYTE_US);
    const [sda, scl] = this.i2cPins();
    const dev = this.bus.models.devices;
    if (!dev.i2cConnect(addr, sda, scl, this.now(), true)) {
      this.warnOnce(`i2c${addr}`, `Tidak ada perangkat I2C yang menjawab di alamat 0x${addr.toString(16)}. Periksa kabel SDA/SCL, catu modul, dan alamatnya.`);
      return undefined;
    }
    const out = Array.from({ length: n }, () => dev.i2cRead());
    dev.i2cStop();
    return out;
  }

  /** Satu byte SPI perangkat keras (Uno D13/D11/D12, ESP32 GPIO18/23/19); 0 bila tidak ada pembaca yang dipilih. */
  spiTransfer(byte: number): number {
    this.sleepUs(SPI_BYTE_US);
    const [sck, mosi, miso] = this.board === 'esp32' ? ['R-D18', 'R-D23', 'R-D19'] : ['D13', 'D11', 'D12'];
    const dev = this.bus.models.devices;
    const v = dev.spiTransfer(byte, sck, mosi, miso, this.now());
    const w = dev.takeRfidWarning();
    if (w) this.warnOnce(`spi:${w}`, w);
    return v;
  }

  /** DS18B20: field 0 = jumlah probe di pin, 1 = suhu °C (NaN bila tidak menjawab). */
  ds18b20(pin: number, field: 0 | 1): number {
    const id = this.pinId(pin);
    if (!id) return field === 0 ? 0 : Number.NaN;
    if (field === 0) {
      this.sleepUs(DS_SEARCH_US);
      return this.bus.models.devices.countDs18b20(id, this.now());
    }
    return this.bus.models.devices.readDs18b20(id, this.now()) ?? Number.NaN;
  }

  /** DHT: field 0 = suhu °C, 1 = kelembapan %. NaN bila sensor tidak menjawab. */
  dhtRead(pin: number, field: 0 | 1): number {
    const id = this.pinId(pin);
    this.sleepUs(DHT_READ_US);
    const r = id ? this.bus.models.devices.readDht(id, this.now()) : undefined;
    if (!r) return Number.NaN;
    return field === 0 ? r.tempC : r.humidity;
  }

  btBegin(name: string): void {
    this.out.event({ t: 'bt-begin', name });
  }

  // ---------- WiFi dan Telegram ----------

  wifiBegin(ssid: string): void {
    this.wifi = { ssid, at: this.now() + WIFI_CONNECT_US, announced: false };
    this.out.event({ t: 'wifi', ssid, connected: false });
  }

  wifiStatus(): number {
    if (!this.wifi || this.now() < this.wifi.at) return WL_DISCONNECTED;
    if (!this.wifi.announced) {
      this.wifi.announced = true;
      this.out.event({ t: 'wifi', ssid: this.wifi.ssid, connected: true });
    }
    return WL_CONNECTED;
  }

  /** WiFi.softAP(): ESP32 membuat jaringan sendiri, langsung siap. */
  wifiAp(ssid: string): void {
    this.wifi = { ssid, at: this.now(), announced: true, ap: true };
    this.out.event({ t: 'wifi', ssid, connected: true });
  }

  wifiIp(ap: boolean): string {
    return ap || this.wifi?.ap ? AP_IP : STA_IP;
  }

  wifiSsid(): string {
    return this.wifi?.ssid ?? '';
  }

  private online(): boolean {
    return !!this.wifi && this.now() >= this.wifi.at;
  }

  tgSend(chat: string, text: string): boolean {
    if (!this.online()) {
      this.warnOnce('tg-offline', 'Pesan Telegram tidak terkirim karena WiFi belum tersambung.');
      return false;
    }
    this.out.event({ t: 'telegram', chat, text });
    this.sleepUs(TELEGRAM_SEND_US);
    return true;
  }

  /** getUpdates(): ambil pesan yang menunggu (paling banyak `max`). */
  tgUpdates(max: number): TelegramIn[] {
    const got: TelegramIn[] = [];
    while (got.length < max && this.online() && this.host.inputs.telegramCount() > 0) {
      const m = this.host.inputs.telegramPeek();
      if (!m) break;
      got.push(m);
      this.host.inputs.telegramPop();
    }
    this.sleepUs(TELEGRAM_POLL_US);
    return got;
  }

  // ---------- register AVR (DDRx, PORTx, PINx) ----------

  private avrPin(port: AvrPort, bit: number): string | undefined {
    if (this.board === 'atmega328p') return atmegaPinId(port, bit);
    if (port === 'D') return unoPinId(bit);
    if (port === 'B') return bit <= 5 ? unoPinId(8 + bit) : undefined;
    return bit <= 5 ? unoPinId(14 + bit) : undefined;
  }

  regRead(port: AvrPort, reg: 'DDR' | 'PORT' | 'PIN'): number {
    if (reg === 'DDR') return this.ddr[port];
    if (reg === 'PORT') return this.port[port];
    const t = this.now();
    let v = 0;
    for (let bit = 0; bit < 8; bit++) {
      const id = this.avrPin(port, bit);
      if (!id) continue;
      const level = (this.ddr[port] >> bit) & 1 ? (this.port[port] >> bit) & 1 : this.bus.read(id, t);
      v |= level << bit;
    }
    return v;
  }

  regWrite(port: AvrPort, reg: 'DDR' | 'PORT' | 'PIN', value: number): void {
    const v = value & 0xff;
    if (reg === 'DDR') this.ddr[port] = v;
    else if (reg === 'PORT') this.port[port] = v;
    else this.port[port] ^= v; // menulis 1 ke PINx membalik PORTx, seperti ATmega328P
    const t = this.now();
    for (let bit = 0; bit < 8; bit++) {
      const id = this.avrPin(port, bit);
      if (!id) continue;
      const isOut = (this.ddr[port] >> bit) & 1;
      const level = ((this.port[port] >> bit) & 1) as 0 | 1;
      const cur = this.bus.pins.get(id);
      if (isOut) {
        if (cur?.mode !== 'output' || cur.level !== level || cur.pwm) {
          if (cur?.mode !== 'output') this.bus.setMode(id, 'output', t);
          this.bus.write(id, level, t);
          this.out.dirty();
        }
      } else {
        const mode = level ? 'pullup' : 'input';
        if (cur?.mode !== mode && (cur || mode === 'pullup')) {
          this.bus.setMode(id, mode, t);
          this.out.dirty();
        }
      }
    }
  }

  /** ATmega lepas butuh 5V di VCC (pin 7) dan GND di pin 8. */
  powered(): boolean {
    if (this.board !== 'atmega328p') return true;
    const t = this.host.clock.nowUs();
    const lv = this.bus.levels(t);
    const n = this.bus.netlist();
    return lv.get(n.netOf(this.bus.ref('P7')))?.level === 1 && lv.get(n.netOf(this.bus.ref('P8')))?.level === 0;
  }
}
