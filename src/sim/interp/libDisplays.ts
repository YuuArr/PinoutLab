// Class untuk modul tampilan, waktu, dan suhu: Adafruit_SSD1306 (+GFX), RTC_DS3231 + DateTime + TimeSpan,
// TM1637Display, OneWire + DallasTemperature. Perilakunya sama dengan pustaka C++ di compiler/arduino-libs/Rangkai.
import type { CompileBoard } from '../boards';
import { fromSeconds, secondsSince2000 } from '../ds3231';
import type { CE, ClassDef, Compiler, Frame } from './compile';
import { BLACK, Gfx, INVERSE, WHITE } from './gfx';
import { PIN_MODES } from './hal';
import { arity, ce, printText } from './libClasses';
import { BOOL, F32, I, STRING, VOID, isText, type CType } from './types';

type Hal = NonNullable<Compiler['rt']['hal']>;
type Method = ClassDef['methods'][string];
const num = (c: Compiler, e: CE, t: CType = I(32)) => c.conv(e, t) as (L: Frame) => number;

/** Method yang semua argumennya angka; argumen yang tidak ditulis = undefined. */
function nums<S>(name: string, min: number, max: number, t: CType, f: (s: S, v: (number | undefined)[], hal: Hal) => number | void): Method {
  return (e, args, line, c) => {
    arity(c, name, args, min, max, line);
    const vs = args.map((a) => num(c, a, a.t.k === 'float' ? F32 : I(32)));
    const rt = c.rt;
    return ce(t, (L) => {
      const v: (number | undefined)[] = vs.map((g) => g(L));
      while (v.length < max) v.push(undefined);
      return f(e.ev(L) as S, v, rt.hal!) ?? 0;
    }, line);
  };
}

// ---------------------------------------------------------------- OLED SSD1306
interface OledState {
  g: Gfx;
  addr: number;
  contrast: number;
  begun: boolean;
}
/** Byte per transaksi Wire (penyangga 32 byte termasuk byte kontrol). */
const WIRE_CHUNK = 31;

function oledCommands(hal: Hal, s: OledState, cmds: number[]): boolean {
  for (let i = 0; i < cmds.length || i === 0; i += WIRE_CHUNK) {
    if (!hal.i2cWrite(s.addr, [0x00, ...cmds.slice(i, i + WIRE_CHUNK)])) return false;
  }
  return true;
}

function oledFlush(hal: Hal, s: OledState): void {
  if (!oledCommands(hal, s, [0x22, 0x00, 0xff, 0x21, 0x00, s.g.W - 1])) return;
  for (let i = 0; i < s.g.buffer.length; i += WIRE_CHUNK) hal.i2cWrite(s.addr, [0x40, ...s.g.buffer.subarray(i, i + WIRE_CHUNK)]);
}

