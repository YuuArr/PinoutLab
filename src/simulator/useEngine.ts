import type { PrefData } from '../sim/prefs';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PartState } from '../art/types';
import type { Circuit } from '../circuit/types';
import type { SerialLink } from '../sim/dual';
import type { ByteStream, HttpIn, TelegramIn } from '../sim/inputs';
import type { EngineBoard, SimEvent, StartMessage } from '../sim/protocol';
import { inputIds } from '../sim/inputIds';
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
  /** Serial Monitor per board (rangkaian dua board); kunci = id board. */
  serialBy: Record<string, string>;
  /** Serial ditambah log aktivitas pin per board; baris log diawali TRACE_MARK. */
  logBy: Record<string, string>;
  bt: ChatLine[];
  btName?: string;
  telegram: ChatLine[];
  wifi?: { ssid: string; connected: boolean };
  /** Alamat IP web server board setelah server.begin(). */
  web?: string;
  /** Isi Preferences terbaru dari board utama. */
  prefs?: PrefData;
  warnings: string[];
  error?: string;
}

/** Status saat kode dijalankan penerjemah di browser. */
export const INTERPRET_STATUS = 'Berjalan (penerjemah di browser)';

const EMPTY: EngineView = { status: 'idle', statusText: '', parts: {}, serial: '', serialBy: {}, logBy: {}, bt: [], telegram: [], warnings: [] };
/** Serial Monitor menyimpan paling banyak 20 000 karakter terakhir. */
const SERIAL_LIMIT = 20_000;
/** Log Serial + aktivitas pin menyimpan paling banyak 40 000 karakter terakhir. */
const LOG_LIMIT = 40_000;
/** Penanda awal baris log aktivitas pin di dalam teks log. */
export const TRACE_MARK = '\u0001';

/** Tambahkan baris log pin; baris Serial yang masih terkirim tetap utuh dan pindah ke bawahnya. */
export function appendTrace(log: string, lines: readonly string[]): string {
  const cut = log.lastIndexOf('\n') + 1;
  return (log.slice(0, cut) + lines.map((l) => `${TRACE_MARK}${l}\n`).join('') + log.slice(cut)).slice(-LOG_LIMIT);
}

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

/** Pesan worker beserta asalnya (board mana, board utama atau bukan, part yang dimilikinya). */
interface Tagged {
  e: SimEvent;
  boardId: string;
  primary: boolean;
  owned?: ReadonlySet<string>;
}

function applyTagged(v: EngineView, { e, boardId, primary, owned }: Tagged): EngineView {
  if (e.t === 'state' && owned) {
    const mine = Object.fromEntries(Object.entries(e.parts).filter(([id]) => owned.has(id)));
    return { ...v, parts: { ...v.parts, ...mine } };
  }
  if (e.t === 'serial') {
    const text = ((v.serialBy[boardId] ?? '') + e.text).slice(-SERIAL_LIMIT);
    const serialBy = { ...v.serialBy, [boardId]: text };
    const logBy = { ...v.logBy, [boardId]: ((v.logBy[boardId] ?? '') + e.text).slice(-LOG_LIMIT) };
    return primary ? { ...v, serial: text, serialBy, logBy } : { ...v, serialBy, logBy };
  }
  if (e.t === 'trace') return { ...v, logBy: { ...v.logBy, [boardId]: appendTrace(v.logBy[boardId] ?? '', e.lines) } };
  // Board kedua tidak mengubah status keseluruhan kecuali error.
  if (!primary && (e.t === 'status' || e.t === 'stopped') && !(e.t === 'stopped' && e.reason === 'error')) return v;
  if (!primary && e.t === 'prefs') return v;
  return apply(v, e);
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
    case 'web':
      return { ...v, web: e.ip };
    case 'prefs':
      return { ...v, prefs: e.data };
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
  /** Isi Preferences dari run sebelumnya. */
  prefs?: PrefData;
}

/** Rangkaian dua board: sambungan Serial dan pemilik tiap komponen. */
export interface MultiOptions {
  links: SerialLink[];
  owners: Record<string, string>;
}

/** Masukan dari UI: slider dan tombol ke semua board, teks Serial/HP/Telegram ke board utama. */
export class EngineInputs {
  constructor(private readonly boards: SharedInputs[]) {}
  setValue(id: string, v: number): void {
    this.boards.forEach((b) => b.setValue(id, v));
  }
  setPressed(id: string, down: boolean): void {
    this.boards.forEach((b) => b.setPressed(id, down));
  }
  push(stream: ByteStream, text: string, board = 0): boolean {
    return this.boards[board]?.push(stream, text) ?? false;
  }
  pushTelegram(m: TelegramIn): boolean {
    return this.boards[0].pushTelegram(m);
  }
  pushHttp(r: HttpIn): boolean {
    return this.boards[0].pushHttp(r);
  }
}

/** Jawaban web server board untuk Browser HP. */
export interface HttpReply {
  status: number;
  type: string;
  body: string;
  location?: string;
}

/** Batas tunggu jawaban web server (waktu nyata). */
const HTTP_TIMEOUT_MS = 5000;

interface PendingHttp {
  resolve: (r: HttpReply) => void;
  reject: (e: Error) => void;
  timer: number;
}

