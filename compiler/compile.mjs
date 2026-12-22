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
const ARDUINO_AVR = process.env.ARDUINO_AVR_DIR ?? '/usr/share/arduino/hardware/arduino/avr';
const BUILD_ROOT = process.env.RANGKAI_BUILD_DIR ?? join(tmpdir(), 'rangkai-build');
export const COMPILE_TIMEOUT_MS = 30_000;

/** Fungsi host yang disediakan simulator; impor lain berarti fungsi yang tidak ada. */
export const ESP32_HOST_IMPORTS = [
  'pin_mode', 'pin_write', 'pin_read', 'adc_read', 'pwm_set', 'tone_set', 'clock_us', 'sleep_us', 'pulse_in', 'rand_u32',
  'serial_write', 'serial_avail', 'serial_read', 'bt_begin', 'bt_write', 'bt_avail', 'bt_read', 'wifi_begin', 'wifi_status',
  'tg_send', 'tg_poll', 'tg_read', 'tg_pop', 'unsupported', 'emscripten_notify_memory_growth',
];

const AVR_DEFS = ['-mmcu=atmega328p', '-DF_CPU=16000000L', '-DARDUINO=10806', '-DARDUINO_AVR_UNO', '-DARDUINO_ARCH_AVR'];
const AVR_INC = () => ['-I', join(ARDUINO_AVR, 'cores', 'arduino'), '-I', join(ARDUINO_AVR, 'variants', 'standard'), '-I', SERVO];
const AVR_C = ['-c', '-Os', '-w', '-std=gnu11', '-ffunction-sections', '-fdata-sections'];
const AVR_CPP = ['-c', '-Os', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-fno-threadsafe-statics', '-Wno-error=narrowing', '-ffunction-sections', '-fdata-sections'];
const EMCC_FLAGS = ['-O2', '-std=gnu++17', '-fno-exceptions', '-I', join(SDK, 'include')];

class CompileError extends Error {
  constructor(stderr) {
    super('compile failed');
    this.stderr = stderr;
  }
}

function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, timeout: COMPILE_TIMEOUT_MS, killSignal: 'SIGKILL', maxBuffer: 4 * 1024 * 1024}, (err, _out, stderr) => {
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
    const dir = join(BUILD_ROOT, `esp32-${await hashFiles(SDK)}`);
    const obj = join(dir, 'core.o');
    if (existsSync(obj)) return obj;
    await mkdir(dir, { recursive: true });
    await run('emcc', [...EMCC_FLAGS, '-c', join(SDK, 'src', 'core.cpp'), '-o', obj], dir);
    return obj;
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
    const dir = join(BUILD_ROOT, `uno-${await hashFiles(coreDir)}-${await hashFiles(SERVO)}`);
    const coreSrc = (await readdir(coreDir)).filter((f) => /\.(c|cpp|S)$/.test(f)).map((f) => join(coreDir, f));
    const core = await buildArchive(dir, 'core.a', coreSrc);
    const servo = await buildArchive(join(dir, 'servo'), 'servo.a', [join(SERVO, 'Servo.cpp')]);
    return { core, servo };
  });
}

/** Nama fungsi C++ yang mudah dibaca dari simbol termangle, mis. _Z9bacaJarakv → bacaJarak. */
function demangle(sym) {
  const m = /^_Z(\d+)(\w+)/.exec(sym);
  return m ? m[2].slice(0, Number(m[1])) : sym;
}

async function compileEsp32(work, source) {
  await writeFile(join(work, 'sketch.cpp'), addPrototypes(source));
  const sdk = await esp32Sdk();
  const out = join(work, 'sketch.wasm');
  await run('emcc', [
    ...EMCC_FLAGS, 'sketch.cpp', sdk, '-o', out,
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
  const { core, servo } = await unoLibs();
  await run('avr-g++', [...AVR_CPP, ...AVR_DEFS, ...AVR_INC(), 'sketch.cpp', '-o', 'sketch.o'], work);
  await run('avr-gcc', ['-Os', '-Wl,--gc-sections', '-mmcu=atmega328p', '-o', 'sketch.elf', 'sketch.o', servo, core, '-lm'], work);
  await run('avr-objcopy', ['-O', 'ihex', '-R', '.eeprom', 'sketch.elf', 'sketch.hex'], work);
  return { format: 'hex', data: new Uint8Array(await readFile(join(work, 'sketch.hex'))) };
}

async function compileAtmega(work, source) {
  await writeFile(join(work, 'main.c'), source);
  await run('avr-gcc', ['-mmcu=atmega328p', '-DF_CPU=8000000UL', '-Os', '-std=gnu11', 'main.c', '-o', 'main.elf'], work);
  await run('avr-objcopy', ['-O', 'ihex', '-R', '.eeprom', 'main.elf', 'main.hex'], work);
  return { format: 'hex', data: new Uint8Array(await readFile(join(work, 'main.hex'))) };
}

const BUILDERS = { esp32: compileEsp32, uno: compileUno, atmega328p: compileAtmega };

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
    return { ok: false, errors: errors.length ? errors : [{ line: 0, message: 'Kompilasi gagal.', hint: e.stderr.split('\n').slice(-5).join('\n') }] };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
