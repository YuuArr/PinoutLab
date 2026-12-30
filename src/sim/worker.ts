// Worker simulasi: menjalankan satu program sampai dihentikan dengan terminate().
import { SimBus } from './bus';
import { NEEDS_POWER, powerHint } from './power';
import { RealClock } from './clock';
import type { SimEvent, StartMessage } from './protocol';
import { SharedInputs } from './sharedInputs';

interface WorkerScope {
  postMessage(message: SimEvent): void;
  onmessage: ((e: MessageEvent<StartMessage>) => void) | null;
}
const scope = self as unknown as WorkerScope;

/** Potongan waktu AVR per langkah; setelahnya worker menyamakan diri dengan waktu nyata. */
const AVR_SLICE_MS = 10;

const emit = (e: SimEvent) => scope.postMessage(e);
const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

async function start(m: StartMessage): Promise<void> {
  const inputs = new SharedInputs(m.inputs, m.partIds);
  const bus = new SimBus(m.circuit, m.boardId);
  const clock = new RealClock(new Int32Array(new SharedArrayBuffer(4)));
  // Seperti board asli: tanpa daya, program tidak berjalan sama sekali.
  const boardType = m.circuit.parts.find((p) => p.id === m.boardId)?.type;
  if (boardType && NEEDS_POWER.has(boardType) && !bus.boardPowered()) {
    emit({ t: 'error', message: powerHint(boardType) });
    emit({ t: 'stopped', reason: 'error' });
    return;
  }
  if (m.interpret && m.board !== 'pi') {
    const { createInterpreter } = await import('./interp');
    const engine = createInterpreter(m.program as string, m.board, { clock, inputs, bus, emit, prefs: m.prefs });
    if (engine.kind === 'loop') {
      engine.setup();
      for (;;) engine.loop();
    }
    if (engine.main()) emit({ t: 'stopped', reason: 'main() selesai' });
    else emit({ t: 'stopped', reason: 'error' });
    return;
  }
  if (m.board === 'esp32') {
    const { createEsp32 } = await import('./esp32/runtime');
    const engine = await createEsp32(m.program as Uint8Array<ArrayBuffer>, { clock, inputs, bus, emit, prefs: m.prefs });
    engine.setup();
    for (;;) engine.loop();
  }
  if (m.board === 'uno' || m.board === 'atmega328p') {
    const { createAvr } = await import('./avr/runtime');
    const hex = typeof m.program === 'string' ? m.program : new TextDecoder().decode(m.program);
    const engine = createAvr(hex, { inputs, bus, emit }, m.board);
    for (;;) {
      engine.run(AVR_SLICE_MS);
      const ahead = engine.nowUs() - clock.nowUs();
      if (ahead > 0) clock.sleepUs(ahead);
    }
  }
  if (m.board === 'pi') {
    emit({ t: 'status', text: 'Memuat Python (± 10 MB, sekali saja)…' });
    const { createPi } = await import('./pi/runtime');
    const pi = await createPi({ clock, inputs, bus, emit }, { indexURL: '/pyodide/' });
    emit({ t: 'status', text: 'Berjalan' });
    await pi.run(m.program as string);
    return;
  }
}

scope.onmessage = (e: MessageEvent<StartMessage>) => {
  if (e.data?.t !== 'start') return;
  start(e.data).catch((err: unknown) => {
    emit({ t: 'error', message: `Simulasi berhenti: ${message(err)}` });
    emit({ t: 'stopped', reason: 'error' });
  });
};
