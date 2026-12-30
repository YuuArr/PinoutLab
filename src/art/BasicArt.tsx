import type { PinDef } from '../geometry/types';
import type { LabelPos, PartArt } from './types';
import { MONO } from './types';

const LEG = '#B8BCC0';
const PCB_RED = '#B3262B';

const legPad = (_pin: PinDef, x: number, y: number) => <circle cx={x} cy={y} r={3.2} fill={LEG} stroke="#8E9297" strokeWidth={1} />;
const squarePad = (_pin: PinDef, x: number, y: number) => <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill="#D9A441" stroke="#8B6A22" />;
const noLabel = () => null;
const below = (_pin: PinDef, x: number, y: number): LabelPos => ({ x, y: y + 16, anchor: 'middle' });
const above = (_pin: PinDef, x: number, y: number): LabelPos => ({ x, y: y - 9, anchor: 'middle' });

/** Warna LED dari props.value di circuit.json; bawaannya merah. */
export const LED_COLORS: Record<string, { body: string; lit: string; edge: string }> = {
  merah: { body: '#E0322B', lit: '#FF5A4E', edge: '#9E1C17' },
  kuning: { body: '#E8B414', lit: '#FFD84A', edge: '#9C7608' },
  hijau: { body: '#2E9E46', lit: '#5BDC72', edge: '#1B6A2C' },
  biru: { body: '#2C6FD6', lit: '#5C9BFF', edge: '#1A4A96' },
  putih: { body: '#D9DEE3', lit: '#FFFFFF', edge: '#9AA1A8' },
};

/** Nama warna bahasa Inggris yang juga dipakai di circuit.json. */
const LED_ALIASES: Record<string, string> = { red: 'merah', yellow: 'kuning', green: 'hijau', blue: 'biru', white: 'putih' };

export function ledColor(value: unknown): (typeof LED_COLORS)[string] {
  const name = String(value ?? '').trim().toLowerCase();
  return LED_COLORS[LED_ALIASES[name] ?? name] ?? LED_COLORS.merah;
}

export const ledArt: PartArt = {
  draw: (state) => {
    const on = Boolean(state.on);
    const level = Math.max(0.15, Math.min(1, Number(state.brightness ?? 1)));
    const c = ledColor(state.value);
    return (
      <>
        {on && <circle data-led-glow cx={29} cy={30} r={34} fill={c.lit} opacity={0.28 * level} />}
        <line x1={16.3} y1={70} x2={16.3} y2={150} stroke={LEG} strokeWidth={4} />
        <line x1={41.7} y1={70} x2={41.7} y2={136} stroke={LEG} strokeWidth={4} />
        <path d="M4 70 V30 A25 25 0 0 1 54 30 V64 H50 V70 Z" fill={on ? c.lit : c.body} opacity={on ? 0.75 + 0.25 * level : 0.55} stroke={c.edge} strokeWidth={1.5} />
        <rect x={0} y={64} width={58} height={7} rx={1.5} fill={on ? c.lit : c.body} opacity={0.8} stroke={c.edge} />
      </>
    );
  },
  pad: (_pin, x, y) => <circle cx={x} cy={y} r={3} fill={LEG} />,
  label: (_pin, x, y) => ({ x, y: y + 15, anchor: 'middle' }),
};

const BAND: Record<string, string[]> = {
  '220 Ω': ['#D33A2C', '#D33A2C', '#7A4A22'],
  '330 Ω': ['#F08A24', '#F08A24', '#7A4A22'],
  '1 kΩ': ['#7A4A22', '#1B1D20', '#D33A2C'],
  '2 kΩ': ['#D33A2C', '#1B1D20', '#D33A2C'],
  '10 kΩ': ['#7A4A22', '#1B1D20', '#F08A24'],
};

export const resistorArt: PartArt = {
  draw: (state) => {
    const value = String(state.value ?? '');
    const bands = BAND[value] ?? ['#7A4A22', '#1B1D20', '#1B1D20'];
    return (
      <>
        <line x1={9.2} y1={15} x2={110.8} y2={15} stroke={LEG} strokeWidth={3} />
        <rect x={28} y={3.5} width={64} height={23} rx={10} fill="#D8C08E" stroke="#A88E5A" />
        {bands.map((c, i) => (
          <rect key={i} x={38 + i * 9} y={3.5} width={5} height={23} fill={c} />
        ))}
        <rect x={78} y={3.5} width={5} height={23} fill="#C9A13B" />
        {value && (
          <text x={60} y={-6} textAnchor="middle" fontFamily={MONO} fontSize={11} fill="#121416">
            {value}
          </text>
        )}
      </>
    );
  },
  pad: (_pin, x, y) => <circle cx={x} cy={y} r={3} fill={LEG} />,
  label: noLabel,
};

