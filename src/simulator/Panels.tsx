import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { RFID_CARDS, uidText } from '../sim/rfidCards';
import type { Circuit } from '../circuit/types';
import { KEYPAD_KEYS } from '../parts/modules';
import { getPart } from '../parts/registry';
import { DEFAULTS } from '../sim/devices';
import { ENV_SENSORS } from '../sim/envSensors';
import { DS18B20_DEFAULT_C } from '../sim/onewire';
import type { CompileError } from './compileClient';
import { TRACE_MARK, type ChatLine } from './useEngine';

interface SerialMonitorProps {
  /** Judul panel; rangkaian dua board punya satu Serial Monitor per board. */
  title?: string;
  /** Akhiran id unik bila ada lebih dari satu panel. */
  idSuffix?: string;
  text: string;
  /** Keluaran Serial ditambah log aktivitas pin (baris diawali TRACE_MARK). */
  log: string;
  canSend: boolean;
  onSend: (text: string) => void;
  onClear: () => void;
}

/** Teks log → potongan teks biasa dan baris aktivitas pin yang diberi gaya sendiri. */
function renderLog(log: string): ReactNode[] {
  const out: ReactNode[] = [];
  let plain = '';
  const lines = log.split('\n');
  lines.forEach((l, i) => {
    const nl = i < lines.length - 1 ? '\n' : '';
    if (!l.startsWith(TRACE_MARK)) {
      plain += l + nl;
      return;
    }
    if (plain) out.push(plain);
    plain = '';
    out.push(<span key={i} className="sim-pinlog">{l.slice(TRACE_MARK.length) + nl}</span>);
  });
  if (plain) out.push(plain);
  return out;
}

export function SerialMonitor({ title = 'Serial Monitor', idSuffix = '', text, log, canSend, onSend, onClear }: SerialMonitorProps) {
  const out = useRef<HTMLPreElement>(null);
  const [line, setLine] = useState('');
  const [showPins, setShowPins] = useState(true);
  const shown = showPins ? log : text;
  useEffect(() => {
    if (out.current) out.current.scrollTop = out.current.scrollHeight;
  }, [shown]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!line) return;
    onSend(`${line}\n`);
    setLine('');
  };
  return (
    <section className="sim-panel" aria-labelledby={`sp-serial${idSuffix}`}>
      <header className="sim-panel-head">
        <h2 id={`sp-serial${idSuffix}`}>{title}</h2>
        <div className="sim-serial-tools">
          <label className="sim-check">
            <input type="checkbox" checked={showPins} onChange={(e) => setShowPins(e.target.checked)} data-pinlog-toggle={idSuffix || ''} />
            Aktivitas pin
          </label>
          <button type="button" className="sim-link" onClick={onClear}>Bersihkan</button>
        </div>
      </header>
      <pre ref={out} className="sim-serial" role="log" aria-label={`Keluaran ${title}`} tabIndex={0} data-serial={idSuffix || ''}>
        {shown ? (
          renderLog(shown)
        ) : (
          <span className="muted">
            {showPins ? 'Keluaran Serial.print() dan setiap perubahan pin (pinMode, digitalWrite, PWM, nada) muncul di sini.' : 'Keluaran Serial.print() muncul di sini.'}
          </span>
        )}
      </pre>
      <form className="sim-send" onSubmit={submit}>
        <label className="visually-hidden" htmlFor={`serial-in${idSuffix}`}>Kirim ke {title}</label>
        <input id={`serial-in${idSuffix}`} value={line} onChange={(e) => setLine(e.target.value)} placeholder="Ketik lalu Enter" disabled={!canSend} autoComplete="off" />
        <button type="submit" className="btn btn-line btn-sm" disabled={!canSend}>Kirim</button>
      </form>
    </section>
  );
}

const PAD: { key: string; label: string; send: string; area: string }[] = [
  { key: 'up', label: 'Maju', send: 'F', area: 'u' },
  { key: 'left', label: 'Kiri', send: 'L', area: 'l' },
  { key: 'stop', label: 'Berhenti', send: 'S', area: 's' },
  { key: 'right', label: 'Kanan', send: 'R', area: 'r' },
  { key: 'down', label: 'Mundur', send: 'B', area: 'd' },
];
const GLYPH: Record<string, string> = { up: '▲', down: '▼', left: '◀', right: '▶', stop: '■' };

interface PhonePanelProps {
  name?: string;
  lines: ChatLine[];
  canSend: boolean;
  onSend: (text: string) => void;
  /** Tampilkan tombol capit (kirim C = tutup, O = buka). */
  gripper?: boolean;
}