export function oledClass(): ClassDef {
  const v = (x: number | undefined, d = 0) => x ?? d;
  const draw = (name: string, min: number, max: number, f: (g: Gfx, a: number[]) => void) =>
    nums<OledState>(name, min, max, VOID, (s, a) => f(s.g, a.map((x) => v(x))));
  const text = (name: string, nl: boolean): Method => (e, args, line, c) => {
    const t = args.length ? printText(c, args, line, name) : () => '';
    return ce(I(32), (L) => {
      const s = e.ev(L) as OledState;
      const out = t(L) + (nl ? '\r\n' : '');
      for (const ch of out) s.g.writeChar(ch === '°' ? 247 : ch.charCodeAt(0) & 0xff);
      return out.length;
    }, line);
  };
  return {
    construct: (args, line, c) => {
      arity(c, 'Adafruit_SSD1306', args, 2, 6, line);
      const [w, h] = args.slice(0, 2).map((x) => num(c, x));
      return (L) => ({ g: new Gfx(w(L), h(L)), addr: 0x3c, contrast: 0xcf, begun: false }) satisfies OledState;
    },
    methods: {
      begin: nums<OledState>('begin', 0, 4, BOOL, (s, [vcc, addr], hal) => {
        s.addr = (addr ?? 0x3c) & 0x7f;
        s.g.buffer.fill(0);
        if (!hal.i2cWrite(s.addr, [])) return 0;
        const ext = vcc === 1;
        const H = s.g.H;
        s.contrast = H === 32 ? 0x8f : ext ? 0x9f : 0xcf;
        oledCommands(hal, s, [0xae, 0xd5, 0x80, 0xa8, H - 1, 0xd3, 0x00, 0x40, 0x8d, ext ? 0x10 : 0x14, 0x20, 0x00, 0xa1, 0xc8,
          0xda, H === 32 ? 0x02 : 0x12, 0x81, s.contrast, 0xd9, ext ? 0x22 : 0xf1, 0xdb, 0x40, 0xa4, 0xa6, 0x2e, 0xaf]);
        s.begun = true;
        return 1;
      }),
      display: nums<OledState>('display', 0, 0, VOID, (s, _a, hal) => oledFlush(hal, s)),
      clearDisplay: nums<OledState>('clearDisplay', 0, 0, VOID, (s) => void s.g.buffer.fill(0)),
      invertDisplay: nums<OledState>('invertDisplay', 1, 1, VOID, (s, [i], hal) => void oledCommands(hal, s, [i ? 0xa7 : 0xa6])),
      dim: nums<OledState>('dim', 1, 1, VOID, (s, [d], hal) => void oledCommands(hal, s, [0x81, d ? 0 : s.contrast])),
      ssd1306_command: nums<OledState>('ssd1306_command', 1, 1, VOID, (s, [b], hal) => void oledCommands(hal, s, [v(b) & 0xff])),
      startscrollright: nums<OledState>('startscrollright', 2, 2, VOID, (s, [a, b], hal) => void oledCommands(hal, s, [0x26, 0, v(a), 0, v(b), 0, 0xff, 0x2f])),
      startscrollleft: nums<OledState>('startscrollleft', 2, 2, VOID, (s, [a, b], hal) => void oledCommands(hal, s, [0x27, 0, v(a), 0, v(b), 0, 0xff, 0x2f])),
      startscrolldiagright: nums<OledState>('startscrolldiagright', 2, 2, VOID, (s, [a, b], hal) => void oledCommands(hal, s, [0xa3, 0, s.g.H, 0x29, 0, v(a), 0, v(b), 1, 0x2f])),
      startscrolldiagleft: nums<OledState>('startscrolldiagleft', 2, 2, VOID, (s, [a, b], hal) => void oledCommands(hal, s, [0xa3, 0, s.g.H, 0x2a, 0, v(a), 0, v(b), 1, 0x2f])),
      stopscroll: nums<OledState>('stopscroll', 0, 0, VOID, (s, _a, hal) => void oledCommands(hal, s, [0x2e])),
      drawPixel: draw('drawPixel', 3, 3, (g, [x, y, c]) => g.pixel(x, y, c)),
      drawLine: draw('drawLine', 5, 5, (g, [a, b, x, y, c]) => g.line(a, b, x, y, c)),
      drawFastHLine: draw('drawFastHLine', 4, 4, (g, [x, y, w, c]) => g.hline(x, y, w, c)),
      drawFastVLine: draw('drawFastVLine', 4, 4, (g, [x, y, h, c]) => g.vline(x, y, h, c)),
      drawRect: draw('drawRect', 5, 5, (g, [x, y, w, h, c]) => g.rect(x, y, w, h, c)),
      fillRect: draw('fillRect', 5, 5, (g, [x, y, w, h, c]) => g.fillRect(x, y, w, h, c)),
      fillScreen: draw('fillScreen', 1, 1, (g, [c]) => g.fillRect(0, 0, g.width, g.height, c)),
      drawCircle: draw('drawCircle', 4, 4, (g, [x, y, r, c]) => g.circle(x, y, r, c)),
      fillCircle: draw('fillCircle', 4, 4, (g, [x, y, r, c]) => g.fillCircle(x, y, r, c)),
      drawRoundRect: draw('drawRoundRect', 6, 6, (g, [x, y, w, h, r, c]) => g.roundRect(x, y, w, h, r, c)),
      fillRoundRect: draw('fillRoundRect', 6, 6, (g, [x, y, w, h, r, c]) => g.fillRoundRect(x, y, w, h, r, c)),
      drawTriangle: draw('drawTriangle', 7, 7, (g, [a, b, x, y, p, q, c]) => g.triangle(a, b, x, y, p, q, c)),
      fillTriangle: draw('fillTriangle', 7, 7, (g, [a, b, x, y, p, q, c]) => g.fillTriangle(a, b, x, y, p, q, c)),
      drawChar: draw('drawChar', 6, 7, (g, [x, y, ch, c, bg, sx, sy]) => g.drawChar(x, y, ch & 0xff, c, bg, sx || 1, sy || sx || 1)),
      drawBitmap: (e, args, line, c) => {
        arity(c, 'drawBitmap', args, 6, 7, line);
        if (args[2].t.k !== 'array') c.fail('drawBitmap(x, y, gambar, lebar, tinggi, warna) butuh array byte gambar.', line);
        const [x, y] = args.slice(0, 2).map((a) => num(c, a));
        const bits = args[2].ev as (L: Frame) => number[];
        const rest = args.slice(3).map((a) => num(c, a));
        return ce(VOID, (L) => {
          const [w, h, col, bg] = rest.map((g) => g(L));
          (e.ev(L) as OledState).g.bitmap(x(L), y(L), bits(L), w, h, col, bg);
        }, line);
      },
      setCursor: draw('setCursor', 2, 2, (g, [x, y]) => ((g.cursorX = x), (g.cursorY = y))),
      setTextColor: nums<OledState>('setTextColor', 1, 2, VOID, (s, [c, bg]) => {
        s.g.textColor = v(c);
        s.g.textBg = bg ?? v(c);
      }),
      setTextSize: nums<OledState>('setTextSize', 1, 2, VOID, (s, [x, y]) => {
        s.g.sizeX = Math.max(1, v(x));
        s.g.sizeY = Math.max(1, y ?? v(x));
      }),
      setTextWrap: nums<OledState>('setTextWrap', 1, 1, VOID, (s, [w]) => void (s.g.wrap = !!w)),
      cp437: nums<OledState>('cp437', 0, 1, VOID, (s, [x]) => void (s.g.cp437 = x === undefined ? true : !!x)),
      setRotation: nums<OledState>('setRotation', 1, 1, VOID, (s, [r]) => s.g.setRotation(v(r))),
      getRotation: nums<OledState>('getRotation', 0, 0, I(8, true), (s) => s.g.rotation),
      width: nums<OledState>('width', 0, 0, I(16), (s) => s.g.width),
      height: nums<OledState>('height', 0, 0, I(16), (s) => s.g.height),
      getCursorX: nums<OledState>('getCursorX', 0, 0, I(16), (s) => s.g.cursorX),
      getCursorY: nums<OledState>('getCursorY', 0, 0, I(16), (s) => s.g.cursorY),
      getPixel: nums<OledState>('getPixel', 2, 2, BOOL, (s, [x, y]) => (s.g.getPixel(v(x), v(y)) ? 1 : 0)),
      print: text('print', false),
      println: text('println', true),
      write: (e, args, line, c) => {
        arity(c, 'write', args, 1, 1, line);
        if (isText(args[0].t)) return text('write', false)(e, args, line, c);
        const b = num(c, args[0]);
        return ce(I(32), (L) => {
          (e.ev(L) as OledState).g.writeChar(b(L) & 0xff);
          return 1;
        }, line);
      },
    },
  };
}