/** Mengelola worker simulasi (satu per board) dan masukan bersama (SharedArrayBuffer). */
export function useEngine() {
  const [view, setView] = useState<EngineView>(EMPTY);
  const workers = useRef<Worker[]>([]);
  const inputs = useRef<EngineInputs | null>(null);
  const queue = useRef<Tagged[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef(new Map<number, PendingHttp>());
  const nextHttp = useRef(1);

  const dropPending = (reason: string) => {
    for (const p of pending.current.values()) {
      window.clearTimeout(p.timer);
      p.reject(new Error(reason));
    }
    pending.current.clear();
  };

  const flush = useCallback(() => {
    timer.current = undefined;
    const events = queue.current;
    queue.current = [];
    if (events.length) setView((v) => events.reduce(applyTagged, v));
  }, []);

  const terminate = () => {
    dropPending('Simulasi dihentikan, jadi board tidak bisa menjawab.');
    workers.current.forEach((w) => w.terminate());
    workers.current = [];
    inputs.current = null;
  };

  const stop = useCallback((statusText = 'Dihentikan') => {
    terminate();
    flush();
    setView((v) => (v.status === 'running' || v.status === 'compiling' ? { ...v, status: 'stopped', statusText } : v));
  }, [flush]);

  /** Jalankan satu board, atau beberapa board bersama (board pertama = utama). */
  const start = useCallback((boards: StartParams | StartParams[], multi?: MultiOptions) => {
    terminate();
    const list = Array.isArray(boards) ? boards : [boards];
    const partIds = inputIds(list[0].circuit);
    const sabs = list.map(() => createInputBuffer());
    const shared = sabs.map((sab) => new SharedInputs(sab, partIds));
    inputs.current = new EngineInputs(shared);
    const index = new Map(list.map((p, i) => [p.boardId, i]));
    list.forEach((p, i) => {
      const owned = multi ? new Set(Object.entries(multi.owners).filter(([, b]) => b === p.boardId).map(([id]) => id)) : undefined;
      const relays = multi?.links.filter((l) => l.from === p.boardId) ?? [];
      const w = new Worker(new URL('../sim/worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<SimEvent>) => {
        const ev = e.data;
        // Kabel TX → RX antar board: teruskan byte saat itu juga.
        if (ev.t === 'serial' || ev.t === 'uart2') {
          for (const l of relays) if (l.out === ev.t) shared[index.get(l.to)!]?.push(l.in, ev.text);
        }
        if (ev.t === 'uart2') return;
        if (ev.t === 'http') {
          const p = pending.current.get(ev.id);
          if (p) {
            pending.current.delete(ev.id);
            window.clearTimeout(p.timer);
            p.resolve({ status: ev.status, type: ev.type, body: ev.body, location: ev.location });
          }
          return;
        }
        queue.current.push({ e: ev, boardId: p.boardId, primary: i === 0, owned });
        if (timer.current === undefined) timer.current = window.setTimeout(flush, FLUSH_MS);
      };
      w.onerror = (e) => {
        setView((v) => ({ ...v, status: 'stopped', error: `Simulasi gagal dimuat: ${e.message || 'worker error'}` }));
      };
      workers.current.push(w);
      const msg: StartMessage = { t: 'start', ...p, inputs: sabs[i], partIds };
      w.postMessage(msg);
    });
    setView({ ...EMPTY, status: 'running', statusText: list.some((p) => p.interpret) ? INTERPRET_STATUS : 'Berjalan' });
  }, [flush]);

  useEffect(() => () => workers.current.forEach((w) => w.terminate()), []);

  /** Hentikan dan kosongkan semua keluaran (Serial, HP, Telegram, peringatan, error). */
  const clear = useCallback(() => {
    terminate();
    queue.current = [];
    setView(EMPTY);
  }, []);

  const setCompiling = useCallback((text: string) => setView((v) => ({ ...v, status: 'compiling', statusText: text, error: undefined })), []);
  const setError = useCallback((error: string) => setView((v) => ({ ...v, status: 'idle', statusText: '', error })), []);
  const userLine = useCallback((kind: 'bt' | 'telegram', text: string) => setView((v) => ({ ...v, [kind]: [...v[kind], { who: 'user', text }] })), []);

  /** Kirim permintaan dari Browser HP ke web server board utama. */
  const requestHttp = useCallback((req: Omit<HttpIn, 'id'>): Promise<HttpReply> => {
    const shared = inputs.current;
    if (!shared) return Promise.reject(new Error('Simulasi belum berjalan. Tekan Jalankan dulu.'));
    const id = nextHttp.current++;
    if (!shared.pushHttp({ ...req, id })) return Promise.reject(new Error('Antrean permintaan penuh. Tunggu sebentar lalu coba lagi.'));
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pending.current.delete(id);
        reject(new Error('Board tidak menjawab dalam 5 detik. Pastikan server.handleClient() dipanggil di loop() tanpa delay() panjang.'));
      }, HTTP_TIMEOUT_MS);
      pending.current.set(id, { resolve, reject, timer });
    });
  }, []);

  return { view, start, stop, clear, setCompiling, setError, userLine, inputs, requestHttp };
}