/** HP virtual: terminal Bluetooth dengan tombol arah. */
export function PhonePanel({ name, lines, canSend, onSend, gripper }: PhonePanelProps) {
  const [text, setText] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text) return;
    onSend(text);
    setText('');
  };
  return (
    <section className="sim-panel sim-phone" aria-labelledby="sp-phone">
      <header className="sim-panel-head">
        <h2 id="sp-phone">HP virtual · Bluetooth</h2>
        <span className="sim-pill" data-bt-status>{name ? `Terhubung: ${name}` : 'Menunggu bt.begin()'}</span>
      </header>
      <div className="sim-pad" role="group" aria-label="Tombol arah">
        {PAD.map((p) => (
          <button key={p.key} type="button" className={`sim-pad-btn a-${p.area}`} disabled={!canSend || !name} onClick={() => onSend(p.send)} aria-label={`${p.label} (kirim ${p.send})`} data-pad={p.send}>
            <span aria-hidden="true">{GLYPH[p.key]}</span>
          </button>
        ))}
      </div>
      {gripper && (
        <div className="sim-grip-btns" role="group" aria-label="Tombol capit">
          <button type="button" className="btn btn-line btn-sm" disabled={!canSend || !name} onClick={() => onSend('C')} data-pad="C">Capit tutup (C)</button>
          <button type="button" className="btn btn-line btn-sm" disabled={!canSend || !name} onClick={() => onSend('O')} data-pad="O">Capit buka (O)</button>
        </div>
      )}
      <ol className="sim-chat" aria-label="Riwayat Bluetooth">
        {lines.slice(-30).map((l, i) => (
          <li key={i} className={l.who === 'user' ? 'me' : ''}>{l.text.replace(/\r?\n$/, '')}</li>
        ))}
      </ol>
      <form className="sim-send" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="bt-in">Kirim teks lewat Bluetooth</label>
        <input id="bt-in" value={text} onChange={(e) => setText(e.target.value)} placeholder="Teks bebas" disabled={!canSend || !name} autoComplete="off" />
        <button type="submit" className="btn btn-line btn-sm" disabled={!canSend || !name}>Kirim</button>
      </form>
    </section>
  );
}

interface TelegramPanelProps {
  wifi?: { ssid: string; connected: boolean };
  lines: ChatLine[];
  canSend: boolean;
  onSend: (text: string) => void;
}

/** Telegram virtual: percakapan dengan bot yang dijalankan board. */
export function TelegramPanel({ wifi, lines, canSend, onSend }: TelegramPanelProps) {
  const [text, setText] = useState('');
  const online = Boolean(wifi?.connected);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text) return;
    onSend(text);
    setText('');
  };
  return (
    <section className="sim-panel sim-telegram" aria-labelledby="sp-tg">
      <header className="sim-panel-head">
        <h2 id="sp-tg">Telegram virtual</h2>
        <span className={`sim-pill${online ? ' ok' : ''}`} data-wifi>{wifi ? (online ? `WiFi ${wifi.ssid} tersambung` : `Menyambung ke ${wifi.ssid}…`) : 'WiFi belum dipakai'}</span>
      </header>
      <ol className="sim-chat tg" aria-label="Percakapan dengan bot" data-telegram>
        {lines.length === 0 && <li className="note">Pesan dari bot muncul di sini.</li>}
        {lines.slice(-30).map((l, i) => (
          <li key={i} className={l.who === 'user' ? 'me' : ''}>{l.text}</li>
        ))}
      </ol>
      <form className="sim-send" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="tg-in">Kirim pesan ke bot</label>
        <input id="tg-in" value={text} onChange={(e) => setText(e.target.value)} placeholder="contoh: /status" disabled={!canSend || !online} autoComplete="off" />
        <button type="submit" className="btn btn-line btn-sm" disabled={!canSend || !online}>Kirim</button>
      </form>
    </section>
  );
}

interface InputsPanelProps {
  circuit: Circuit;
  values: Record<string, number>;
  pressed: Record<string, boolean>;
  running: boolean;
  onValue: (id: string, v: number) => void;
  onPress: (id: string, down: boolean) => void;
}

interface HoldButtonProps {
  id: string;
  pressed: boolean;
  running: boolean;
  onPress: (id: string, down: boolean) => void;
  children: ReactNode;
  data?: Record<string, string>;
  onDown?: () => void;
}

