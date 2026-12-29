// WebServer.h (ESP32) untuk penerjemah. Rute dan antrean permintaan dipegang WebHost di Hal,
// sama dengan mesin hasil kompilasi, jadi panel Browser HP bekerja untuk keduanya.
import { type CE, type ClassDef, type Compiler, type Frame } from './compile';
import { RunError } from './errors';
import { arity, ce } from './libClasses';
import { BOOL, I, STRING, VOID, isText } from './types';
import type { RouteMethod } from '../webServer';

/** Jeda handleClient() saat tidak ada permintaan, seperti WebServer ESP32 asli. */
const IDLE_HANDLE_US = 1000;

/** Nilai HTTPMethod di WebServer.h ESP32. */
export const HTTP_METHODS: Record<string, number> = { HTTP_ANY: -1, HTTP_DELETE: 0, HTTP_GET: 1, HTTP_HEAD: 2, HTTP_POST: 3, HTTP_PUT: 4 };
const ROUTE_METHOD: Record<number, RouteMethod> = { [-1]: 'ANY', 1: 'GET', 3: 'POST' };

interface ServerState {
  handlers: Map<number, () => void>;
}

type Callback = (L: Frame) => () => void;

const text = (c: Compiler, e: CE) => c.text(e) as (L: Frame) => string;
const int = (c: Compiler, e: CE) => c.conv(e, I(32)) as (L: Frame) => number;

function callback(c: Compiler, e: CE, name: string, line: number): Callback {
  if (!(e.t.k === 'obj' && e.t.cls === '(fungsi)')) {
    c.fail(`${name}() butuh nama fungsi tanpa tanda kurung, mis. server.on("/", kirimHalaman).`, line, 'Tulis fungsinya dulu: void kirimHalaman() { server.send(200, "text/html", "..."); }');
  }
  return e.ev as Callback;
}

export function webServerClass(): ClassDef {
  return {
    construct: (args, line, c) => {
      arity(c, 'WebServer', args, 0, 1, line);
      return () => ({ handlers: new Map() }) satisfies ServerState;
    },
    methods: {
      on: (self, args, line, c) => {
        arity(c, 'on', args, 2, 3, line);
        if (!isText(args[0].t)) c.fail('server.on() butuh alamat (path) seperti "/" atau "/data" sebagai nilai pertama.', line);
        const path = text(c, args[0]);
        const method = args.length === 3 ? int(c, args[1]) : () => -1;
        const fn = callback(c, args[args.length - 1], 'server.on', line);
        const g = self.ev as (L: Frame) => ServerState;
        const rt = c.rt;
        return ce(VOID, (L) => {
          const m = method(L);
          const rm = ROUTE_METHOD[m];
          if (!rm) throw new RunError(`Metode HTTP ${m} belum didukung simulator. Gunakan HTTP_GET, HTTP_POST, atau tanpa metode.`, line);
          g(L).handlers.set(rt.hal!.web.route(path(L), rm), fn(L));
        }, line);
      },
      onNotFound: (self, args, line, c) => {
        arity(c, 'onNotFound', args, 1, 1, line);
        const fn = callback(c, args[0], 'server.onNotFound', line);
        const g = self.ev as (L: Frame) => ServerState;
        const rt = c.rt;
        return ce(VOID, (L) => void g(L).handlers.set(rt.hal!.web.notFound(), fn(L)), line);
      },
      begin: (_s, args, line, c) => {
        arity(c, 'begin', args, 0, 1, line);
        const rt = c.rt;
        return ce(VOID, () => rt.hal!.web.begin(rt.hal!.wifiIp(false)), line);
      },
      handleClient: (self, args, line, c) => {
        arity(c, 'handleClient', args, 0, 0, line);
        const g = self.ev as (L: Frame) => ServerState;
        const rt = c.rt;
        return ce(VOID, (L) => {
          const hal = rt.hal!;
          const id = hal.web.next();
          if (id < 0) {
            hal.sleepUs(IDLE_HANDLE_US);
            return;
          }
          g(L).handlers.get(id)?.();
          hal.web.done();
        }, line);
      },
      send: (_s, args, line, c) => {
        arity(c, 'send', args, 1, 3, line);
        const code = int(c, args[0]);
        const type = args[1] ? text(c, args[1]) : () => 'text/plain';
        const body = args[2] ? text(c, args[2]) : () => '';
        const rt = c.rt;
        return ce(VOID, (L) => rt.hal!.web.send(code(L), type(L), body(L)), line);
      },
      sendHeader: (_s, args, line, c) => {
        arity(c, 'sendHeader', args, 2, 3, line);
        const name = text(c, args[0]);
        const value = text(c, args[1]);
        const rt = c.rt;
        return ce(VOID, (L) => rt.hal!.web.header(name(L), value(L)), line);
      },
      arg: (_s, args, line, c) => {
        arity(c, 'arg', args, 1, 1, line);
        const rt = c.rt;
        if (isText(args[0].t)) {
          const name = text(c, args[0]);
          return ce(STRING, (L) => rt.hal!.web.arg(name(L)) ?? '', line);
        }
        const i = int(c, args[0]);
        return ce(STRING, (L) => rt.hal!.web.argAt(i(L))[1], line);
      },
      argName: (_s, args, line, c) => {
        arity(c, 'argName', args, 1, 1, line);
        const i = int(c, args[0]);
        const rt = c.rt;
        return ce(STRING, (L) => rt.hal!.web.argAt(i(L))[0], line);
      },
      args: (_s, args, line, c) => {
        arity(c, 'args', args, 0, 0, line);
        const rt = c.rt;
        return ce(I(32), () => rt.hal!.web.argCount(), line);
      },
      hasArg: (_s, args, line, c) => {
        arity(c, 'hasArg', args, 1, 1, line);
        const name = text(c, args[0]);
        const rt = c.rt;
        return ce(BOOL, (L) => (rt.hal!.web.arg(name(L)) === undefined ? 0 : 1), line);
      },
      uri: (_s, args, line, c) => {
        arity(c, 'uri', args, 0, 0, line);
        const rt = c.rt;
        return ce(STRING, () => rt.hal!.web.uri(), line);
      },
      method: (_s, args, line, c) => {
        arity(c, 'method', args, 0, 0, line);
        const rt = c.rt;
        return ce(I(32), () => HTTP_METHODS[rt.hal!.web.method() === 'POST' ? 'HTTP_POST' : 'HTTP_GET'], line);
      },
      close: (_s, _a, line) => ce(VOID, () => undefined, line),
      stop: (_s, _a, line) => ce(VOID, () => undefined, line),
    },
  };
}