export const buttonArt: PartArt = {
  draw: (state) => {
    const pressed = Boolean(state.pressed);
    return (
      <>
        <rect x={7.5} y={7.5} width={65} height={65} rx={3} fill="#2A2D31" stroke="#0E0F11" />
        <circle data-button={pressed ? 'ditekan' : 'lepas'} cx={40} cy={40} r={pressed ? 17 : 19} fill={pressed ? '#3F444B' : '#17191C'} stroke="#0E0F11" strokeWidth={2} />
      </>
    );
  },
  pad: legPad,
  label: noLabel,
};

export const buzzerArt: PartArt = {
  draw: (state) => (
    <>
      <circle cx={60} cy={60} r={60} fill="#17191C" stroke="#000" />
      <circle cx={60} cy={60} r={9} fill="#2F3236" />
      {Boolean(state.on) && (
        <g data-buzzer="bunyi" stroke="#B4532A" strokeWidth={3} fill="none">
          <path d="M126 40 Q140 60 126 80" />
          <path d="M136 30 Q156 60 136 90" />
        </g>
      )}
      <text x={60} y={104} textAnchor="middle" fontFamily={MONO} fontSize={11} fill="#E3E3DF">
        +
      </text>
    </>
  ),
  pad: legPad,
  label: above,
  labelColor: '#E3E3DF',
};

export const potentiometerArt: PartArt = {
  draw: (state) => {
    const value = Math.max(0, Math.min(1, Number(state.value ?? 0.5)));
    const angle = -135 + value * 270;
    return (
      <>
        <rect x={0} y={20} width={160} height={140} rx={6} fill="#2B5BD7" stroke="#1D3F99" />
        <circle cx={80} cy={85} r={48} fill="#C9CDD1" stroke="#8E9297" strokeWidth={2} />
        <g data-pot={Math.round(value * 100)} transform={`rotate(${angle} 80 85)`}>
          <rect x={76} y={40} width={8} height={36} rx={3} fill="#575D64" />
        </g>
      </>
    );
  },
  pad: legPad,
  label: below,
};

export const l298nArt: PartArt = {
  draw: (state) => (
    <>
      <rect x={0} y={0} width={430} height={430} rx={8} fill={PCB_RED} stroke="#7E1A1E" strokeWidth={2} />
      {[24, 406].map((x) => [24, 406].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={14} fill="#FFFFFF" stroke="#7E1A1E" />))}
      <rect x={120} y={40} width={190} height={170} rx={4} fill="#17191C" />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={130 + i * 18} y={40} width={10} height={170} fill="#2A2D31" />
      ))}
      <rect x={140} y={220} width={150} height={60} rx={3} fill="#121416" />
      <text x={215} y={256} textAnchor="middle" fontFamily={MONO} fontSize={18} fill="#E3E3DF" fontWeight={700}>
        L298N
      </text>
      <rect x={0} y={130} width={50} height={92} fill="#2F6FD6" stroke="#1D4C99" />
      <rect x={380} y={130} width={50} height={92} fill="#2F6FD6" stroke="#1D4C99" />
      <rect x={52} y={380} width={130} height={50} fill="#2F6FD6" stroke="#1D4C99" />
      <rect x={236} y={392} width={160} height={26} fill="#17191C" />
      {Boolean(state.powered) && <circle data-l298n-led cx={330} cy={330} r={7} fill="#E0322B" />}
      <circle cx={330} cy={330} r={7} fill="none" stroke="#7E1A1E" />
    </>
  ),
  pad: (pin, x, y) => (pin.id.startsWith('OUT') || ['12V', 'GND', '5V'].includes(pin.id) ? <circle cx={x} cy={y} r={9} fill="#C9CDD1" stroke="#575D64" /> : squarePad(pin, x, y)),
  label: (pin, x, y) => {
    if (pin.id === 'OUT1' || pin.id === 'OUT2') return { x: x + 30, y: y + 4, anchor: 'start' };
    if (pin.id === 'OUT3' || pin.id === 'OUT4') return { x: x - 30, y: y + 4, anchor: 'end' };
    if (['12V', 'GND', '5V'].includes(pin.id)) return { x, y: y - 30, anchor: 'middle' };
    return { x, y: y - 22, anchor: 'start', rotate: -90 };
  },
  labelColor: '#FFFFFF',
};

