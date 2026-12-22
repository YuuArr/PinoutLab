import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Circuit } from '../circuit/types';
import { getPart } from '../parts/registry';
import type { CompileError } from './compileClient';
import type { ChatLine } from './useEngine';

interface SerialMonitorProps {
  text: string;
  canSend: boolean;
  onSend: (text: string) => void;
  onClear: () => void;
}

export function SerialMonitor({ text, canSend, onSend, onClear }: SerialMonitorProps) {
  const out = useRef<HTMLPreElement>(null);
  const [line, setLine] = useState('');
  useEffect(() => {
    if (out.current) out.current.scrollTop = out.current.scrollHeight;
  }, [text]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!line) return;
    onSend(`${line}\n`);
    setLine('');
  };
  return (
    <section className="sim-panel" aria-labelledby="sp-serial">
      <header className="sim-panel-head">
        <h2 id="sp-serial">Serial Monitor</h2>
        <button type="button" className="sim-link" onClick={onClear}>Bersihkan</button>
      </header>
      <pre ref={out} className="sim-serial" role="log" aria-label="Keluaran Serial" tabIndex={0} data-serial>
        {text || <span className="muted">Keluaran Serial.print() muncul di sini.</span>}
      </pre>
      <form className="sim-send" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="serial-in">Kirim ke Serial</label>
        <input id="serial-in" value={line} onChange={(e) => setLine(e.target.value)} placeholder="Ketik lalu Enter" disabled={!canSend} autoComplete="off" />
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
}

/** HP virtual: terminal Bluetooth dengan tombol arah. */
export function PhonePanel({ name, lines, canSend, onSend }: PhonePanelProps) {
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

/** Slider jarak/potensiometer dan tombol tekan (alternatif keyboard untuk papan). */
export function InputsPanel({ circuit, values, pressed, running, onValue, onPress }: InputsPanelProps) {
  const sonars = circuit.parts.filter((p) => p.type === 'hc-sr04');
  const pots = circuit.parts.filter((p) => p.type === 'potentiometer');
  const buttons = circuit.parts.filter((p) => p.type === 'button-6mm');
  if (!sonars.length && !pots.length && !buttons.length) return null;
  return (
    <section className="sim-panel" aria-labelledby="sp-in">
      <header className="sim-panel-head">
        <h2 id="sp-in">Masukan</h2>
      </header>
      <div className="sim-inputs">
        {sonars.map((p) => (
          <label key={p.id} className="sim-slider">
            <span>Jarak benda ke {getPart(p.type).name} ({p.id})</span>
            <input type="range" min={2} max={400} step={1} value={values[p.id] ?? 100} onChange={(e) => onValue(p.id, Number(e.target.value))} data-distance={p.id} />
            <output className="mono">{values[p.id] ?? 100} cm</output>
          </label>
        ))}
        {pots.map((p) => (
          <label key={p.id} className="sim-slider">
            <span>Putaran potensiometer ({p.id})</span>
            <input type="range" min={0} max={100} step={1} value={Math.round((values[p.id] ?? 0.5) * 100)} onChange={(e) => onValue(p.id, Number(e.target.value) / 100)} data-pot={p.id} />
            <output className="mono">{Math.round((values[p.id] ?? 0.5) * 100)}%</output>
          </label>
        ))}
        {buttons.map((p) => (
          <button
            key={p.id}
            type="button"
            className="btn btn-line btn-sm"
            aria-pressed={Boolean(pressed[p.id])}
            disabled={!running}
            onPointerDown={() => onPress(p.id, true)}
            onPointerUp={() => onPress(p.id, false)}
            onPointerLeave={() => pressed[p.id] && onPress(p.id, false)}
            onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && (e.preventDefault(), onPress(p.id, true))}
            onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && onPress(p.id, false)}
            data-press={p.id}
          >
            Tahan untuk menekan tombol {p.id}
          </button>
        ))}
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