export const OLED_CONSTANTS: Record<string, number> = {
  SSD1306_BLACK: BLACK, SSD1306_WHITE: WHITE, SSD1306_INVERSE: INVERSE, BLACK, WHITE, INVERSE,
  SSD1306_SWITCHCAPVCC: 2, SSD1306_EXTERNALVCC: 1, SSD1306_DISPLAYOFF: 0xae, SSD1306_DISPLAYON: 0xaf,
};

// ---------------------------------------------------------------- RTC DS3231 + DateTime + TimeSpan
interface DateState {
  /** Detik sejak 2000-01-01 00:00:00. */
  sec: number;
}
interface SpanState {
  s: number;
}
const SECONDS_FROM_1970_TO_2000 = 946_684_800;
const RTC_ADDR = 0x68;
const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';
const DAYS = 'SunMonTueWedThuFriSat';
const bcd = (v: number) => ((Math.floor(v / 10) << 4) | v % 10) & 0xff;
const unbcd = (b: number) => (b >> 4) * 10 + (b & 0x0f);
const two = (n: number) => String(n).padStart(2, '0');

/** Tanggal dari __DATE__ ("Dec 24 2026") dan __TIME__ ("12:34:56"). */
function parseCompileDate(date: string, time: string): number {
  const m = MONTHS.indexOf(date.slice(0, 3)) / 3 + 1;
  const [h, mi, s] = time.split(':').map(Number);
  return secondsSince2000(Number(date.slice(7, 11)), m || 1, Number(date.slice(4, 6)), h || 0, mi || 0, s || 0);
}

