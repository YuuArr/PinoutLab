import { loadPyodide, type PyodideInterface } from 'pyodide';
import type { SimBus } from '../bus';
import { rpiBoardToBcm, rpiPinId } from '../boardPins';
import type { Clock } from '../clock';
import { Emitter } from '../emitter';
import type { InputChannel } from '../inputs';
import type { SimEvent } from '../protocol';
import fakeGpio from './fake_gpio.py?raw';

export interface PiHost {
  clock: Clock;
  inputs: InputChannel;
  bus: SimBus;
  emit: (e: SimEvent) => void;
}

export interface PiOptions {
  /** Lokasi aset Pyodide di browser, misalnya '/pyodide/'. Di Node dibiarkan kosong. */
  indexURL?: string;
  /** SharedArrayBuffer untuk menghentikan loop Python yang tidak memanggil GPIO/sleep. */
  interruptBuffer?: Uint8Array;
}

export interface RunOptions {
  /** Hentikan program saat jam simulasi mencapai waktu ini (µs). */
  untilUs?: number;
  /** Dipanggil di setiap akses GPIO/sleep; true = hentikan program. */
  shouldStop?: () => boolean;
}

export interface PiEngine {
  run(source: string, opts?: RunOptions): Promise<void>;
}

const FILENAME = 'program.py';
const STOP = 'RkStop';
const SUPPORTED = 'RPi.GPIO, gpiozero, adafruit_dht, board, RPLCD, w1thermsensor, tm1637, spidev, mfrc522, time, dan pustaka standar Python';
/** Pembacaan suhu DS18B20 lewat kernel w1-therm (resolusi 12 bit). */
const DS_CONVERT_US = 750_000;
/** Pin fisik I2C1: GPIO2 SDA (pin 3), GPIO3 SCL (pin 5). */
const SDA_PIN = 'P3';
const SCL_PIN = 'P5';
const I2C_BYTE_US = 90;
/** SPI0: SCLK GPIO11 (pin 23), MOSI GPIO10 (pin 19), MISO GPIO9 (pin 21), CE0 GPIO8 (pin 24), CE1 GPIO7 (pin 26). */
const SPI_PINS = { sck: 'P23', mosi: 'P19', miso: 'P21', ce: ['P24', 'P26'] } as const;
/** spidev 1 MHz: 8 µs per byte. */
const SPI_BYTE_US = 8;
const DHT_READ_US = 5000;
type Mode = 'input' | 'output' | 'pullup' | 'pulldown';

class StopSignal extends Error {
  constructor() {
    super(STOP);
    this.name = STOP;
  }
}

/** Traceback Python → pesan singkat berbahasa Indonesia. */
export function translatePythonError(trace: string): string {
  const lines = trace.trim().split('\n');
  const last = lines[lines.length - 1] ?? trace;
  const lineNos = [...trace.matchAll(new RegExp(`File "(?:${FILENAME}|<exec>)", line (\\d+)`, 'g'))];
  const where = lineNos.length ? ` di baris ${lineNos[lineNos.length - 1][1]}` : '';
  const missing = /ModuleNotFoundError: No module named '([^']+)'/.exec(trace);
  if (missing) return `Modul '${missing[1]}' belum didukung simulator Raspberry Pi${where}. Yang tersedia: ${SUPPORTED}.`;
  if (/^(SyntaxError|IndentationError)/.test(last)) {
    return `Penulisan kode salah${where}: ${last}. Periksa titik dua (:) di akhir if/while/def dan indentasi.`;
  }
  return `Program berhenti karena error${where}: ${last}`;
}

