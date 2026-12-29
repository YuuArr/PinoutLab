// Class bawaan: String, Serial/BluetoothSerial, Servo, WiFi, WiFiClientSecure, UniversalTelegramBot.
import type { CompileBoard } from '../boards';
import type { ByteStream } from '../inputs';
import type { CE, ClassDef, Compiler, Ev, Frame } from './compile';
import { BOOL, CHAR, CSTR, F32, I, STRING, VOID, isText, numText, type CType } from './types';

export const ce = (t: CType, ev: Ev, line: number): CE => ({ t, ev, line });

export function arity(c: Compiler, name: string, args: CE[], min: number, max: number, line: number): void {
  if (args.length < min || args.length > max) {
    const want = min === max ? `${min}` : `${min}–${max}`;
    c.fail(`${name}() butuh ${want} nilai, tetapi diberi ${args.length}.`, line);
  }
}

const num = (c: Compiler, e: CE, t: CType = I(32)) => c.conv(e, t) as (L: Frame) => number;
const str = (c: Compiler, e: CE) => c.text(e) as (L: Frame) => string;

/** Teks untuk print(x) / print(x, format), seperti class Print Arduino. */
export function printText(c: Compiler, args: CE[], line: number, name: string): (L: Frame) => string {
  arity(c, name, args, 1, 2, line);
  const [x, f] = args;
  if (!f) return str(c, x);
  const fmt = num(c, f);
  if (x.t.k === 'float') return (L) => numText(x.ev(L) as number, x.t, 10, fmt(L));
  if (x.t.k === 'int' || x.t.k === 'bool') {
    const v = num(c, x, x.t.k === 'int' && x.t.bits === 64 ? x.t : I(32, x.t.k === 'int' && x.t.u));
    return (L) => {
      const base = fmt(L);
      return numText(v(L), x.t, base >= 2 && base <= 36 ? base : 10);
    };
  }
  return c.fail(`${name}(nilai, format) hanya untuk angka.`, line);
}

