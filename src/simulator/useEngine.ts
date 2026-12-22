import { useCallback, useEffect, useRef, useState } from 'react';
import type { PartState } from '../art/types';
import type { Circuit } from '../circuit/types';
import type { EngineBoard, SimEvent, StartMessage } from '../sim/protocol';
import { SharedInputs, createInputBuffer } from '../sim/sharedInputs';

export type RunStatus = 'idle' | 'compiling' | 'running' | 'stopped';

export interface ChatLine {
  who: 'board' | 'user';
  text: string;
}

export interface EngineView {
  status: RunStatus;
  statusText: string;
  parts: Record<string, PartState>;
  serial: string;
  bt: ChatLine[];
  btName?: string;
  telegram: ChatLine[];
  wifi?: { ssid: string; connected: boolean };
  warnings: string[];
  error?: string;
}

/** Status saat kode dijalankan penerjemah di browser. */
export const INTERPRET_STATUS = 'Berjalan (penerjemah di browser)';

const EMPTY: EngineView = { status: 'idle', statusText: '', parts: {}, serial: '', bt: [], telegram: [], warnings: [] };
/** Serial Monitor menyimpan paling banyak 20 000 karakter terakhir. */
const SERIAL_LIMIT = 20_000;
/** Pesan worker digabung dan digambar paling sering sekali per frame. */
const FLUSH_MS = 50;

/** Satu baris chat per println: potongan print() digabung sampai bertemu baris baru. */
export function appendBoardText(lines: ChatLine[], text: string): ChatLine[] {
  const out = [...lines];
  let rest = text;
  const last = out[out.length - 1];
  if (last?.who === 'board' && !last.text.endsWith('\n')) {
    out[out.length - 1] = { who: 'board', text: last.text + rest };
    rest = '';
  }
  if (rest) out.push({ who: 'board', text: rest });
  return out.slice(-200);
}

function apply(v: EngineView, e: SimEvent): EngineView {
  switch (e.t) {
    case 'state':
      return { ...v, parts: e.parts };
    case 'serial':
      return { ...v, serial: (v.serial + e.text).slice(-SERIAL_LIMIT) };
    case 'bt':
      return { ...v, bt: appendBoardText(v.bt, e.text) };
    case 'bt-begin':
      return { ...v, btName: e.name };
    case 'wifi':
      return { ...v, wifi: { ssid: e.ssid, connected: e.connected } };
    case 'telegram':
      return { ...v, telegram: [...v.telegram, { who: 'board' as const, text: e.text }].slice(-200) };
    case 'warn':
      return v.warnings.includes(e.message) ? v : { ...v, warnings: [...v.warnings, e.message] };
    case 'error':
      return { ...v, error: e.message };
    case 'status':
      return { ...v, statusText: e.text };
    case 'stopped':
      return { ...v, status: 'stopped', statusText: e.reason === 'error' ? 'Berhenti karena error' : 'Program selesai' };
    default:
      return v;
  }
}

export interface StartParams {
  board: EngineBoard;
  program: Uint8Array | string;
  /** Jalankan kode sumber dengan penerjemah di browser (tanpa server kompilasi). */
  interpret?: boolean;
  circuit: Circuit;
  boardId: string;
}

/** Mengelola worker simulasi dan masukan bersama (SharedArrayBuffer). */
export function useEngine() {
  const [view, setView] = useState<EngineView>(EMPTY);
  const worker = useRef<Worker | null>(null);
  const inputs = useRef<SharedInputs | null>(null);
  const queue = useRef<SimEvent[]>([]);
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    timer.current = undefined;
    const events = queue.current;
    queue.current = [];
    if (events.length) setView((v) => events.reduce(apply, v));
  }, []);

  const stop = useCallback((statusText = 'Dihentikan') => {
    worker.current?.terminate();
    worker.current = null;
    inputs.current = null;
    flush();
    setView((v) => (v.status === 'running' || v.status === 'compiling' ? { ...v, status: 'stopped', statusText } : v));
  }, [flush]);

  const start = useCallback((p: StartParams) => {
    worker.current?.terminate();
    const sab = createInputBuffer();
    const partIds = p.circuit.parts.map((x) => x.id);
    inputs.current = new SharedInputs(sab, partIds);
    const w = new Worker(new URL('../sim/worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<SimEvent>) => {
      queue.current.push(e.data);
      if (timer.current === undefined) timer.current = window.setTimeout(flush, FLUSH_MS);
    };
    w.onerror = (e) => {
      setView((v) => ({ ...v, status: 'stopped', error: `Simulasi gagal dimuat: ${e.message || 'worker error'}` }));
    };
    worker.current = w;
    setView({ ...EMPTY, status: 'running', statusText: p.interpret ? INTERPRET_STATUS : 'Berjalan' });
    const msg: StartMessage = { t: 'start', ...p, inputs: sab, partIds };
    w.postMessage(msg);
  }, [flush]);

  useEffect(() => () => worker.current?.terminate(), []);

  /** Hentikan dan kosongkan semua keluaran (Serial, HP, Telegram, peringatan, error). */
  const clear = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    inputs.current = null;
    queue.current = [];
    setView(EMPTY);
  }, []);

  const setCompiling = useCallback((text: string) => setView((v) => ({ ...v, status: 'compiling', statusText: text, error: undefined })), []);
  const setError = useCallback((error: string) => setView((v) => ({ ...v, status: 'idle', statusText: '', error })), []);
  const userLine = useCallback((kind: 'bt' | 'telegram', text: string) => setView((v) => ({ ...v, [kind]: [...v[kind], { who: 'user', text }] })), []);

  return { view, start, stop, clear, setCompiling, setError, userLine, inputs };
}
