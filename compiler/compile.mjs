// Kompilasi sketch: esp32 → WebAssembly (Emscripten + SDK tiruan), uno → HEX (avr-gcc + core Arduino),
// atmega328p → HEX (avr-gcc, C murni). Kode pengguna tidak pernah dijalankan di sini.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { translateErrors } from './errors.mjs';
import { addPrototypes } from './prototypes.mjs';
import { sanitize } from './sanitize.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SDK = join(HERE, 'esp32-sdk');
const SERVO = join(HERE, 'arduino-libs', 'Servo');
/** LiquidCrystal_I2C, Keypad, DHT versi Rangkai (API sama dengan pustaka populer). */
const RANGKAI_LIBS = join(HERE, 'arduino-libs', 'Rangkai');
const ARDUINO_AVR = process.env.ARDUINO_AVR_DIR ?? '/usr/share/arduino/hardware/arduino/avr';
const BUILD_ROOT = process.env.RANGKAI_BUILD_DIR ?? join(tmpdir(), 'rangkai-build');
export const COMPILE_TIMEOUT_MS = 30_000;

/** Fungsi host yang disediakan simulator; impor lain berarti fungsi yang tidak ada. */
export const ESP32_HOST_IMPORTS = [
  'pin_mode', 'pin_write', 'pin_read', 'adc_read', 'pwm_set', 'tone_set', 'clock_us', 'sleep_us', 'pulse_in', 'rand_u32',
  'serial_write', 'serial_avail', 'serial_read', 'bt_begin', 'bt_write', 'bt_avail', 'bt_read', 'wifi_begin', 'wifi_status',
  'tg_send', 'tg_poll', 'tg_read', 'tg_pop', 'unsupported', 'emscripten_notify_memory_growth',
  'i2c_write', 'i2c_read', 'spi_transfer', 'dht_read', 'uart2_write', 'uart2_avail', 'uart2_read', 'ds18b20',
  'wifi_ap', 'wifi_ip', 'http_route', 'http_not_found', 'http_begin', 'http_next', 'http_arg', 'http_arg_at', 'http_arg_count',
  'http_info', 'http_method', 'http_header', 'http_send', 'http_done',
  'pref_begin', 'pref_end', 'pref_put_num', 'pref_get_num', 'pref_put_str', 'pref_get_str', 'pref_is_key', 'pref_remove', 'pref_clear', 'pref_free',
];

const AVR_DEFS = ['-mmcu=atmega328p', '-DF_CPU=16000000L', '-DARDUINO=10806', '-DARDUINO_AVR_UNO', '-DARDUINO_ARCH_AVR'];
const WIRE = () => join(ARDUINO_AVR, 'libraries', 'Wire', 'src');
const AVR_INC = () => ['-I', join(ARDUINO_AVR, 'cores', 'arduino'), '-I', join(ARDUINO_AVR, 'variants', 'standard'), '-I', SERVO, '-I', WIRE(), '-I', RANGKAI_LIBS];
const AVR_C = ['-c', '-Os', '-w', '-std=gnu11', '-ffunction-sections', '-fdata-sections'];
const AVR_CPP = ['-c', '-Os', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-fno-threadsafe-statics', '-Wno-error=narrowing', '-ffunction-sections', '-fdata-sections'];
const EMCC_FLAGS = ['-O2', '-std=gnu++17', '-fno-exceptions', '-I', join(SDK, 'include'), '-I', RANGKAI_LIBS];
/** Pustaka Rangkai yang ikut dibangun ke SDK ESP32 (DHT punya versi host sendiri di esp32-sdk/include). */
const ESP32_LIB_SOURCES = ['LiquidCrystal_I2C.cpp', 'Keypad.cpp', 'Adafruit_GFX.cpp', 'Adafruit_SSD1306.cpp', 'RTClib.cpp', 'TM1637Display.cpp', 'MFRC522.cpp'];
/** Pustaka Rangkai yang ikut dibangun untuk Uno/ATmega. */
const UNO_LIB_SOURCES = ['LiquidCrystal_I2C.cpp', 'Keypad.cpp', 'DHT.cpp', 'OneWire.cpp', 'DallasTemperature.cpp', 'Adafruit_GFX.cpp', 'Adafruit_SSD1306.cpp', 'RTClib.cpp', 'TM1637Display.cpp', 'SPI.cpp', 'MFRC522.cpp'];

class CompileError extends Error {
  constructor(stderr) {
    super('compile failed');
    this.stderr = stderr;
  }
}

/**
 * Lingkungan minimal untuk compiler: hanya yang dibutuhkan toolchain. Rahasia server (token, kunci API)
 * tidak ikut diwariskan, jadi tidak ada di /proc/<pid>/environ proses compiler.
 */
function toolchainEnv() {
  const keep = ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR'];
  return Object.fromEntries(Object.entries(process.env).filter(([k]) => keep.includes(k) || /^EM(SDK|_)/.test(k)));
}

function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, env: toolchainEnv(), timeout: COMPILE_TIMEOUT_MS, killSignal: 'SIGKILL', maxBuffer: 4 * 1024 * 1024}, (err, _out, stderr) => {
      if (err?.killed) reject(new CompileError('sketch.ino:0: error: Kompilasi melebihi batas waktu 30 detik.'));
      else if (err) reject(new CompileError(String(stderr || err.message)));
      else resolve(String(stderr));
    });
  });
}