/** printf sederhana: %d %i %u %ld %lu %x %X %o %c %s %f %e %%, lebar dan presisi. */
function formatPrintf(fmt: string, vals: unknown[]): string {
  let k = 0;
  return fmt.replace(/%([-+ 0#]*)(\d*)(?:\.(\d+))?(hh|h|ll|l|z)?([diuxXocsfeEgG%])/g, (_m, flags: string, width: string, prec: string | undefined, _len, conv: string) => {
    if (conv === '%') return '%';
    const v = vals[k++];
    let s: string;
    switch (conv) {
      case 'd':
      case 'i':
        s = String(Math.trunc(Number(v)));
        break;
      case 'u':
        s = String(Number(v) >>> 0);
        break;
      case 'x':
        s = (Number(v) >>> 0).toString(16);
        break;
      case 'X':
        s = (Number(v) >>> 0).toString(16).toUpperCase();
        break;
      case 'o':
        s = (Number(v) >>> 0).toString(8);
        break;
      case 'c':
        s = String.fromCharCode(Number(v) & 0xff);
        break;
      case 's':
        s = String(v);
        if (prec !== undefined) s = s.slice(0, Number(prec));
        break;
      case 'e':
      case 'E':
        s = Number(v).toExponential(prec === undefined ? 6 : Number(prec));
        if (conv === 'E') s = s.toUpperCase();
        break;
      case 'g':
      case 'G':
        s = String(Number(Number(v).toPrecision(prec === undefined ? 6 : Math.max(1, Number(prec)))));
        break;
      default:
        s = Number(v).toFixed(prec === undefined ? 6 : Number(prec));
    }
    if (flags.includes('+') && /^[0-9]/.test(s) && 'dif'.includes(conv)) s = `+${s}`;
    const w = Number(width || 0);
    if (s.length < w) s = flags.includes('-') ? s.padEnd(w) : flags.includes('0') && conv !== 's' ? (s[0] === '-' ? `-${s.slice(1).padStart(w - 1, '0')}` : s.padStart(w, '0')) : s.padStart(w);
    return s;
  });
}

/** Fungsi milik Serial dan BluetoothSerial. */
function streamMethods(stream: ByteStream, board: CompileBoard): ClassDef['methods'] {
  const write = (c: Compiler, text: (L: Frame) => string, line: number, nl: boolean): CE => {
    const rt = c.rt;
    return ce(I(32), (L) => {
      const s = text(L) + (nl ? '\r\n' : '');
      rt.hal!.write(stream, s);
      return s.length;
    }, line);
  };
  const methods: ClassDef['methods'] = {
    begin: (_s, args, line, c) => {
      if (stream === 'bt') {
        arity(c, 'begin', args, 0, 2, line);
        const name = args[0] ? str(c, args[0]) : () => 'ESP32';
        const rt = c.rt;
        return ce(BOOL, (L) => {
          rt.hal!.btBegin(name(L));
          return 1;
        }, line);
      }
      arity(c, 'begin', args, 0, 4, line);
      return ce(VOID, () => undefined, line);
    },
    end: (_s, _a, line) => ce(VOID, () => undefined, line),
    flush: (_s, _a, line) => ce(VOID, () => undefined, line),
    setTimeout: (_s, _a, line) => ce(VOID, () => undefined, line),
    print: (_s, args, line, c) => write(c, printText(c, args, line, 'print'), line, false),
    println: (_s, args, line, c) => (args.length ? write(c, printText(c, args, line, 'println'), line, true) : write(c, () => '', line, true)),
    write: (_s, args, line, c) => {
      arity(c, 'write', args, 1, 1, line);
      const a = args[0];
      if (isText(a.t)) return write(c, str(c, a), line, false);
      const v = num(c, a);
      return write(c, (L) => String.fromCharCode(v(L) & 0xff), line, false);
    },
    available: (_s, _a, line, c) => {
      const rt = c.rt;
      return ce(I(32), () => rt.hal!.available(stream), line);
    },
    read: (_s, _a, line, c) => {
      const rt = c.rt;
      return ce(I(32), () => rt.hal!.read(stream), line);
    },
    peek: (_s, _a, line, c) => {
      const rt = c.rt;
      return ce(I(32), () => rt.hal!.peek(stream), line);
    },
    readString: (_s, _a, line, c) => {
      const rt = c.rt;
      return ce(STRING, () => {
        let s = '';
        for (let ch = rt.hal!.read(stream); ch >= 0; ch = rt.hal!.read(stream)) s += String.fromCharCode(ch);
        return s;
      }, line);
    },
    readStringUntil: (_s, args, line, c) => {
      arity(c, 'readStringUntil', args, 1, 1, line);
      const end = num(c, args[0]);
      const rt = c.rt;
      return ce(STRING, (L) => {
        const stop = end(L);
        let s = '';
        for (let ch = rt.hal!.read(stream); ch >= 0 && ch !== stop; ch = rt.hal!.read(stream)) s += String.fromCharCode(ch);
        return s;
      }, line);
    },
    parseInt: (_s, _a, line, c) => parseNum(c, stream, line, false),
    parseFloat: (_s, _a, line, c) => parseNum(c, stream, line, true),
  };
  if (stream === 'bt') {
    methods.hasClient = (_s, _a, line) => ce(BOOL, () => 1, line);
    methods.connected = (_s, _a, line) => ce(BOOL, () => 1, line);
  }
  if (board === 'esp32') {
    methods.printf = (_s, args, line, c) => {
      if (!args.length || !isText(args[0].t)) c.fail('printf butuh teks format di depan, mis. Serial.printf("Nilai: %d\\n", x);', line);
      const f = str(c, args[0]);
      const vals = args.slice(1).map((a) => (isText(a.t) ? str(c, a) : a.ev));
      return write(c, (L) => formatPrintf(f(L), vals.map((v) => v(L))), line, false);
    };
  }
  return methods;
}

function parseNum(c: Compiler, stream: ByteStream, line: number, float: boolean): CE {
  const rt = c.rt;
  return ce(float ? F32 : I(32), () => {
    const hal = rt.hal!;
    let s = '';
    for (;;) {
      const ch = hal.peek(stream);
      if (ch < 0) break;
      const k = String.fromCharCode(ch);
      const ok = /[0-9]/.test(k) || (k === '-' && s === '') || (float && k === '.' && !s.includes('.'));
      if (ok) {
        s += k;
        hal.read(stream);
      } else if (s && s !== '-') break;
      else hal.read(stream);
    }
    const v = float ? Math.fround(parseFloat(s)) : parseInt(s, 10);
    return Number.isFinite(v) ? (float ? v : v | 0) : 0;
  }, line);
}

/** Objek tanpa keadaan (Serial, WiFi, WiFiClientSecure). */
const stateless = (): ClassDef['construct'] => () => () => ({});

export function serialClass(board: CompileBoard): ClassDef {
  return { construct: stateless(), methods: streamMethods('serial', board) };
}

/** Serial2 ESP32 (RX2 GPIO16, TX2 GPIO17). */
export function serial2Class(): ClassDef {
  return { construct: stateless(), methods: streamMethods('serial2', 'esp32') };
}

export function btClass(): ClassDef {
  return { construct: stateless(), methods: streamMethods('bt', 'esp32') };
}

export function stringClass(): ClassDef {
  const mut = (c: Compiler, self: CE, name: string, line: number) => {
    if (!self.set || self.t.k !== 'String') c.fail(`${name}() mengubah isi String, jadi hanya bisa dipakai pada variabel String.`, line);
    return self.set;
  };
  const s = (self: CE) => self.ev as (L: Frame) => string;
  const pat = (c: Compiler, e: CE) => (e.t.k === 'int' && e.t.char ? (L: Frame) => String.fromCharCode((e.ev(L) as number) & 0xff) : str(c, e));
  const atol = (x: string) => {
    const m = /^\s*[-+]?\d+/.exec(x);
    return m ? parseInt(m[0], 10) | 0 : 0;
  };
  const atof = (x: string) => {
    const m = /^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/.exec(x);
    return m ? parseFloat(m[0]) : 0;
  };
  const mutate = (fn: (v: string, L: Frame) => string) => (self: CE, args: CE[], line: number, c: Compiler, name: string) => {
    const set = mut(c, self, name, line);
    const get = s(self);
    return ce(VOID, (L) => {
      set(L, fn(get(L), L));
    }, line);
  };
  return {
    construct: () => () => ({}),
    methods: {
      length: (self, args, line, c) => {
        arity(c, 'length', args, 0, 0, line);
        const g = s(self);
        return ce(I(32, true), (L) => g(L).length, line);
      },
      c_str: (self, _a, line) => ce(CSTR, self.ev, line),
      toString: (self: CE, _a: CE[], line: number) => ce(STRING, self.ev, line),
      charAt: (self, args, line, c) => {
        arity(c, 'charAt', args, 1, 1, line);
        const g = s(self);
        const i = num(c, args[0]);
        return ce(CHAR, (L) => {
          const v = g(L);
          const k = i(L);
          return k >= 0 && k < v.length ? v.charCodeAt(k) : 0;
        }, line);
      },
      setCharAt: (self, args, line, c) => {
        arity(c, 'setCharAt', args, 2, 2, line);
        const i = num(c, args[0]);
        const ch = num(c, args[1]);
        return mutate((v, L) => {
          const k = i(L);
          return k >= 0 && k < v.length ? v.slice(0, k) + String.fromCharCode(ch(L) & 0xff) + v.slice(k + 1) : v;
        })(self, args, line, c, 'setCharAt');
      },
      concat: (self, args, line, c) => {
        arity(c, 'concat', args, 1, 1, line);
        const t = str(c, args[0]);
        return mutate((v, L) => v + t(L))(self, args, line, c, 'concat');
      },
      equals: (self, args, line, c) => {
        arity(c, 'equals', args, 1, 1, line);
        const g = s(self);
        const o = str(c, args[0]);
        return ce(BOOL, (L) => (g(L) === o(L) ? 1 : 0), line);
      },
      equalsIgnoreCase: (self, args, line, c) => {
        arity(c, 'equalsIgnoreCase', args, 1, 1, line);
        const g = s(self);
        const o = str(c, args[0]);
        return ce(BOOL, (L) => (g(L).toLowerCase() === o(L).toLowerCase() ? 1 : 0), line);
      },
      compareTo: (self, args, line, c) => {
        arity(c, 'compareTo', args, 1, 1, line);
        const g = s(self);
        const o = str(c, args[0]);
        return ce(I(32), (L) => (g(L) < o(L) ? -1 : g(L) > o(L) ? 1 : 0), line);
      },
      startsWith: (self, args, line, c) => {
        arity(c, 'startsWith', args, 1, 1, line);
        const g = s(self);
        const o = str(c, args[0]);
        return ce(BOOL, (L) => (g(L).startsWith(o(L)) ? 1 : 0), line);
      },
      endsWith: (self, args, line, c) => {
        arity(c, 'endsWith', args, 1, 1, line);
        const g = s(self);
        const o = str(c, args[0]);
        return ce(BOOL, (L) => (g(L).endsWith(o(L)) ? 1 : 0), line);
      },
      indexOf: (self, args, line, c) => {
        arity(c, 'indexOf', args, 1, 2, line);
        const g = s(self);
        const p = pat(c, args[0]);
        const from = args[1] ? num(c, args[1]) : () => 0;
        return ce(I(32), (L) => g(L).indexOf(p(L), from(L)), line);
      },
      lastIndexOf: (self, args, line, c) => {
        arity(c, 'lastIndexOf', args, 1, 1, line);
        const g = s(self);
        const p = pat(c, args[0]);
        return ce(I(32), (L) => g(L).lastIndexOf(p(L)), line);
      },
      substring: (self, args, line, c) => {
        arity(c, 'substring', args, 1, 2, line);
        const g = s(self);
        const a = num(c, args[0]);
        const b = args[1] ? num(c, args[1]) : undefined;
        return ce(STRING, (L) => {
          const v = g(L);
          let x = a(L);
          let y = b ? b(L) : v.length;
          if (x > y) [x, y] = [y, x];
          return v.slice(Math.max(0, Math.min(x, v.length)), Math.max(0, Math.min(y, v.length)));
        }, line);
      },
      trim: (self, args, line, c) => mutate((v) => v.trim())(self, args, line, c, 'trim'),
      toUpperCase: (self, args, line, c) => mutate((v) => v.toUpperCase())(self, args, line, c, 'toUpperCase'),
      toLowerCase: (self, args, line, c) => mutate((v) => v.toLowerCase())(self, args, line, c, 'toLowerCase'),
      replace: (self, args, line, c) => {
        arity(c, 'replace', args, 2, 2, line);
        const a = pat(c, args[0]);
        const b = pat(c, args[1]);
        return mutate((v, L) => {
          const f = a(L);
          return f ? v.split(f).join(b(L)) : v;
        })(self, args, line, c, 'replace');
      },
      remove: (self, args, line, c) => {
        arity(c, 'remove', args, 1, 2, line);
        const i = num(c, args[0]);
        const n = args[1] ? num(c, args[1]) : () => Number.MAX_SAFE_INTEGER;
        return mutate((v, L) => {
          const k = i(L);
          return k >= v.length || k < 0 ? v : v.slice(0, k) + v.slice(k + Math.max(0, n(L)));
        })(self, args, line, c, 'remove');
      },
      toInt: (self, _a, line) => {
        const g = s(self);
        return ce(I(32), (L) => atol(g(L)), line);
      },
      toFloat: (self, _a, line) => {
        const g = s(self);
        return ce(F32, (L) => Math.fround(atof(g(L))), line);
      },
      toDouble: (self, _a, line, c) => {
        const g = s(self);
        return ce(c.bt.doubleBits === 32 ? F32 : { k: 'float', bits: 64 }, (L) => atof(g(L)), line);
      },
      isEmpty: (self, _a, line) => {
        const g = s(self);
        return ce(BOOL, (L) => (g(L).length === 0 ? 1 : 0), line);
      },
    },
  };
}

interface ServoState {
  pin: number;
  min: number;
  max: number;
  hz: number;
  us: number;
  angle: number;
}

export function servoClass(board: CompileBoard): ClassDef {
  const MIN = board === 'esp32' ? 500 : 544;
  const MAX = 2400;
  const self = (e: CE) => e.ev as (L: Frame) => ServoState;
  const apply = (c: Compiler, sv: ServoState) => {
    if (sv.pin >= 0) c.rt.hal!.pwm(sv.pin, sv.hz, (sv.us * sv.hz) / 1e6);
  };
  const writeUs = (c: Compiler, sv: ServoState, us: number) => {
    sv.us = board === 'esp32' ? us : Math.max(sv.min, Math.min(sv.max, us));
    apply(c, sv);
  };
  return {
    construct: () => () => ({ pin: -1, min: MIN, max: MAX, hz: 50, us: 1500, angle: 90 }) satisfies ServoState,
    methods: {
      attach: (e, args, line, c) => {
        arity(c, 'attach', args, 1, 3, line);
        const g = self(e);
        const [p, lo, hi] = args.map((a) => num(c, a));
        return ce(I(16), (L) => {
          const sv = g(L);
          sv.pin = p(L);
          if (lo) sv.min = lo(L);
          if (hi) sv.max = hi(L);
          writeUs(c, sv, sv.us);
          return 1;
        }, line);
      },
      detach: (e, _a, line, c) => {
        const g = self(e);
        return ce(VOID, (L) => {
          const sv = g(L);
          if (sv.pin >= 0) c.rt.hal!.pwm(sv.pin, 0, 0);
          sv.pin = -1;
        }, line);
      },
      setPeriodHertz: (e, args, line, c) => {
        if (board !== 'esp32') c.fail('setPeriodHertz() hanya ada di ESP32Servo.', line);
        arity(c, 'setPeriodHertz', args, 1, 1, line);
        const g = self(e);
        const hz = num(c, args[0]);
        return ce(VOID, (L) => {
          g(L).hz = hz(L);
        }, line);
      },
      write: (e, args, line, c) => {
        arity(c, 'write', args, 1, 1, line);
        const g = self(e);
        const v = num(c, args[0]);
        const limit = board === 'esp32' ? 200 : MIN;
        return ce(VOID, (L) => {
          const sv = g(L);
          const x = v(L);
          if (x < limit) {
            const a = Math.max(0, Math.min(180, x));
            sv.angle = a;
            writeUs(c, sv, sv.min + Math.trunc(((sv.max - sv.min) * a) / 180));
          } else writeUs(c, sv, x);
        }, line);
      },
      writeMicroseconds: (e, args, line, c) => {
        arity(c, 'writeMicroseconds', args, 1, 1, line);
        const g = self(e);
        const v = num(c, args[0]);
        return ce(VOID, (L) => writeUs(c, g(L), v(L)), line);
      },
      read: (e, _a, line) => {
        const g = self(e);
        return ce(I(32), (L) => {
          const sv = g(L);
          if (board === 'esp32') return sv.angle;
          return Math.trunc(((sv.us + 1 - sv.min) * 180) / (sv.max - sv.min));
        }, line);
      },
      readMicroseconds: (e, _a, line) => {
        const g = self(e);
        return ce(I(32), (L) => g(L).us, line);
      },
      attached: (e, _a, line) => {
        const g = self(e);
        return ce(BOOL, (L) => (g(L).pin >= 0 ? 1 : 0), line);
      },
    },
  };
}

export function wifiClass(): ClassDef {
  const k = (t: CType, v: unknown) => (_s: CE, _a: CE[], line: number) => ce(t, () => v, line);
  return {
    construct: stateless(),
    methods: {
      begin: (_s, args, line, c) => {
        arity(c, 'begin', args, 1, 2, line);
        const ssid = str(c, args[0]);
        const rt = c.rt;
        return ce(VOID, (L) => rt.hal!.wifiBegin(ssid(L)), line);
      },
      status: (_s, _a, line, c) => {
        const rt = c.rt;
        return ce(I(32), () => rt.hal!.wifiStatus(), line);
      },
      isConnected: (_s, _a, line, c) => {
        const rt = c.rt;
        return ce(BOOL, () => (rt.hal!.wifiStatus() === 3 ? 1 : 0), line);
      },
      SSID: (_s, _a, line, c) => {
        const rt = c.rt;
        return ce(STRING, () => rt.hal!.wifiSsid(), line);
      },
      localIP: (_s, _a, line, c) => {
        const rt = c.rt;
        return ce(STRING, () => rt.hal!.wifiIp(false), line);
      },
      softAP: (_s, args, line, c) => {
        arity(c, 'softAP', args, 1, 5, line);
        const ssid = str(c, args[0]);
        const rt = c.rt;
        return ce(BOOL, (L) => {
          rt.hal!.wifiAp(ssid(L));
          return 1;
        }, line);
      },
      softAPIP: (_s, _a, line, c) => {
        const rt = c.rt;
        return ce(STRING, () => rt.hal!.wifiIp(true), line);
      },
      RSSI: k(I(32), -55),
      mode: k(BOOL, 1),
      disconnect: k(BOOL, 1),
      setSleep: k(BOOL, 1),
    },
  };
}

export function clientClass(): ClassDef {
  const noop = (_s: CE, _a: CE[], line: number) => ce(VOID, () => undefined, line);
  return { construct: stateless(), methods: { setInsecure: noop, setCACert: noop, setTrustAnchors: noop } };
}

const MAX_MESSAGES = 8;

export function telegramMessageClass(): ClassDef {
  return {
    fields: { text: STRING, chat_id: STRING, chat_title: STRING, from_id: STRING, from_name: STRING, date: STRING, type: STRING, message_id: I(32) },
    construct: () => () => blankMessage(),
    methods: {},
  };
}

const blankMessage = () => ({ text: '', chat_id: '', chat_title: '', from_id: '', from_name: '', date: '', type: '', message_id: 0 });

interface BotState {
  messages: ReturnType<typeof blankMessage>[];
  last_message_received: number;
}

export function botClass(): ClassDef {
  return {
    fields: { messages: { k: 'array', of: { k: 'obj', cls: 'telegramMessage' }, n: MAX_MESSAGES }, last_message_received: I(32) },
    construct: (args, line, c) => {
      arity(c, 'UniversalTelegramBot', args, 2, 2, line);
      if (!isText(args[0].t)) c.fail('UniversalTelegramBot butuh token bot (teks) sebagai nilai pertama.', line);
      if (args[1].t.k !== 'obj') c.fail('UniversalTelegramBot butuh objek WiFiClientSecure sebagai nilai kedua.', line);
      return () => ({ messages: Array.from({ length: MAX_MESSAGES }, blankMessage), last_message_received: 0 }) satisfies BotState;
    },
    methods: {
      sendMessage: (_s, args, line, c) => {
        arity(c, 'sendMessage', args, 2, 3, line);
        const chat = str(c, args[0]);
        const text = str(c, args[1]);
        const rt = c.rt;
        return ce(BOOL, (L) => (rt.hal!.tgSend(chat(L), text(L)) ? 1 : 0), line);
      },
      sendChatAction: (_s, _a, line) => ce(BOOL, () => 1, line),
      getUpdates: (self, args, line, c) => {
        arity(c, 'getUpdates', args, 1, 1, line);
        const off = args[0].ev;
        const g = self.ev as (L: Frame) => BotState;
        const rt = c.rt;
        return ce(I(32), (L) => {
          off(L);
          const bot = g(L);
          const got = rt.hal!.tgUpdates(MAX_MESSAGES);
          got.forEach((m, i) => {
            bot.last_message_received = (bot.last_message_received + 1) | 0;
            bot.messages[i] = { ...blankMessage(), text: m.text, chat_id: m.chat, from_id: m.chat, from_name: m.from, type: 'message', message_id: bot.last_message_received };
          });
          return got.length;
        }, line);
      },
    },
  };
}