/** Isi pola toString() RTClib: hh mm ss DD DDD MM MMM YY YYYY AP ap. */
function formatDate(sec: number, pattern: string): string {
  const d = fromSeconds(sec);
  const ap = /ap/i.test(pattern);
  const hour = ap ? (d.h % 12 === 0 ? 12 : d.h % 12) : d.h;
  const dow = (d.dow % 7);
  const rules: [RegExp, string][] = [
    [/YYYY/, String(d.y)], [/YY/, two(d.y % 100)], [/MMM/, MONTHS.slice((d.mo - 1) * 3, d.mo * 3)], [/MM/, two(d.mo)],
    [/DDD/, DAYS.slice(dow * 3, dow * 3 + 3)], [/DD/, two(d.d)], [/hh/, two(hour)], [/mm/, two(d.mi)], [/ss/, two(d.s)],
    [/AP/, d.h >= 12 ? 'PM' : 'AM'], [/ap/, d.h >= 12 ? 'pm' : 'am'],
  ];
  let out = pattern;
  for (const [re, val] of rules) out = out.replace(new RegExp(re.source, 'g'), val);
  return out;
}

export function dateTimeClass(): ClassDef {
  const part = (name: string, f: (d: ReturnType<typeof fromSeconds>, sec: number) => number, t: CType = I(8, true)) =>
    nums<DateState>(name, 0, 0, t, (s) => f(fromSeconds(s.sec), s.sec));
  return {
    value: true,
    construct: (args, line, c) => {
      arity(c, 'DateTime', args, 0, 6, line);
      if (args.length === 2 && args.every((a) => isText(a.t))) {
        const [d, t] = args.map((a) => c.text(a) as (L: Frame) => string);
        return (L) => ({ sec: parseCompileDate(d(L), t(L)) }) satisfies DateState;
      }
      if (args.length === 1 && args[0].t.k === 'obj') return (L) => ({ sec: (args[0].ev(L) as DateState).sec });
      const vs = args.map((a) => num(c, a, I(32, true)));
      return (L) => {
        const v = vs.map((g) => g(L));
        if (v.length === 0) return { sec: 0 };
        if (v.length === 1) return { sec: v[0] - SECONDS_FROM_1970_TO_2000 };
        const [y, mo, d, h = 0, mi = 0, s = 0] = v;
        return { sec: secondsSince2000(y < 2000 ? y + 2000 : y, mo, d, h, mi, s) };
      };
    },
    methods: {
      year: part('year', (d) => d.y, I(16, true)),
      month: part('month', (d) => d.mo),
      day: part('day', (d) => d.d),
      hour: part('hour', (d) => d.h),
      minute: part('minute', (d) => d.mi),
      second: part('second', (d) => d.s),
      twelveHour: part('twelveHour', (d) => (d.h % 12 === 0 ? 12 : d.h % 12)),
      isPM: part('isPM', (d) => (d.h >= 12 ? 1 : 0)),
      dayOfTheWeek: part('dayOfTheWeek', (d) => d.dow % 7),
      unixtime: part('unixtime', (_d, s) => s + SECONDS_FROM_1970_TO_2000, I(32, true)),
      secondstime: part('secondstime', (_d, s) => s, I(32, true)),
      isValid: part('isValid', () => 1, BOOL),
      timestamp: (e, args, line, c) => {
        arity(c, 'timestamp', args, 0, 1, line);
        return ce(STRING, (L) => formatDate((e.ev(L) as DateState).sec, 'YYYY-MM-DDThh:mm:ss'), line);
      },
      toString: ((e, args, line, c) => {
        arity(c, 'toString', args, 1, 1, line);
        const arr = args[0].t.k === 'array' ? (args[0].ev as (L: Frame) => number[]) : undefined;
        const txt = arr ? undefined : (c.text(args[0]) as (L: Frame) => string);
        return ce(STRING, (L) => {
          const sec = (e.ev(L) as DateState).sec;
          if (!arr) return formatDate(sec, txt!(L));
          const buf = arr(L);
          const end = buf.indexOf(0);
          const pattern = String.fromCharCode(...buf.slice(0, end < 0 ? buf.length : end));
          const out = formatDate(sec, pattern);
          for (let i = 0; i < out.length && i < buf.length; i++) buf[i] = out.charCodeAt(i);
          return out;
        }, line);
      }) as Method,
    },
  };
}