export async function createPi(host: PiHost, opts: PiOptions = {}): Promise<PiEngine> {
  const { clock, bus, inputs } = host;
  bus.inputs = inputs;
  const out = new Emitter(host.emit, clock, bus);
  const py: PyodideInterface = await loadPyodide({ ...(opts.indexURL ? { indexURL: opts.indexURL } : {}) });
  if (opts.interruptBuffer) py.setInterruptBuffer(opts.interruptBuffer);
  py.setStdout({ batched: (line: string) => out.serial(`${line}\n`) });
  py.setStderr({ batched: (line: string) => out.serial(`${line}\n`) });

  let run: RunOptions = {};
  let stopping = false;
  const used = new Set<string>();
  const warned = new Set<string>();
  const checkStop = () => {
    if (!stopping && ((run.untilUs !== undefined && clock.nowUs() >= run.untilUs) || run.shouldStop?.())) stopping = true;
    if (stopping) throw new StopSignal();
  };
  const pinOf = (bcm: number): string => {
    const id = rpiPinId(bcm);
    if (!id) throw new Error(`GPIO${bcm} tidak ada di header 40 pin Raspberry Pi 4.`);
    return id;
  };

  py.registerJsModule('rk_host', {
    now_us: () => clock.nowUs(),
    sleep_us(us: number) {
      checkStop();
      const limit = run.untilUs !== undefined ? Math.max(0, run.untilUs - clock.nowUs()) : us;
      out.sleep(Math.min(us, limit));
      clock.tick();
      checkStop();
    },
    setup(bcm: number, mode: Mode) {
      checkStop();
      const id = pinOf(bcm);
      used.add(id);
      bus.setMode(id, mode, clock.nowUs());
      out.dirty();
    },
    write(bcm: number, v: number) {
      checkStop();
      const id = pinOf(bcm);
      if (bus.pins.get(id)?.mode !== 'output') throw new Error(`GPIO${bcm} belum diatur sebagai output. Panggil GPIO.setup(${bcm}, GPIO.OUT) dulu.`);
      bus.write(id, v ? 1 : 0, clock.nowUs());
      out.dirty();
    },
    read(bcm: number) {
      checkStop();
      clock.tick();
      return bus.read(pinOf(bcm), clock.nowUs());
    },
    pwm(bcm: number, freq: number, duty: number) {
      checkStop();
      const id = pinOf(bcm);
      used.add(id);
      bus.setPwm(id, freq, duty, clock.nowUs());
      out.dirty();
    },
    board_to_bcm: (physical: number) => rpiBoardToBcm(physical) ?? -1,
    cleanup() {
      for (const id of used) bus.setMode(id, 'input', clock.nowUs());
      used.clear();
      out.dirty();
    },
    i2c_begin(addr: number) {
      checkStop();
      out.sleep(I2C_BYTE_US);
      if (bus.models.devices.i2cConnect(addr, SDA_PIN, SCL_PIN, clock.nowUs())) return true;
      if (!warned.has(`i2c${addr}`)) {
        warned.add(`i2c${addr}`);
        out.event({ t: 'warn', message: `Tidak ada perangkat I2C yang menjawab di alamat 0x${addr.toString(16)} (SDA GPIO2, SCL GPIO3). Periksa kabel SDA/SCL, catu modul, dan alamatnya.` });
      }
      return false;
    },
    i2c_byte(b: number) {
      out.sleep(I2C_BYTE_US);
      bus.models.devices.i2cWrite(b);
      out.dirty();
    },
    i2c_end() {
      bus.models.devices.i2cStop();
    },
    dht_read(bcm: number, field: number) {
      checkStop();
      out.sleep(DHT_READ_US);
      const id = rpiPinId(bcm);
      const r = id ? bus.models.devices.readDht(id, clock.nowUs()) : undefined;
      if (!r) return Number.NaN;
      return field === 0 ? r.tempC : r.humidity;
    },
    ds18b20(bcm: number, field: number) {
      checkStop();
      const id = rpiPinId(bcm);
      if (!id) return field === 0 ? 0 : Number.NaN;
      if (field === 0) return bus.models.devices.countDs18b20(id, clock.nowUs());
      // Kernel w1-therm: konversi 12 bit ± 750 ms per pembacaan.
      out.sleep(DS_CONVERT_US);
      return bus.models.devices.readDs18b20(id, clock.nowUs()) ?? Number.NaN;
    },
    /** Satu transaksi spidev (bytes dalam heksadesimal); hasil = byte dari MISO dalam heksadesimal. */
    spi_xfer(device: number, hex: string) {
      checkStop();
      const bytes = (hex.match(/../g) ?? []).map((h) => parseInt(h, 16));
      out.sleep(bytes.length * SPI_BYTE_US);
      const cs = SPI_PINS.ce[device === 1 ? 1 : 0];
      const back = bus.models.devices.spiFrame(bytes, SPI_PINS.sck, SPI_PINS.mosi, SPI_PINS.miso, cs, clock.nowUs());
      const w = bus.models.devices.takeRfidWarning();
      if (w && !warned.has(w)) {
        warned.add(w);
        out.event({ t: 'warn', message: w });
      }
      return back.map((b) => b.toString(16).padStart(2, '0')).join('');
    },
    unsupported(name: string) {
      if (warned.has(name)) return;
      warned.add(name);
      out.event({ t: 'warn', message: `${name} belum didukung simulator. Gunakan polling dengan GPIO.input() di dalam loop.` });
    },
  });
  py.runPython(fakeGpio, { filename: 'fake_gpio.py' });
  const reset = py.runPython('lambda: (_tasks.clear(), setattr(gpio, "_mode", None))');

  return {
    async run(source: string, options: RunOptions = {}) {
      run = options;
      stopping = false;
      reset();
      const globals = py.globals.get('dict')();
      let reason = 'selesai';
      try {
        py.runPython(source, { globals, filename: FILENAME });
      } catch (err) {
        const text = err instanceof Error ? err.message : String(err);
        reason = 'dihentikan';
        if (!stopping && !text.includes(STOP)) {
          reason = 'error';
          const message = /KeyboardInterrupt/.test(text) ? 'Program dihentikan.' : translatePythonError(text);
          out.event({ t: 'error', message });
        }
      } finally {
        globals.destroy();
        out.flush();
        out.event({ t: 'stopped', reason });
      }
    },
  };
}
