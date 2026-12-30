import { PrefStore, type PrefData, type PrefType } from '../prefs';

/** Nomor jenis nilai di Preferences.h (rk_pref_put_num). */
const PREF_TYPES = ['int', 'uint', 'float', 'bool'] as const satisfies readonly PrefType[];
import { AP_IP, STA_IP, WebHost, type RouteMethod } from '../webServer';
import type { SimBus } from '../bus';
import type { Clock } from '../clock';
import { VirtualClock } from '../clock';
import { ESP32_INPUT_ONLY, esp32PinId } from '../boardPins';
import type { InputChannel } from '../inputs';
import type { SimEvent } from '../protocol';
import { Emitter } from '../emitter';

export interface EngineHost {
  clock: Clock;
  inputs: InputChannel;
  bus: SimBus;
  emit: (e: SimEvent) => void;
  /** Isi Preferences dari run sebelumnya. */
  prefs?: PrefData;
}

export interface LoopEngine {
  started: boolean;
  setup(): void;
  loop(): void;
}

// Nilai mode dari Arduino.h tiruan.
const MODE: Record<number, 'input' | 'output' | 'pullup' | 'pulldown'> = { 0x01: 'input', 0x03: 'output', 0x05: 'pullup', 0x09: 'pulldown' };
const WL_CONNECTED = 3;
const WL_DISCONNECTED = 6;
/** Waktu tersambung WiFi tiruan. */
const WIFI_CONNECT_US = 1_500_000;
/** Lama sendMessage ke server Telegram. */
const TELEGRAM_SEND_US = 150_000;
const ADC_MAX = 4095;
const ADC_VREF = 3.3;
/** Pencarian ROM 1-Wire (64 × 3 slot ± 70 µs). */
const DS_SEARCH_US = 13_000;
const I2C_BYTE_US = 90;
/** SPI 4 MHz: 8 bit = 2 µs per byte. */
const SPI_BYTE_US = 2;
const I2C_NACK_ADDR = 2;
const DHT_READ_US = 5000;
/** Jeda handleClient() saat tidak ada permintaan. */
const IDLE_HANDLE_US = 1000;