export function timeSpanClass(): ClassDef {
  const get = (name: string, f: (s: number) => number, t: CType = I(16)) => nums<SpanState>(name, 0, 0, t, (s) => f(s.s));
  return {
    value: true,
    construct: (args, line, c) => {
      arity(c, 'TimeSpan', args, 0, 4, line);
      const vs = args.map((a) => num(c, a));
      return (L) => {
        const v = vs.map((g) => g(L));
        if (v.length <= 1) return { s: v[0] ?? 0 } satisfies SpanState;
        const [d, h = 0, m = 0, s = 0] = v;
        return { s: d * 86_400 + h * 3600 + m * 60 + s };
      };
    },
    methods: {
      days: get('days', (s) => Math.trunc(s / 86_400)),
      hours: get('hours', (s) => Math.trunc(s / 3600) % 24, I(8)),
      minutes: get('minutes', (s) => Math.trunc(s / 60) % 60, I(8)),
      seconds: get('seconds', (s) => s % 60, I(8)),
      totalseconds: get('totalseconds', (s) => s, I(32)),
    },
  };
}

export function rtcClass(): ClassDef {
  const DT: CType = { k: 'obj', cls: 'DateTime' };
  const reg = (hal: Hal, r: number, n: number) => (hal.i2cWrite(RTC_ADDR, [r]) ? hal.i2cRead(RTC_ADDR, n) : undefined);
  return {
    construct: (args, line, c) => {
      arity(c, 'RTC_DS3231', args, 0, 0, line);
      return () => ({});
    },
    methods: {
      begin: nums<object>('begin', 0, 1, BOOL, (_s, _a, hal) => (hal.i2cWrite(RTC_ADDR, []) ? 1 : 0)),
      lostPower: nums<object>('lostPower', 0, 0, BOOL, (_s, _a, hal) => ((reg(hal, 0x0f, 1)?.[0] ?? 0xff) >> 7) & 1),
      getTemperature: nums<object>('getTemperature', 0, 0, F32, (_s, _a, hal) => {
        const b = reg(hal, 0x11, 2) ?? [0xff, 0xff];
        return ((b[0] << 24) >> 24) + (b[1] >> 6) * 0.25;
      }),
      now: (_e, args, line, c) => {
        arity(c, 'now', args, 0, 0, line);
        const rt = c.rt;
        return ce(DT, () => {
          const b = reg(rt.hal!, 0, 7) ?? Array(7).fill(0xff);
          const sec = secondsSince2000(2000 + unbcd(b[6]), unbcd(b[5] & 0x7f), unbcd(b[4]), unbcd(b[2] & 0x3f), unbcd(b[1]), unbcd(b[0] & 0x7f));
          return { sec } satisfies DateState;
        }, line);
      },
      adjust: (_e, args, line, c) => {
        arity(c, 'adjust', args, 1, 1, line);
        if (args[0].t.k !== 'obj' || args[0].t.cls !== 'DateTime') c.fail('adjust() butuh DateTime, mis. rtc.adjust(DateTime(2025, 1, 31, 7, 0, 0));', line);
        const rt = c.rt;
        return ce(VOID, (L) => {
          const hal = rt.hal!;
          const d = fromSeconds((args[0].ev(L) as DateState).sec);
          hal.i2cWrite(RTC_ADDR, [0x00, bcd(d.s), bcd(d.mi), bcd(d.h), d.dow, bcd(d.d), bcd(d.mo), bcd(d.y - 2000)]);
          const st = reg(hal, 0x0f, 1);
          if (st) hal.i2cWrite(RTC_ADDR, [0x0f, st[0] & 0x7f]);
        }, line);
      },
    },
  };
}

// ---------------------------------------------------------------- TM1637
interface TmState {
  clk: number;
  dio: number;
  delayUs: number;
  brightness: number;
}
const DIGIT_SEGMENTS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71];
const MINUS = 0x40;

