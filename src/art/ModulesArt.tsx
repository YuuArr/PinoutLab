import type { PinDef } from '../geometry/types';
import { KEYPAD_KEYS } from '../parts/modules';
import type { LabelPos, PartArt, PartState } from './types';
import { MONO } from './types';

const GOLD = '#D9A441';
const LEG = '#B8BCC0';
const PCB_BLUE = '#1D5FB4';
const PCB_GREEN = '#1E7A4C';
const SILK = '#F4F4F2';

const headerPad = (_pin: PinDef, x: number, y: number) => <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill={GOLD} stroke="#8B6A22" />;
const legPad = (_pin: PinDef, x: number, y: number) => <circle cx={x} cy={y} r={3} fill={LEG} />;
const aboveLabel = (_pin: PinDef, x: number, y: number): LabelPos => ({ x, y: y - 10, anchor: 'middle' });
const num = (s: PartState, k: string, d: number) => (typeof s[k] === 'number' ? (s[k] as number) : d);

export const dht22Art: PartArt = {
  draw: (s) => (
    <>
      <rect x={0} y={250} width={200} height={130} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
      <rect x={25} y={0} width={150} height={260} rx={8} fill="#F2F3F1" stroke="#B9BDB8" strokeWidth={2} />
      {Array.from({ length: 6 }, (_, r) =>
        Array.from({ length: 4 }, (__, c) => <rect key={`${r}-${c}`} x={42 + c * 31} y={22 + r * 30} width={22} height={18} rx={3} fill="#C7CBC5" />),
      )}
      <text x={100} y={232} fontFamily={MONO} fontSize={14} fill="#5B6068" textAnchor="middle" fontWeight={600}>DHT22</text>
      {typeof s.tempC === 'number' && (
        <text x={100} y={300} fontFamily={MONO} fontSize={13} fill="#FFE28A" textAnchor="middle">{`${s.tempC.toFixed(1)}°C ${num(s, 'humidity', 0).toFixed(0)}%`}</text>
      )}
    </>
  ),
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const ldrArt: PartArt = {
  draw: (s) => {
    const light = num(s, 'light', 0.5);
    return (
      <>
        <rect x={0} y={0} width={140} height={320} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
        <circle cx={70} cy={50} r={28} fill="#E9D9B0" stroke="#A88E5A" strokeWidth={2} />
        <path d="M52 40 H88 M52 50 H88 M52 60 H88" stroke="#B3402E" strokeWidth={3} fill="none" />
        {light > 0 && <circle cx={70} cy={50} r={40} fill="#FFE28A" opacity={0.35 * light} />}
        <rect x={45} y={110} width={50} height={50} rx={4} fill="#2C6FD6" stroke="#1A4A96" />
        <circle cx={70} cy={135} r={12} fill="#D9DEE3" />
        <rect x={40} y={190} width={60} height={28} rx={2} fill="#17191C" />
        <circle cx={30} cy={250} r={7} fill={s.powered ? '#FF5A4E' : '#5A2A28'} />
        <circle data-ldr-do={s.doLow ? 'terang' : 'gelap'} cx={110} cy={250} r={7} fill={s.doLow ? '#5BDC72' : '#1F4A2A'} />
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const pirArt: PartArt = {
  draw: (s) => (
    <>
      <rect x={0} y={40} width={320} height={300} rx={8} fill={PCB_GREEN} stroke="#0F4A2D" strokeWidth={2} />
      <circle cx={160} cy={160} r={118} fill="#F4F4F2" stroke="#C9CDD1" strokeWidth={3} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={160} cy={160} r={30 + i * 22} fill="none" stroke="#DADDE0" strokeWidth={2} />
      ))}
      {s.motion === true && <circle data-pir="gerak" cx={160} cy={160} r={118} fill="#FF5A4E" opacity={0.25} />}
      <text x={160} y={300} fontFamily={MONO} fontSize={12} fill={SILK} textAnchor="middle" fontWeight={600}>
        {s.out === true ? 'OUT: HIGH' : 'HC-SR501'}
      </text>
    </>
  ),
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

const LCD_COLS = 16;
const CELL_W = 38;
const CELL_H = 58;
const LCD_X = 96;
const LCD_Y = 100;

/** Karakter kustom (CGRAM) dalam state: 8 heksadesimal 2 digit per karakter, digabung. */
function customGlyph(cgram: string, code: number, x: number, y: number, color: string) {
  const rows = Array.from({ length: 8 }, (_, r) => parseInt(cgram.slice(code * 16 + r * 2, code * 16 + r * 2 + 2), 16) || 0);
  return rows.flatMap((bits, r) =>
    Array.from({ length: 5 }, (_, c) =>
      (bits >> (4 - c)) & 1 ? <rect key={`${r}-${c}`} x={x + 4 + c * 6} y={y + 6 + r * 6} width={5} height={5} fill={color} /> : null,
    ),
  );
}

export const lcdArt: PartArt = {
  draw: (s) => {
    const lit = s.backlight === true && s.powered === true;
    const on = s.displayOn === true && s.powered === true;
    const ink = lit ? '#1B2A0E' : '#2F3A22';
    const lines = [String(s.line0 ?? ''), String(s.line1 ?? '')];
    const cgram = String(s.cgram ?? '');
    return (
      <>
        <rect x={0} y={0} width={800} height={360} rx={6} fill={PCB_GREEN} stroke="#0F4A2D" strokeWidth={2} />
        <rect x={60} y={60} width={680} height={240} rx={6} fill="#17191C" />
        <rect data-lcd-backlight={lit ? 'nyala' : 'mati'} x={84} y={88} width={632} height={144} rx={4} fill={lit ? '#9BC53D' : '#4A5A2C'} />
        {on &&
          lines.map((line, row) =>
            Array.from({ length: LCD_COLS }, (_, col) => {
              const ch = line[col] ?? ' ';
              const code = ch.charCodeAt(0);
              const x = LCD_X + col * CELL_W;
              const y = LCD_Y + row * (CELL_H + 6);
              if (code < 8) return <g key={`${row}-${col}`}>{customGlyph(cgram, code, x, y, ink)}</g>;
              return (
                <text key={`${row}-${col}`} x={x + CELL_W / 2} y={y + 44} fontFamily={MONO} fontSize={40} fill={ink} textAnchor="middle">
                  {ch}
                </text>
              );
            }),
          )}
        <text data-lcd-text x={400} y={335} fontFamily={MONO} fontSize={12} fill={SILK} textAnchor="middle">
          {on ? `${lines[0]}|${lines[1]}`.replace(/[\x00-\x07]/g, '▒') : 'LCD 16×2 I2C · 0x27'}
        </text>
      </>
    );
  },
  pad: headerPad,
  label: (_pin, x, y) => ({ x: x + 10, y: y + 3.5, anchor: 'start' }),
  labelColor: SILK,
};

export const rgbLedArt: PartArt = {
  draw: (s) => {
    const r = num(s, 'r', 0);
    const g = num(s, 'g', 0);
    const b = num(s, 'b', 0);
    const on = r + g + b > 0;
    const max = Math.max(r, g, b, 1e-6);
    const mix = `rgb(${Math.round(80 + (175 * r) / max)}, ${Math.round(80 + (175 * g) / max)}, ${Math.round(80 + (175 * b) / max)})`;
    return (
      <>
        {on && <circle data-rgb={`${r.toFixed(2)},${g.toFixed(2)},${b.toFixed(2)}`} cx={48} cy={30} r={38} fill={mix} opacity={0.3 * Math.min(1, max)} />}
        {[9.9, 35.3, 60.7, 86.1].map((x, i) => (
          <line key={x} x1={x} y1={70} x2={x} y2={i === 1 ? 156 : 144} stroke={LEG} strokeWidth={4} />
        ))}
        <path d="M19 70 V30 A29 29 0 0 1 77 30 V70 Z" fill={on ? mix : '#E7E9EC'} opacity={on ? 0.9 : 0.6} stroke="#9AA1A8" strokeWidth={1.5} />
        <rect x={14} y={64} width={68} height={7} rx={1.5} fill={on ? mix : '#E7E9EC'} stroke="#9AA1A8" />
      </>
    );
  },
  pad: legPad,
  label: (_pin, x, y) => ({ x, y: y + 15, anchor: 'middle' }),
};

/** Ruas seven segment: [x, y, lebar, tinggi] dalam px lokal. */
const SEGS: Record<string, [number, number, number, number]> = {
  a: [38, 38, 52, 10],
  b: [88, 46, 10, 46],
  c: [88, 100, 10, 46],
  d: [38, 144, 52, 10],
  e: [30, 100, 10, 46],
  f: [30, 46, 10, 46],
  g: [38, 91, 52, 10],
};

export const sevenSegArt: PartArt = {
  draw: (s) => {
    const lit = String(s.segments ?? '');
    return (
      <>
        <rect x={0} y={0} width={127} height={190} rx={4} fill="#17191C" stroke="#000" />
        {Object.entries(SEGS).map(([k, [x, y, w, h]]) => (
          <rect key={k} data-seg={k} data-on={lit.includes(k) ? '1' : '0'} x={x} y={y} width={w} height={h} rx={4} fill={lit.includes(k) ? '#FF4436' : '#3A1E1C'} />
        ))}
        <circle data-seg="dp" cx={108} cy={150} r={6} fill={lit.includes('.') ? '#FF4436' : '#3A1E1C'} />
      </>
    );
  },
  pad: legPad,
  label: (pin, x, y) => ({ x, y: pin.at.y < 5 ? y + 16 : y - 9, anchor: 'middle' }),
  labelColor: '#C9CDD1',
};

export const keypadArt: PartArt = {
  draw: (s) => {
    const down = typeof s.key === 'string' ? s.key : '';
    return (
      <>
        <rect x={0} y={0} width={690} height={760} rx={14} fill="#26292E" stroke="#0E0F11" strokeWidth={2} />
        {KEYPAD_KEYS.map((k, i) => {
          const x = 40 + (i % 4) * 160;
          const y = 40 + Math.floor(i / 4) * 175;
          const letter = /[A-D]/.test(k);
          return (
            <g key={k} data-key={k} data-down={down === k ? '1' : '0'}>
              <rect x={x} y={y} width={130} height={140} rx={12} fill={down === k ? '#5C6470' : letter ? '#C8372D' : '#3D78D8'} stroke="#0E0F11" strokeWidth={2} />
              <text x={x + 65} y={y + 88} fontFamily={MONO} fontSize={56} fill={SILK} textAnchor="middle" fontWeight={700}>{k}</text>
            </g>
          );
        })}
        <rect x={240} y={760} width={210} height={190} fill="#D9D2C2" stroke="#A9A190" />
        {Array.from({ length: 8 }, (_, i) => (
          <line key={i} x1={256 + i * 25.4} y1={760} x2={256 + i * 25.4} y2={945} stroke="#B07A2A" strokeWidth={2} />
        ))}
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
};

export const joystickArt: PartArt = {
  draw: (s) => {
    const x = num(s, 'x', 0.5);
    const y = num(s, 'y', 0.5);
    const pressed = s.pressed === true;
    return (
      <>
        <rect x={0} y={0} width={260} height={360} rx={8} fill="#17191C" stroke="#000" strokeWidth={2} />
        <rect x={40} y={50} width={180} height={180} rx={10} fill="#2F3338" />
        <circle cx={130} cy={140} r={78} fill="#3A3F45" />
        <circle data-joy={`${x.toFixed(2)},${y.toFixed(2)}`} cx={130 + (x - 0.5) * 90} cy={140 + (y - 0.5) * 90} r={pressed ? 44 : 48} fill="#45494F" stroke="#0E0F11" strokeWidth={3} />
        <text x={130} y={290} fontFamily={MONO} fontSize={13} fill={SILK} textAnchor="middle" fontWeight={600}>KY-023</text>
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const relayArt: PartArt = {
  draw: (s) => {
    const on = s.on === true;
    return (
      <>
        <rect x={0} y={0} width={500} height={260} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
        <rect x={150} y={30} width={200} height={170} rx={6} fill="#2C6FD6" stroke="#1A4A96" strokeWidth={2} />
        <text x={250} y={110} fontFamily={MONO} fontSize={16} fill={SILK} textAnchor="middle" fontWeight={600}>SRD-05VDC</text>
        <text x={250} y={140} fontFamily={MONO} fontSize={12} fill={SILK} textAnchor="middle">10A 250VAC</text>
        <rect x={400} y={40} width={95} height={180} rx={4} fill="#2E9E5B" stroke="#1B6A2C" />
        <circle data-relay={on ? 'nyala' : 'mati'} cx={70} cy={225} r={9} fill={on ? '#FF5A4E' : '#5A2A28'} />
        <text x={250} y={240} fontFamily={MONO} fontSize={12} fill={on ? '#FFE28A' : SILK} textAnchor="middle">
          {on ? 'COM–NO tersambung' : 'COM–NC tersambung'}
        </text>
      </>
    );
  },
  pad: headerPad,
  label: (pin, x, y) => (pin.kind === 'nc' ? { x: x - 10, y: y + 3.5, anchor: 'end' } : { x: x + 10, y: y + 3.5, anchor: 'start' }),
  labelColor: SILK,
};

export const stepperArt: PartArt = {
  draw: (s) => {
    const angle = num(s, 'angle', 0);
    const coils = String(s.coils ?? '0000');
    return (
      <>
        <circle cx={175} cy={150} r={140} fill="#C9CDD1" stroke="#8E9297" strokeWidth={3} />
        <circle cx={175} cy={150} r={100} fill="#2C6FD6" />
        <g data-stepper-angle={angle.toFixed(1)} transform={`rotate(${angle} 175 150)`}>
          <circle cx={175} cy={150} r={22} fill="#E7C34A" stroke="#9C7608" strokeWidth={2} />
          <rect x={171} y={95} width={8} height={55} rx={3} fill="#17191C" />
        </g>
        <rect x={0} y={320} width={350} height={320} rx={6} fill={PCB_GREEN} stroke="#0F4A2D" strokeWidth={2} />
        <rect x={110} y={420} width={130} height={60} rx={4} fill="#17191C" />
        <text x={175} y={456} fontFamily={MONO} fontSize={13} fill={SILK} textAnchor="middle">ULN2003</text>
        {['A', 'B', 'C', 'D'].map((l, i) => (
          <g key={l}>
            <circle cx={60 + i * 40} cy={540} r={10} fill={coils[i] === '1' ? '#FF5A4E' : '#5A2A28'} />
            <text x={60 + i * 40} y={570} fontFamily={MONO} fontSize={11} fill={SILK} textAnchor="middle">{l}</text>
          </g>
        ))}
        {s.stalled === true && (
          <text x={175} y={395} fontFamily={MONO} fontSize={12} fill="#FFE28A" textAnchor="middle">terlalu cepat: motor tertahan</text>
        )}
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};
