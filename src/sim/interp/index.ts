// Penerjemah Arduino/C di browser: menjalankan kode yang diubah pengguna tanpa server kompilasi.
import type { CompileBoard } from '../boards';
import type { VirtualClock } from '../clock';
import { Compiler, type Program } from './compile';
import { Halt, SourceError } from './errors';
import { Hal, type InterpHost } from './hal';
import { lex } from './lexer';
import { ALLOWED_INCLUDES, makeLib } from './lib';
import { Parser } from './parser';
import type { BoardTypes } from './types';

export type { InterpHost } from './hal';
export { RunError } from './errors';

export interface InterpError {
  line: number;
  message: string;
  hint: string;
}

/** Sketch Arduino: setup() sekali, lalu loop() terus. */
export interface LoopInterpreter {
  kind: 'loop';
  hal: Hal;
  started: boolean;
  setup(): void;
  loop(): void;
}

/** Program C ATmega: main() sekali; bila main() selesai, program berhenti. */
export interface MainInterpreter {
  kind: 'main';
  hal: Hal;
  started: boolean;
  /** false bila chip tidak diberi catu daya. */
  main(): boolean;
}

export type Interpreter = LoopInterpreter | MainInterpreter;

const BOARD_TYPES: Record<CompileBoard, BoardTypes> = {
  esp32: { intBits: 32, doubleBits: 64 },
  uno: { intBits: 16, doubleBits: 32 },
  atmega328p: { intBits: 16, doubleBits: 32 },
};

const UNPOWERED = 'ATmega328P tidak mendapat catu daya: sambungkan VCC (pin 7) ke 5V dan GND (pin 8) ke GND.';

function build(source: string, board: CompileBoard): { program: Program; compiler: Compiler } {
  const { toks, includes } = lex(source);
  const allowed = ALLOWED_INCLUDES[board];
  for (const inc of includes) {
    if (!allowed.includes(inc.name)) {
      throw new SourceError(`Library <${inc.name}> belum didukung simulator untuk board ini.`, inc.line, `Yang didukung: ${allowed.map((h) => `<${h}>`).join(', ')}.`);
    }
  }
  const lib = makeLib(board, new Set(includes.map((i) => i.name)));
  const tops = new Parser(toks, lib.classes.keys()).parseProgram();
  const compiler = new Compiler(BOARD_TYPES[board], lib, board === 'atmega328p' ? 'c' : 'arduino');
  return { program: compiler.compile(tops), compiler };
}

/** Periksa kode tanpa menjalankannya. Kosong berarti siap dijalankan. */
export function checkSource(board: CompileBoard, source: string): InterpError[] {
  try {
    build(source, board);
    return [];
  } catch (err) {
    if (err instanceof SourceError) return [{ line: err.line, message: err.message, hint: err.hint }];
    throw err;
  }
}

/** Siapkan penerjemah. Melempar SourceError bila kode tidak bisa dibaca. */
export function createInterpreter(source: string, board: CompileBoard, host: InterpHost): Interpreter {
  const { program, compiler } = build(source, board);
  const hal = new Hal(board, host);
  compiler.rt.hal = hal;
  const init = () => {
    compiler.rt.depth = 0;
    program.init();
  };
  if (program.main) {
    const main = program.main;
    const engine: MainInterpreter = {
      kind: 'main',
      hal,
      started: false,
      main() {
        engine.started = true;
        if (!hal.powered()) {
          hal.out.event({ t: 'error', message: UNPOWERED });
          hal.out.flush();
          return false;
        }
        init();
        main();
        hal.out.flush();
        return true;
      },
    };
    return engine;
  }
  const setup = program.setup!;
  const loop = program.loop!;
  const engine: LoopInterpreter = {
    kind: 'loop',
    hal,
    started: false,
    setup() {
      engine.started = true;
      init();
      setup();
      hal.out.flush();
    },
    loop() {
      compiler.rt.depth = 0;
      loop();
      hal.periodic();
    },
  };
  return engine;
}

/** Jalankan selama `ms` milidetik jam virtual (untuk tes). */
export function runFor(engine: Interpreter, ms: number, clock: VirtualClock): void {
  const end = clock.nowUs() + ms * 1000;
  const hal = engine.hal;
  try {
    if (engine.kind === 'main') {
      if (engine.started) return;
      hal.deadline = end;
      engine.main();
      return;
    }
    // Berhenti tepat di batas waktu; loop() yang terpotong dimulai lagi dari awal pada panggilan berikutnya.
    hal.deadline = end;
    if (!engine.started) engine.setup();
    while (clock.nowUs() < end) engine.loop();
  } catch (err) {
    if (!(err instanceof Halt)) throw err;
  } finally {
    hal.out.flush();
  }
}