export function tm1637Class(board: CompileBoard): ClassDef {
  const m = PIN_MODES[board];
  const low = (hal: Hal, s: TmState, pin: number) => hal.pinMode(pin, m.OUTPUT);
  const release = (hal: Hal, s: TmState, pin: number) => hal.pinMode(pin, m.INPUT);
  const wait = (hal: Hal, s: TmState) => hal.sleepUs(s.delayUs);
  const start = (hal: Hal, s: TmState) => {
    low(hal, s, s.dio);
    wait(hal, s);
  };
  const stop = (hal: Hal, s: TmState) => {
    low(hal, s, s.dio);
    wait(hal, s);
    release(hal, s, s.clk);
    wait(hal, s);
    release(hal, s, s.dio);
    wait(hal, s);
  };
  const writeByte = (hal: Hal, s: TmState, b: number) => {
    for (let i = 0; i < 8; i++, b >>= 1) {
      low(hal, s, s.clk);
      wait(hal, s);
      if (b & 1) release(hal, s, s.dio);
      else low(hal, s, s.dio);
      wait(hal, s);
      release(hal, s, s.clk);
      wait(hal, s);
    }
    low(hal, s, s.clk);
    release(hal, s, s.dio);
    wait(hal, s);
    release(hal, s, s.clk);
    wait(hal, s);
    if (hal.digitalRead(s.dio) === 0) low(hal, s, s.dio);
    wait(hal, s);
    low(hal, s, s.clk);
    wait(hal, s);
  };
  const setSegments = (hal: Hal, s: TmState, segs: number[], pos: number) => {
    start(hal, s);
    writeByte(hal, s, 0x40);
    stop(hal, s);
    start(hal, s);
    writeByte(hal, s, 0xc0 + (pos & 3));
    for (const b of segs) writeByte(hal, s, b & 0xff);
    stop(hal, s);
    start(hal, s);
    writeByte(hal, s, 0x80 + (s.brightness & 0x0f));
    stop(hal, s);
  };
  const number = (hal: Hal, s: TmState, base: number, value: number, dots: number, lz: boolean, len: number, pos: number) => {
    let neg = base < 0;
    base = Math.abs(base);
    let n = Math.abs(value) & 0xffff;
    const digits = Array(len).fill(0);
    if (n === 0 && !lz) digits[len - 1] = DIGIT_SEGMENTS[0];
    else {
      for (let i = len - 1; i >= 0; i--) {
        const d = n % base;
        digits[i] = d === 0 && n === 0 && !lz ? 0 : DIGIT_SEGMENTS[d];
        if (d === 0 && n === 0 && neg) {
          digits[i] = MINUS;
          neg = false;
        }
        n = Math.floor(n / base);
      }
    }
    for (let i = 0; i < 4 && i < len; i++, dots <<= 1) digits[i] |= dots & 0x80;
    setSegments(hal, s, digits, pos);
  };
  return {
    construct: (args, line, c) => {
      arity(c, 'TM1637Display', args, 2, 3, line);
      const [clk, dio, d] = args.map((a) => num(c, a));
      const rt = c.rt;
      return (L) => {
        const s: TmState = { clk: clk(L), dio: dio(L), delayUs: d ? d(L) : 100, brightness: 0x0f };
        const hal = rt.hal;
        if (hal) {
          release(hal, s, s.clk);
          release(hal, s, s.dio);
        }
        return s;
      };
    },
    methods: {
      setBrightness: nums<TmState>('setBrightness', 1, 2, VOID, (s, [b, on]) => void (s.brightness = ((b ?? 0) & 7) | (on === 0 ? 0 : 0x08))),
      clear: nums<TmState>('clear', 0, 0, VOID, (s, _a, hal) => setSegments(hal, s, [0, 0, 0, 0], 0)),
      setSegments: (e, args, line, c) => {
        arity(c, 'setSegments', args, 1, 3, line);
        if (args[0].t.k !== 'array') c.fail('setSegments() butuh array segmen, mis. uint8_t data[] = {SEG_A, ...};', line);
        const arr = args[0].ev as (L: Frame) => number[];
        const [len, pos] = args.slice(1).map((a) => num(c, a));
        const rt = c.rt;
        return ce(VOID, (L) => {
          const segs = arr(L).slice(0, len ? len(L) : 4);
          setSegments(rt.hal!, e.ev(L) as TmState, segs, pos ? pos(L) : 0);
        }, line);
      },
      showNumberDec: nums<TmState>('showNumberDec', 1, 4, VOID, (s, [n, lz, len, pos], hal) => number(hal, s, (n ?? 0) < 0 ? -10 : 10, n ?? 0, 0, !!lz, len ?? 4, pos ?? 0)),
      showNumberDecEx: nums<TmState>('showNumberDecEx', 1, 5, VOID, (s, [n, dots, lz, len, pos], hal) => number(hal, s, (n ?? 0) < 0 ? -10 : 10, n ?? 0, dots ?? 0, !!lz, len ?? 4, pos ?? 0)),
      showNumberHexEx: nums<TmState>('showNumberHexEx', 1, 5, VOID, (s, [n, dots, lz, len, pos], hal) => number(hal, s, 16, n ?? 0, dots ?? 0, !!lz, len ?? 4, pos ?? 0)),
      encodeDigit: nums<TmState>('encodeDigit', 1, 1, I(8, true), (_s, [d]) => DIGIT_SEGMENTS[(d ?? 0) & 0x0f]),
    },
  };
}