/** Tombol yang aktif selama ditahan (mouse, sentuh, atau Spasi/Enter). */
function HoldButton({ id, pressed, running, onPress, children, data, onDown }: HoldButtonProps) {
  const down = () => {
    onDown?.();
    onPress(id, true);
  };
  return (
    <button
      type="button"
      className="btn btn-line btn-sm"
      aria-pressed={pressed}
      disabled={!running}
      onPointerDown={down}
      onPointerUp={() => onPress(id, false)}
      onPointerLeave={() => pressed && onPress(id, false)}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && (e.preventDefault(), down())}
      onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && onPress(id, false)}
      {...data}
    >
      {children}
    </button>
  );
}

interface CardTrayProps {
  id: string;
  /** Kartu yang sedang menempel (1 = kartu pertama), 0 = tidak ada. */
  tapped: number;
  running: boolean;
  onValue: (id: string, v: number) => void;
  onPress: (id: string, down: boolean) => void;
}

/** Kartu RFID: klik untuk menempelkan ke pembaca, klik lagi untuk mengangkatnya. */
function CardTray({ id, tapped, running, onValue, onPress }: CardTrayProps) {
  const toggle = (n: number) => {
    if (tapped === n) return onPress(id, false);
    onValue(id, n);
    onPress(id, true);
  };
  return (
    <div className="sim-cards" role="group" aria-label={`Kartu untuk pembaca RFID ${id}`}>
      <span>Tempelkan kartu ke {id} (klik lagi untuk mengangkat)</span>
      {RFID_CARDS.map((c, i) => (
        <button
          key={c.name}
          type="button"
          className="btn btn-line btn-sm"
          aria-pressed={tapped === i + 1}
          disabled={!running}
          onClick={() => toggle(i + 1)}
          data-card={`${id}:${i + 1}`}
        >
          {c.name}
          <small className="mono">{uidText(c.uid)}</small>
        </button>
      ))}
    </div>
  );
}

interface SliderProps {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  unit: string;
  onChange: (v: number) => void;
  data: Record<string, string>;
}

function Slider({ label, min, max, step, value, unit, onChange, data }: SliderProps) {
  return (
    <label className="sim-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} {...data} />
      <output className="mono">
        {value}
        {unit}
      </output>
    </label>
  );
}

const SLIDER_TYPES = ['rc522', 'hc-sr04', 'potentiometer', 'button-6mm', 'ldr-module', 'dht22', 'pir', 'keypad-4x4', 'joystick', 'ds18b20', ...Object.keys(ENV_SENSORS)];
/** Judul slider sensor lingkungan. */
const ENV_LABEL: Record<string, string> = {
  'soil-moisture': 'Kebasahan tanah',
  mq2: 'Kadar gas atau asap di MQ-2',
  flame: 'Kedekatan nyala api',
  rain: 'Air hujan di pelat',
  'water-level': 'Tinggi air di sensor',
};