export async function createEsp32(wasm: BufferSource, host: EngineHost): Promise<LoopEngine> {
  const { clock, inputs, bus } = host;
  bus.inputs = inputs;
  const out = new Emitter(host.emit, clock, bus);
  const prefs = new PrefStore(host.prefs, (message) => out.event({ t: 'warn', message }));
  out.poll(() => prefs.takeChange());
  let memory: WebAssembly.Memory | undefined;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const str = (p: number, n: number) => decoder.decode(new Uint8Array(memory!.buffer, p, n));
  const warned = new Set<string>();
  const warnOnce = (key: string, message: string) => {
    if (warned.has(key)) return;
    warned.add(key);
    out.event({ t: 'warn', message });
  };
  const pinOf = (gpio: number): string | undefined => {
    const id = esp32PinId(gpio);
    if (!id) warnOnce(`gpio${gpio}`, `GPIO${gpio} tidak tersedia di header ESP32 DevKit V1, jadi perintah untuk pin ini diabaikan.`);
    return id;
  };
  const now = () => {
    clock.tick();
    return clock.nowUs();
  };
  let wifi: { ssid: string; at: number; announced: boolean; ap?: boolean } | undefined;
  const online = () => Boolean(wifi && now() >= wifi.at);
  const web = new WebHost(inputs, (e) => out.event(e), online);
  /** Tulis teks ke buffer wasm; hasil = panjang yang muat. */
  const put = (text: string, buf: number, cap: number) => {
    const bytes = encoder.encode(text);
    const n = Math.min(bytes.length, cap);
    if (n > 0) new Uint8Array(memory!.buffer, buf, n).set(bytes.subarray(0, n));
    return n;
  };
  const METHOD: RouteMethod[] = ['ANY', 'GET', 'POST'];

  const env = {
    pin_mode(gpio: number, mode: number) {
      const pin = pinOf(gpio);
      const m = MODE[mode] ?? 'input';
      if (!pin) return;
      if (ESP32_INPUT_ONLY.has(gpio) && (m === 'output' || m === 'pullup' || m === 'pulldown')) {
        warnOnce(`io${gpio}`, `GPIO${gpio} hanya bisa input (tanpa pull-up/pull-down), jadi tidak bisa dipakai sebagai OUTPUT. Pindahkan ke pin lain.`);
        return;
      }
      bus.setMode(pin, m, now());
      out.dirty();
    },
    pin_write(gpio: number, v: number) {
      const pin = pinOf(gpio);
      if (!pin || ESP32_INPUT_ONLY.has(gpio)) return;
      bus.write(pin, v ? 1 : 0, now());
      out.dirty();
    },
    pin_read(gpio: number) {
      const pin = pinOf(gpio);
      return pin ? bus.read(pin, now()) : 0;
    },
    adc_read(gpio: number) {
      const pin = pinOf(gpio);
      if (!pin) return 0;
      return Math.round(Math.max(0, Math.min(1, bus.volts(pin, now()) / ADC_VREF)) * ADC_MAX);
    },
    pwm_set(gpio: number, freq: number, duty1e4: number) {
      const pin = pinOf(gpio);
      if (!pin || ESP32_INPUT_ONLY.has(gpio)) return;
      bus.setPwm(pin, freq, duty1e4 / 10000, now());
      out.dirty();
    },
    tone_set(gpio: number, freq: number) {
      const pin = pinOf(gpio);
      if (!pin) return;
      bus.setTone(pin, freq, now());
      out.dirty();
    },
    clock_us: () => now(),
    sleep_us: (us: number) => out.sleep(us),
    pulse_in(gpio: number, level: number, timeout: number) {
      const pin = pinOf(gpio);
      if (!pin) return 0;
      const r = bus.pulseIn(pin, level ? 1 : 0, timeout, now());
      out.sleep(r.wait);
      return r.width;
    },
    rand_u32: () => Math.floor(Math.random() * 0x1_0000_0000) >>> 0,
    serial_write: (p: number, n: number) => out.serial(str(p, n)),
    serial_avail: () => inputs.available('serial'),
    serial_read: () => inputs.read('serial'),
    bt_begin: (p: number, n: number) => out.event({ t: 'bt-begin', name: str(p, n) }),
    bt_write: (p: number, n: number) => out.event({ t: 'bt', text: str(p, n) }),
    bt_avail: () => inputs.available('bt'),
    bt_read: () => inputs.read('bt'),
    wifi_begin(p: number, n: number) {
      wifi = { ssid: str(p, n), at: now() + WIFI_CONNECT_US, announced: false };
      out.event({ t: 'wifi', ssid: wifi.ssid, connected: false });
    },
    wifi_status() {
      if (!wifi) return WL_DISCONNECTED;
      if (now() < wifi.at) return WL_DISCONNECTED;
      if (!wifi.announced) {
        wifi.announced = true;
        out.event({ t: 'wifi', ssid: wifi.ssid, connected: true });
      }
      return WL_CONNECTED;
    },
    wifi_ap(p: number, n: number) {
      wifi = { ssid: str(p, n), at: now(), announced: true, ap: true };
      out.event({ t: 'wifi', ssid: wifi.ssid, connected: true });
    },
    wifi_ip: (ap: number, buf: number, cap: number) => put(ap || wifi?.ap ? AP_IP : STA_IP, buf, cap),
    http_route: (p: number, n: number, m: number) => web.route(str(p, n), METHOD[m] ?? 'ANY'),
    http_not_found: () => web.notFound(),
    http_begin: () => web.begin(wifi?.ap ? AP_IP : STA_IP),
    http_next() {
      const id = web.next();
      // Seperti WebServer ESP32 asli: tanpa permintaan, handleClient() memberi jeda 1 ms.
      if (id < 0) out.sleep(IDLE_HANDLE_US);
      return id;
    },
    http_arg(p: number, n: number, buf: number, cap: number) {
      const v = web.arg(str(p, n));
      return v === undefined ? -1 : put(v, buf, cap);
    },
    http_arg_at: (i: number, field: number, buf: number, cap: number) => put(web.argAt(i)[field ? 1 : 0], buf, cap),
    http_arg_count: () => web.argCount(),
    http_info: (_field: number, buf: number, cap: number) => put(web.uri(), buf, cap),
    http_method: () => (web.method() === 'POST' ? 2 : 1),
    http_header: (np: number, nn: number, vp: number, vn: number) => web.header(str(np, nn), str(vp, vn)),
    http_send: (code: number, tp: number, tn: number, bp: number, bn: number) => web.send(code, str(tp, tn), str(bp, bn)),
    http_done: () => web.done(),
    pref_begin: (p: number, n: number, ro: number) => prefs.begin(str(p, n), ro !== 0),
    pref_end: (h: number) => prefs.end(h),
    pref_put_num: (h: number, kp: number, kn: number, type: number, value: number, bytes: number) =>
      prefs.put(h, str(kp, kn), { t: PREF_TYPES[type] ?? 'int', v: type === 3 ? (value ? 1 : 0) : value }, bytes),
    pref_get_num: (h: number, kp: number, kn: number, type: number, def: number) => {
      const v = prefs.get(h, str(kp, kn), PREF_TYPES[type] ?? 'int');
      return typeof v?.v === 'number' ? v.v : def;
    },
    pref_put_str: (h: number, kp: number, kn: number, vp: number, vn: number) => prefs.put(h, str(kp, kn), { t: 'str', v: str(vp, vn) }, vn),
    pref_get_str: (h: number, kp: number, kn: number, buf: number, cap: number) => {
      const v = prefs.get(h, str(kp, kn), 'str');
      return typeof v?.v === 'string' ? put(v.v, buf, cap) : -1;
    },
    pref_is_key: (h: number, kp: number, kn: number) => (prefs.isKey(h, str(kp, kn)) ? 1 : 0),
    pref_remove: (h: number, kp: number, kn: number) => (prefs.remove(h, str(kp, kn)) ? 1 : 0),
    pref_clear: (h: number) => (prefs.clear(h) ? 1 : 0),
    pref_free: () => prefs.freeEntries(),
    tg_send(cp: number, cn: number, tp: number, tn: number) {
      if (!wifi || now() < wifi.at) {
        warnOnce('tg-offline', 'Pesan Telegram tidak terkirim karena WiFi belum tersambung.');
        return 0;
      }
      out.event({ t: 'telegram', chat: str(cp, cn), text: str(tp, tn) });
      out.sleep(TELEGRAM_SEND_US);
      return 1;
    },
    tg_poll: () => (wifi && now() >= wifi.at ? inputs.telegramCount() : 0),
    tg_read(field: number, buf: number, cap: number) {
      const m = inputs.telegramPeek();
      if (!m) return 0;
      const bytes = encoder.encode([m.text, m.chat, m.from][field] ?? '');
      const n = Math.min(bytes.length, cap);
      new Uint8Array(memory!.buffer, buf, n).set(bytes.subarray(0, n));
      return n;
    },
    tg_pop: () => inputs.telegramPop(),
    unsupported: (p: number, n: number) => warnOnce(`u:${str(p, n)}`, `${str(p, n)} belum didukung simulator.`),
    emscripten_notify_memory_growth: () => {},
    i2c_write(sda: number, scl: number, addr: number, p: number, n: number) {
      const sdaPin = pinOf(sda);
      const sclPin = pinOf(scl);
      // 100 kHz: ± 90 µs per byte termasuk byte alamat.
      out.sleep((n + 1) * I2C_BYTE_US);
      if (!sdaPin || !sclPin || !bus.models.devices.i2cConnect(addr, sdaPin, sclPin, now())) {
        warnOnce(`i2c${addr}`, `Tidak ada perangkat I2C yang menjawab di alamat 0x${addr.toString(16)} (SDA GPIO${sda}, SCL GPIO${scl}). Periksa kabel SDA/SCL, catu modul, dan alamatnya.`);
        return I2C_NACK_ADDR;
      }
      const bytes = new Uint8Array(memory!.buffer, p, n);
      for (const b of bytes) bus.models.devices.i2cWrite(b);
      bus.models.devices.i2cStop();
      out.dirty();
      return 0;
    },
    spi_transfer(sck: number, mosi: number, miso: number, byte: number) {
      const sckPin = pinOf(sck);
      const mosiPin = pinOf(mosi);
      const misoPin = pinOf(miso);
      out.sleep(SPI_BYTE_US);
      if (!sckPin || !mosiPin || !misoPin) return 0;
      const v = bus.models.devices.spiTransfer(byte, sckPin, mosiPin, misoPin, now());
      const w = bus.models.devices.takeRfidWarning();
      if (w) warnOnce(`spi:${w}`, w);
      return v;
    },
    i2c_read(sda: number, scl: number, addr: number, p: number, n: number) {
      const sdaPin = pinOf(sda);
      const sclPin = pinOf(scl);
      out.sleep((n + 1) * I2C_BYTE_US);
      if (!sdaPin || !sclPin || !bus.models.devices.i2cConnect(addr, sdaPin, sclPin, now(), true)) {
        warnOnce(`i2c${addr}`, `Tidak ada perangkat I2C yang menjawab di alamat 0x${addr.toString(16)} (SDA GPIO${sda}, SCL GPIO${scl}). Periksa kabel SDA/SCL, catu modul, dan alamatnya.`);
        return 0;
      }
      const bytes = new Uint8Array(memory!.buffer, p, n);
      for (let i = 0; i < n; i++) bytes[i] = bus.models.devices.i2cRead();
      bus.models.devices.i2cStop();
      return n;
    },
    dht_read(gpio: number, field: number) {
      const pin = pinOf(gpio);
      // Pembacaan DHT22 butuh ± 5 ms (sinyal mulai + 40 bit).
      out.sleep(DHT_READ_US);
      const r = pin ? bus.models.devices.readDht(pin, now()) : undefined;
      if (!r) {
        warnOnce(`dht${gpio}`, `DHT tidak menjawab di GPIO${gpio}. Periksa kabel DATA dan catu sensor.`);
        return Number.NaN;
      }
      return field === 0 ? r.tempC : r.humidity;
    },
    ds18b20(gpio: number, field: number) {
      const pin = pinOf(gpio);
      if (!pin) return field === 0 ? 0 : Number.NaN;
      if (field === 0) {
        // Pencarian ROM 64 bit: ± 13 ms.
        out.sleep(DS_SEARCH_US);
        return bus.models.devices.countDs18b20(pin, now());
      }
      const c = bus.models.devices.readDs18b20(pin, now());
      if (c === undefined) {
        warnOnce(`ds${gpio}`, `DS18B20 tidak menjawab di GPIO${gpio}. Periksa kabel DAT dan catu probe.`);
        return Number.NaN;
      }
      return c;
    },
    uart2_write: (p: number, n: number) => out.event({ t: 'uart2', text: str(p, n) }),
    uart2_avail: () => inputs.available('serial2'),
    uart2_read: () => inputs.read('serial2'),
  };

  const wasi = {
    fd_write: () => 0,
    fd_close: () => 0,
    fd_seek: () => 0,
    proc_exit: () => {},
    environ_sizes_get: () => 0,
    environ_get: () => 0,
    clock_time_get: () => 0,
  };

  const { instance } = await WebAssembly.instantiate(wasm, { env, wasi_snapshot_preview1: wasi });
  const exp = instance.exports as {
    memory: WebAssembly.Memory;
    _initialize?: () => void;
    rk_setup: () => void;
    rk_loop: () => void;
  };
  memory = exp.memory;
  exp._initialize?.();

  const engine: LoopEngine = {
    started: false,
    setup() {
      engine.started = true;
      exp.rk_setup();
      out.flush();
    },
    loop() {
      exp.rk_loop();
      clock.tick();
      out.maybeFlush();
    },
  };
  return engine;
}

/** Jalankan mesin selama `ms` milidetik jam virtual (tes golden). */
export function runFor(engine: LoopEngine, ms: number, clock: VirtualClock): void {
  const end = clock.nowUs() + ms * 1000;
  if (!engine.started) engine.setup();
  while (clock.nowUs() < end) engine.loop();
}