export const TM1637_CONSTANTS: Record<string, number> = { SEG_A: 1, SEG_B: 2, SEG_C: 4, SEG_D: 8, SEG_E: 16, SEG_F: 32, SEG_G: 64, SEG_DP: 128 };

// ---------------------------------------------------------------- OneWire + DallasTemperature
interface WireOne {
  pin: number;
}
interface DallasState {
  pin: number;
  count: number;
  bits: number;
  wait: boolean;
  started: number;
}
const CONVERT_MS = [94, 188, 375, 750];
export const DEVICE_DISCONNECTED_C = -127;

export function oneWireClass(): ClassDef {
  return {
    construct: (args, line, c) => {
      arity(c, 'OneWire', args, 1, 1, line);
      const p = num(c, args[0]);
      return (L) => ({ pin: p(L) }) satisfies WireOne;
    },
    methods: {
      reset: nums<WireOne>('reset', 0, 0, I(8, true), (s, _a, hal) => (hal.ds18b20(s.pin, 0) > 0 ? 1 : 0)),
      reset_search: nums<WireOne>('reset_search', 0, 0, VOID, () => undefined),
    },
  };
}

export function dallasClass(): ClassDef {
  const read = (name: string, f: boolean): Method =>
    nums<DallasState>(name, 1, 1, F32, (s, [i], hal) => {
      if ((i ?? 0) >= hal.ds18b20(s.pin, 0)) return f ? -196.6 : DEVICE_DISCONNECTED_C;
      const c = hal.ds18b20(s.pin, 1);
      if (Number.isNaN(c)) return f ? -196.6 : DEVICE_DISCONNECTED_C;
      const step = 0.0625 * (1 << (12 - s.bits));
      const v = Math.round(c / step) * step;
      return f ? v * 1.8 + 32 : v;
    });
  return {
    construct: (args, line, c) => {
      arity(c, 'DallasTemperature', args, 1, 1, line);
      if (args[0].t.k !== 'obj' || args[0].t.cls !== 'OneWire') c.fail('DallasTemperature butuh objek OneWire, mis. DallasTemperature sensors(&oneWire);', line);
      return (L) => ({ pin: (args[0].ev(L) as WireOne).pin, count: 0, bits: 12, wait: true, started: 0 }) satisfies DallasState;
    },
    methods: {
      begin: nums<DallasState>('begin', 0, 0, VOID, (s, _a, hal) => void (s.count = hal.ds18b20(s.pin, 0))),
      getDeviceCount: nums<DallasState>('getDeviceCount', 0, 0, I(8, true), (s) => s.count),
      getDS18Count: nums<DallasState>('getDS18Count', 0, 0, I(8, true), (s) => s.count),
      getResolution: nums<DallasState>('getResolution', 0, 0, I(8, true), (s) => s.bits),
      setResolution: nums<DallasState>('setResolution', 1, 1, VOID, (s, [b]) => void (s.bits = Math.max(9, Math.min(12, b ?? 12)))),
      setWaitForConversion: nums<DallasState>('setWaitForConversion', 1, 1, VOID, (s, [w]) => void (s.wait = !!w)),
      isConversionComplete: nums<DallasState>('isConversionComplete', 0, 0, BOOL, (s, _a, hal) => (hal.now() / 1000 - s.started >= CONVERT_MS[s.bits - 9] ? 1 : 0)),
      requestTemperatures: nums<DallasState>('requestTemperatures', 0, 0, VOID, (s, _a, hal) => {
        s.started = hal.now() / 1000;
        if (s.wait) hal.sleepUs(CONVERT_MS[s.bits - 9] * 1000);
      }),
      getTempCByIndex: read('getTempCByIndex', false),
      getTempFByIndex: read('getTempFByIndex', true),
    },
  };
}