async function hashFiles(dir) {
  const h = createHash('sha256');
  for (const f of (await readdir(dir, { recursive: true })).sort()) {
    if (/\.(h|cpp|c|S)$/.test(f)) h.update(f).update(await readFile(join(dir, f)));
  }
  return h.digest('hex').slice(0, 16);
}

const once = new Map();
/** Hasil bangun yang dipakai bersama (core Arduino, SDK) dibuat sekali per isi sumber. */
function cached(key, build) {
  if (!once.has(key)) once.set(key, build().catch((e) => { once.delete(key); throw e; }));
  return once.get(key);
}

function esp32Sdk() {
  return cached('esp32', async () => {
    const dir = join(BUILD_ROOT, `esp32-${await hashFiles(SDK)}-${await hashFiles(RANGKAI_LIBS)}`);
    const sources = [join(SDK, 'src', 'core.cpp'), ...ESP32_LIB_SOURCES.map((f) => join(RANGKAI_LIBS, f))];
    const objs = sources.map((src) => join(dir, `${src.replace(/[^\w.]/g, '_')}.o`));
    if (objs.every((o) => existsSync(o))) return objs;
    await mkdir(dir, { recursive: true });
    for (let i = 0; i < sources.length; i++) await run('emcc', [...EMCC_FLAGS, '-c', sources[i], '-o', objs[i]], dir);
    return objs;
  });
}

async function buildArchive(dir, name, sources) {
  const lib = join(dir, name);
  if (existsSync(lib)) return lib;
  await mkdir(dir, { recursive: true });
  const objs = [];
  for (const src of sources) {
    const obj = join(dir, `${src.replace(/[^\w.]/g, '_')}.o`);
    if (src.endsWith('.c')) await run('avr-gcc', [...AVR_C, ...AVR_DEFS, ...AVR_INC(), src, '-o', obj], dir);
    else if (src.endsWith('.S')) await run('avr-gcc', ['-c', '-x', 'assembler-with-cpp', ...AVR_DEFS, ...AVR_INC(), src, '-o', obj], dir);
    else await run('avr-g++', [...AVR_CPP, ...AVR_DEFS, ...AVR_INC(), src, '-o', obj], dir);
    objs.push(obj);
  }
  await run('avr-ar', ['rcs', lib, ...objs], dir);
  return lib;
}

function unoLibs() {
  return cached('uno', async () => {
    const coreDir = join(ARDUINO_AVR, 'cores', 'arduino');
    const dir = join(BUILD_ROOT, `uno-${await hashFiles(coreDir)}-${await hashFiles(SERVO)}-${await hashFiles(RANGKAI_LIBS)}`);
    const coreSrc = (await readdir(coreDir)).filter((f) => /\.(c|cpp|S)$/.test(f)).map((f) => join(coreDir, f));
    const core = await buildArchive(dir, 'core.a', coreSrc);
    const servo = await buildArchive(join(dir, 'servo'), 'servo.a', [join(SERVO, 'Servo.cpp')]);
    const libSrc = [join(WIRE(), 'Wire.cpp'), join(WIRE(), 'utility', 'twi.c'), ...UNO_LIB_SOURCES.map((f) => join(RANGKAI_LIBS, f))];
    const libs = await buildArchive(join(dir, 'libs'), 'libs.a', libSrc);
    return { core, servo, libs };
  });
}

/** Nama fungsi C++ yang mudah dibaca dari simbol termangle, mis. _Z9bacaJarakv → bacaJarak. */
function demangle(sym) {
  const m = /^_Z(\d+)(\w+)/.exec(sym);
  return m ? m[2].slice(0, Number(m[1])) : sym;
}

/**
 * Pemeriksaan kedua, pada hasil kompilasi antara. Pemeriksaan teks di sanitize.mjs bisa diakali dengan
 * token paste (a##b → asm) atau penggabungan string (".inc" "bin"); di assembly/IR keduanya sudah utuh.
 */
const GAS_FILE_DIRECTIVES = /\.(incbin|include|macro|irpc?|altmacro|purgem)\b/i;
const ASM_REJECTED = 'Assembly (asm) dan direktif .incbin/.include tidak diizinkan di server kompilasi.';

async function checkAssembly(file) {
  if (GAS_FILE_DIRECTIVES.test(await readFile(file, 'utf8'))) throw new CompileError(`sketch.ino:0: error: ${ASM_REJECTED}`);
}

