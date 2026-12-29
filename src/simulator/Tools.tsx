import { useState, type FormEvent } from 'react';
import { describePin } from '../circuit/resolve';
import type { Circuit, PinRef, WireColor } from '../circuit/types';
import { WIRE_HEX, WIRE_NAME_ID } from '../circuit/types';
import type { PartId } from '../geometry/types';
import { getPart } from '../parts/registry';

/** Part yang bisa ditambahkan dari palet (board tidak: satu proyek satu board). */
export const PALETTE: PartId[] = ['led-5mm', 'resistor', 'button-6mm', 'buzzer', 'potentiometer', 'hc-sr04', 'sg90', 'l298n', 'tt-motor', 'battery-2x18650', 'power-5v', 'usb-power', 'power-rail', 'rgb-led', 'seven-seg', 'ldr-module', 'pir', 'dht22', 'joystick', 'keypad-4x4', 'lcd-i2c', 'relay', 'stepper', 'soil-moisture', 'mq2', 'flame', 'rain', 'water-level', 'ds18b20', 'oled', 'rtc', 'tm1637', 'line-sensor-5', 'rc522'];

interface PaletteProps {
  disabled: boolean;
  onAdd: (type: PartId) => void;
}

export function Palette({ disabled, onAdd }: PaletteProps) {
  return (
    <details className="sim-tool">
      <summary>Tambah komponen</summary>
      <ul className="sim-palette">
        {PALETTE.map((t) => (
          <li key={t}>
            <button type="button" className="sim-chip" disabled={disabled} onClick={() => onAdd(t)}>
              {getPart(t).name}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

const key = (r: PinRef) => `${r.part}\u0000${r.pin}`;
const unkey = (k: string): PinRef => {
  const [part, pin] = k.split('\u0000');
  return { part, pin };
};

interface WireFormProps {
  circuit: Circuit;
  disabled: boolean;
  onAdd: (from: PinRef, to: PinRef, color: WireColor) => void;
}

/** Alternatif aksesibel untuk klik pin-ke-pin: pilih dua pin dan warna kabel. */
export function WireForm({ circuit, disabled, onAdd }: WireFormProps) {
  const pins = circuit.parts.flatMap((p) => getPart(p.type).pins.map((pin) => ({ part: p.id, pin: pin.id })));
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [color, setColor] = useState<WireColor>('yellow');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!from || !to || from === to) return;
    onAdd(unkey(from), unkey(to), color);
    setFrom('');
    setTo('');
  };
  const options = pins.map((r) => (
    <option key={key(r)} value={key(r)}>
      {describePin(circuit, r)}
    </option>
  ));
  return (
    <details className="sim-tool">
      <summary>Pasang kabel lewat formulir</summary>
      <form className="sim-wireform" onSubmit={submit}>
        <label>
          Dari pin
          <select value={from} onChange={(e) => setFrom(e.target.value)} disabled={disabled}>
            <option value="">Pilih…</option>
            {options}
          </select>
        </label>
        <label>
          Ke pin
          <select value={to} onChange={(e) => setTo(e.target.value)} disabled={disabled}>
            <option value="">Pilih…</option>
            {options}
          </select>
        </label>
        <label>
          Warna
          <select value={color} onChange={(e) => setColor(e.target.value as WireColor)} disabled={disabled}>
            {(Object.keys(WIRE_HEX) as WireColor[]).map((c) => (
              <option key={c} value={c}>
                {WIRE_NAME_ID[c]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-line btn-sm" disabled={disabled || !from || !to || from === to}>
          Pasang kabel
        </button>
      </form>
    </details>
  );
}