export const ttMotorArt: PartArt = {
  draw: (state) => {
    const speed = Number(state.speed ?? 0);
    const dir = speed > 0 ? 'maju' : speed < 0 ? 'mundur' : 'diam';
    return (
      <>
        <rect x={0} y={0} width={420} height={225} rx={8} fill="#F2C230" stroke="#B48C12" strokeWidth={2} />
        <rect x={420} y={20} width={230} height={185} rx={10} fill="#C9CDD1" stroke="#8E9297" strokeWidth={2} />
        <circle cx={130} cy={112} r={60} fill="#E3B21E" stroke="#B48C12" strokeWidth={2} />
        <g data-motor={dir} className={dir === 'diam' ? undefined : `motor-spin motor-${dir}`} style={{ transformOrigin: '130px 112px', transformBox: 'view-box' }}>
          <rect x={122} y={52} width={16} height={120} rx={4} fill="#FFFFFF" stroke="#8E9297" />
        </g>
        <text x={290} y={120} textAnchor="middle" fontFamily={MONO} fontSize={18} fill="#5C4708">
          {dir === 'diam' ? 'TT 1:48' : dir === 'maju' ? '↻ maju' : '↺ mundur'}
        </text>
      </>
    );
  },
  pad: (_pin, x, y) => <rect x={x - 6} y={y - 4} width={12} height={8} fill="#C9A13B" stroke="#8B6A22" />,
  label: noLabel,
};

export const batteryArt: PartArt = {
  draw: () => (
    <>
      <rect x={60} y={0} width={710} height={410} rx={10} fill="#17191C" />
      {[30, 220].map((y) => (
        <g key={y}>
          <rect x={95} y={y} width={650} height={160} rx={80} fill="#2E9E5B" stroke="#1F6B3D" strokeWidth={2} />
          <text x={420} y={y + 92} textAnchor="middle" fontFamily={MONO} fontSize={26} fill="#FFFFFF">
            18650 3.7V
          </text>
        </g>
      ))}
      <path d="M20 80 C 40 80 40 70 60 70" stroke="#D33A2C" strokeWidth={6} fill="none" />
      <path d="M20 140 C 40 140 40 150 60 150" stroke="#1B1D20" strokeWidth={6} fill="none" />
    </>
  ),
  pad: (_pin, x, y) => <circle cx={x} cy={y} r={4} fill={LEG} />,
  label: (_pin, x, y) => ({ x: x - 8, y: y + 4, anchor: 'end' }),
};

export const usbPowerArt: PartArt = {
  draw: () => (
    <>
      <rect x={108} y={0} width={44} height={36} rx={5} fill="#3A3F45" stroke="#1A1C1F" />
      <rect x={118} y={36} width={24} height={26} fill="#2B2E33" />
      <rect x={0} y={60} width={260} height={150} rx={20} fill="#F2F3F4" stroke="#9AA0A6" strokeWidth={3} />
      <text x={130} y={128} textAnchor="middle" fontFamily={MONO} fontSize={22} fontWeight={600} fill="#2B2E33">
        USB 5V
      </text>
      <text x={130} y={158} textAnchor="middle" fontFamily={MONO} fontSize={14} fill="#5A6068">
        adaptor 2A
      </text>
      <rect x={80} y={208} width={20} height={28} rx={3} fill="#B9BDC2" stroke="#80868C" />
      <rect x={160} y={208} width={20} height={28} rx={3} fill="#B9BDC2" stroke="#80868C" />
    </>
  ),
  pad: () => null,
  label: () => null,
};

export const power5vArt: PartArt = {
  draw: () => (
    <>
      <rect x={0} y={0} width={200} height={140} rx={6} fill="#1F4F8F" stroke="#143766" />
      <rect x={70} y={0} width={60} height={34} rx={4} fill="#C9CDD1" stroke="#8E9297" />
      <text x={100} y={78} textAnchor="middle" fontFamily={MONO} fontSize={14} fill="#FFFFFF">
        USB 5V · 3.3V
      </text>
    </>
  ),
  pad: squarePad,
  label: above,
  labelColor: '#FFFFFF',
};