/** Slider sensor dan tombol tekan (alternatif keyboard untuk papan). */
export function InputsPanel({ circuit, values, pressed, running, onValue, onPress }: InputsPanelProps) {
  // HC-SR04 di mobil membaca arena, bukan penggeser.
  const parts = circuit.parts.filter((p) => SLIDER_TYPES.includes(p.type) && p.id !== circuit.car?.sonar);
  if (!parts.length) return null;
  const pct = (id: string, d: number) => Math.round((values[id] ?? d) * 100);
  return (
    <section className="sim-panel" aria-labelledby="sp-in">
      <header className="sim-panel-head">
        <h2 id="sp-in">Masukan</h2>
      </header>
      <div className="sim-inputs">
        {parts.map((p) => {
          switch (p.type) {
            case 'hc-sr04':
              return <Slider key={p.id} label={`Jarak benda ke ${getPart(p.type).name} (${p.id})`} min={2} max={400} step={1} value={values[p.id] ?? 100} unit=" cm" onChange={(v) => onValue(p.id, v)} data={{ 'data-distance': p.id }} />;
            case 'potentiometer':
              return <Slider key={p.id} label={`Putaran potensiometer (${p.id})`} min={0} max={100} step={1} value={pct(p.id, 0.5)} unit="%" onChange={(v) => onValue(p.id, v / 100)} data={{ 'data-pot': p.id }} />;
            case 'ldr-module':
              return <Slider key={p.id} label={`Cahaya di sekitar LDR (${p.id})`} min={0} max={100} step={1} value={pct(p.id, DEFAULTS.light)} unit="%" onChange={(v) => onValue(p.id, v / 100)} data={{ 'data-light': p.id }} />;
            case 'soil-moisture':
            case 'mq2':
            case 'flame':
            case 'rain':
            case 'water-level':
              return <Slider key={p.id} label={`${ENV_LABEL[p.type]} (${p.id})`} min={0} max={100} step={1} value={pct(p.id, ENV_SENSORS[p.type].initial)} unit="%" onChange={(v) => onValue(p.id, v / 100)} data={{ 'data-env': p.id }} />;
            case 'ds18b20':
              return <Slider key={p.id} label={`Suhu di probe DS18B20 (${p.id})`} min={-10} max={100} step={0.5} value={values[p.id] ?? DS18B20_DEFAULT_C} unit=" °C" onChange={(v) => onValue(p.id, v)} data={{ 'data-temp': p.id }} />;
            case 'dht22':
              return (
                <div key={p.id} className="sim-inputs">
                  <Slider label={`Suhu udara di DHT22 (${p.id})`} min={-10} max={50} step={0.5} value={values[p.id] ?? DEFAULTS.tempC} unit=" °C" onChange={(v) => onValue(p.id, v)} data={{ 'data-temp': p.id }} />
                  <Slider label={`Kelembapan udara (${p.id})`} min={0} max={100} step={1} value={values[`${p.id}.h`] ?? DEFAULTS.humidity} unit="%" onChange={(v) => onValue(`${p.id}.h`, v)} data={{ 'data-humidity': p.id }} />
                </div>
              );
            case 'joystick':
              return (
                <div key={p.id} className="sim-inputs">
                  <Slider label={`Joystick ${p.id} kiri–kanan (X)`} min={0} max={100} step={1} value={pct(`${p.id}.x`, DEFAULTS.joy)} unit="%" onChange={(v) => onValue(`${p.id}.x`, v / 100)} data={{ 'data-joy-x': p.id }} />
                  <Slider label={`Joystick ${p.id} atas–bawah (Y)`} min={0} max={100} step={1} value={pct(`${p.id}.y`, DEFAULTS.joy)} unit="%" onChange={(v) => onValue(`${p.id}.y`, v / 100)} data={{ 'data-joy-y': p.id }} />
                  <HoldButton id={p.id} pressed={Boolean(pressed[p.id])} running={running} onPress={onPress} data={{ 'data-press': p.id }}>
                    Tahan untuk menekan tuas joystick {p.id}
                  </HoldButton>
                </div>
              );
            case 'pir':
              return (
                <HoldButton key={p.id} id={p.id} pressed={Boolean(pressed[p.id])} running={running} onPress={onPress} data={{ 'data-press': p.id }}>
                  Tahan: ada orang bergerak di depan PIR {p.id}
                </HoldButton>
              );
            case 'rc522':
              return <CardTray key={p.id} id={p.id} tapped={pressed[p.id] ? (values[p.id] ?? 1) : 0} running={running} onValue={onValue} onPress={onPress} />;
            case 'keypad-4x4':
              return (
                <div key={p.id} className="sim-keypad" role="group" aria-label={`Keypad ${p.id}`}>
                  {KEYPAD_KEYS.map((k, i) => (
                    <HoldButton
                      key={k}
                      id={p.id}
                      pressed={Boolean(pressed[p.id]) && values[p.id] === i}
                      running={running}
                      onPress={onPress}
                      onDown={() => onValue(p.id, i)}
                      data={{ 'data-key': `${p.id}:${k}`, 'aria-label': `Tombol ${k} keypad ${p.id}` }}
                    >
                      {k}
                    </HoldButton>
                  ))}
                </div>
              );
            default:
              return (
                <HoldButton key={p.id} id={p.id} pressed={Boolean(pressed[p.id])} running={running} onPress={onPress} data={{ 'data-press': p.id }}>
                  Tahan untuk menekan tombol {p.id}
                </HoldButton>
              );
          }
        })}
      </div>
    </section>
  );
}

interface WarningsProps {
  wiring: string[];
  runtime: string[];
  errors: CompileError[];
  error?: string;
}

export function Warnings({ wiring, runtime, errors, error }: WarningsProps) {
  if (!wiring.length && !runtime.length && !errors.length && !error) return null;
  return (
    <section className="sim-panel sim-warn" aria-labelledby="sp-warn" data-warnings>
      <header className="sim-panel-head">
        <h2 id="sp-warn">Perlu diperiksa</h2>
      </header>
      <ul>
        {error && <li className="err">{error}</li>}
        {errors.map((e, i) => (
          <li key={`c${i}`} className="err">
            {e.line > 0 && <b className="mono">Baris {e.line}: </b>}
            {e.message}
            {e.hint && <span className="hint"> {e.hint}</span>}
          </li>
        ))}
        {wiring.map((w, i) => <li key={`w${i}`}>{w}</li>)}
        {runtime.map((w, i) => <li key={`r${i}`}>{w}</li>)}
      </ul>
    </section>
  );
}
