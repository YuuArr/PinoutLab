// Web server tiruan di board (pustaka WebServer.h ESP32): perutean, argumen, dan balasan.
// Dipakai mesin wasm dan penerjemah; browser HP virtual di UI adalah kliennya.
import type { HttpIn, InputChannel } from './inputs';
import type { SimEvent } from './protocol';

export type RouteMethod = 'ANY' | 'GET' | 'POST';

/** Alamat IP board di jaringan WiFi rumah dan saat menjadi access point. */
export const STA_IP = '192.168.1.50';
export const AP_IP = '192.168.4.1';

/** Path dan argumen query (sudah didekode) dari alamat yang diketik atau diklik di browser HP. */
export function parseHttpUrl(url: string): { path: string; args: [string, string][] } {
  const rest = url.replace(/^https?:\/\/[^/]*/i, '');
  const [rawPath, query = ''] = rest.split('?', 2);
  const path = `/${rawPath.replace(/^\/+/, '')}`;
  return { path: decodePart(path), args: parseQuery(query) };
}

/** Pasangan nama=nilai dari query atau formulir application/x-www-form-urlencoded. */
export function parseQuery(q: string): [string, string][] {
  return q
    .split('&')
    .filter(Boolean)
    .map((kv) => {
      const i = kv.indexOf('=');
      return i < 0 ? [decodePart(kv), ''] : [decodePart(kv.slice(0, i)), decodePart(kv.slice(i + 1))];
    });
}

function decodePart(s: string): string {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
}

interface Route {
  path: string;
  method: RouteMethod;
}

/** Keadaan web server satu board. Nomor handler dikembalikan ke kode board yang memanggilnya. */
export class WebHost {
  private readonly routes: Route[] = [];
  private notFoundIndex = -1;
  private started = false;
  private current?: HttpIn;
  private responded = false;
  private location?: string;

  constructor(
    private readonly inputs: InputChannel,
    private readonly emit: (e: SimEvent) => void,
    private readonly online: () => boolean,
  ) {}

  /** server.on(path, [metode], handler) → nomor handler. */
  route(path: string, method: RouteMethod): number {
    this.routes.push({ path, method });
    return this.routes.length - 1;
  }

  /** server.onNotFound(handler) → nomor handler. */
  notFound(): number {
    this.notFoundIndex = this.routes.length + 1000;
    return this.notFoundIndex;
  }

  begin(ip: string): void {
    this.started = true;
    this.emit({ t: 'web', ip });
  }

  /**
   * server.handleClient(): ambil satu permintaan. Hasil = nomor handler yang harus dijalankan,
   * atau -1 bila tidak ada permintaan (atau sudah dijawab 404 otomatis).
   */
  next(): number {
    if (!this.started || !this.online()) return -1;
    const r = this.inputs.httpPeek();
    if (!r) return -1;
    this.current = r;
    this.responded = false;
    this.location = undefined;
    const i = this.routes.findIndex((x) => x.path === r.path && (x.method === 'ANY' || x.method === r.method));
    if (i >= 0) return i;
    if (this.notFoundIndex >= 0) return this.notFoundIndex;
    this.send(404, 'text/plain', `Not found: ${r.path}`);
    this.done();
    return -1;
  }

  arg(name: string): string | undefined {
    return this.current?.args.find(([n]) => n === name)?.[1];
  }
  argCount(): number {
    return this.current?.args.length ?? 0;
  }
  argAt(i: number): [string, string] {
    return this.current?.args[i] ?? ['', ''];
  }
  uri(): string {
    return this.current?.path ?? '';
  }
  method(): 'GET' | 'POST' {
    return this.current?.method ?? 'GET';
  }

  header(name: string, value: string): void {
    if (name.toLowerCase() === 'location') this.location = value;
  }

  send(status: number, type: string, body: string): void {
    if (!this.current || this.responded) return;
    this.responded = true;
    const e: SimEvent = { t: 'http', id: this.current.id, status, type, body };
    this.emit(this.location === undefined ? e : { ...e, location: this.location });
  }

  /** Handler selesai: jawab 500 bila lupa server.send(), lalu buang permintaan dari antrean. */
  done(): void {
    if (!this.current) return;
    if (!this.responded) this.send(500, 'text/plain', `Handler untuk ${this.current.path} selesai tanpa memanggil server.send(), jadi browser tidak mendapat jawaban.`);
    this.inputs.httpPop();
    this.current = undefined;
  }
}