async function checkLlvmIr(file) {
  const ir = await readFile(file, 'utf8');
  if (/^module asm/m.test(ir) || /\b(call|invoke|callbr)\b[^\n]*\basm\b/.test(ir)) {
    throw new CompileError(`sketch.ino:0: error: ${ASM_REJECTED}`);
  }
}

async function compileEsp32(work, source) {
  await writeFile(join(work, 'sketch.cpp'), addPrototypes(source));
  const sdk = await esp32Sdk();
  await run('emcc', [...EMCC_FLAGS, '-S', '-emit-llvm', 'sketch.cpp', '-o', 'sketch.ll'], work);
  await checkLlvmIr(join(work, 'sketch.ll'));
  await run('emcc', ['-O2', '-c', 'sketch.ll', '-o', 'sketch.o'], work);
  const out = join(work, 'sketch.wasm');
  await run('emcc', [
    '-O2', 'sketch.o', ...sdk, '-o', out,
    '-sSTANDALONE_WASM', '--no-entry', '-sERROR_ON_UNDEFINED_SYMBOLS=0', '-sALLOW_MEMORY_GROWTH=1', '-Wno-undefined',
  ], work);
  const data = new Uint8Array(await readFile(out));
  const unknown = WebAssembly.Module.imports(new WebAssembly.Module(data))
    .filter((i) => i.module === 'env' && !ESP32_HOST_IMPORTS.includes(i.name))
    .map((i) => demangle(i.name));
  if (unknown.length) throw new CompileError(unknown.map((n) => `undefined symbol: ${n}`).join('\n'));
  return { format: 'wasm', data };
}

async function compileUno(work, source) {
  await writeFile(join(work, 'sketch.cpp'), addPrototypes(source));
  const { core, servo, libs } = await unoLibs();
  const cppFlags = AVR_CPP.filter((f) => f !== '-c');
  await run('avr-g++', ['-S', ...cppFlags, ...AVR_DEFS, ...AVR_INC(), 'sketch.cpp', '-o', 'sketch.s'], work);
  await checkAssembly(join(work, 'sketch.s'));
  await run('avr-gcc', ['-mmcu=atmega328p', '-c', 'sketch.s', '-o', 'sketch.o'], work);
  await run('avr-gcc', ['-Os', '-Wl,--gc-sections', '-mmcu=atmega328p', '-o', 'sketch.elf', 'sketch.o', libs, servo, core, '-lm'], work);
  await run('avr-objcopy', ['-O', 'ihex', '-R', '.eeprom', 'sketch.elf', 'sketch.hex'], work);
  return { format: 'hex', data: new Uint8Array(await readFile(join(work, 'sketch.hex'))) };
}

async function compileAtmega(work, source) {
  await writeFile(join(work, 'main.c'), source);
  await run('avr-gcc', ['-S', '-mmcu=atmega328p', '-DF_CPU=8000000UL', '-Os', '-std=gnu11', 'main.c', '-o', 'main.s'], work);
  await checkAssembly(join(work, 'main.s'));
  await run('avr-gcc', ['-mmcu=atmega328p', '-c', 'main.s', '-o', 'main.o'], work);
  await run('avr-gcc', ['-mmcu=atmega328p', 'main.o', '-o', 'main.elf'], work);
  await run('avr-objcopy', ['-O', 'ihex', '-R', '.eeprom', 'main.elf', 'main.hex'], work);
  return { format: 'hex', data: new Uint8Array(await readFile(join(work, 'main.hex'))) };
}

const BUILDERS = { esp32: compileEsp32, uno: compileUno, atmega328p: compileAtmega };

/** Path absolut server (direktori kerja, toolchain) diganti nama berkasnya saja. */
export function stripPaths(text) {
  return text.replace(/(?:\/[\w.+-]+)+\/([\w.+-]+)/g, '$1');
}

export function sourceHash(board, source) {
  return createHash('sha256').update(`${board}\u0000${source}`).digest('hex');
}

/**
 * @returns {Promise<{ok:true, format:'wasm'|'hex', data:Uint8Array<ArrayBuffer>, hash:string} | {ok:false, errors:{line:number,message:string,hint:string}[]}>}
 */
export async function compile(board, source) {
  const rejected = sanitize(source, board);
  if (rejected) return { ok: false, errors: [{ line: 0, message: rejected, hint: '' }] };
  await mkdir(BUILD_ROOT, { recursive: true });
  const work = await mkdtemp(join(BUILD_ROOT, 'job-'));
  try {
    const out = await BUILDERS[board](work, source);
    return { ok: true, ...out, hash: sourceHash(board, source) };
  } catch (e) {
    if (!(e instanceof CompileError)) throw e;
    const errors = translateErrors(e.stderr);
    const list = errors.length ? errors : [{ line: 0, message: 'Kompilasi gagal.', hint: e.stderr.split('\n').slice(-5).join('\n') }];
    return { ok: false, errors: list.map((x) => ({ ...x, message: stripPaths(x.message), hint: stripPaths(x.hint) })) };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
