import type { PinDef } from '../geometry/types';
import type { LabelPos, PartArt, PartState } from './types';
import { MONO } from './types';

const GOLD = '#D9A441';
const PCB_BLUE = '#1D5FB4';
const PCB_RED = '#B3262E';
const SILK = '#F4F4F2';
const COPPER = '#D8A25A';

const headerPad = (_pin: PinDef, x: number, y: number) => <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill={GOLD} stroke="#8B6A22" />;
const aboveLabel = (_pin: PinDef, x: number, y: number): LabelPos => ({ x, y: y - 10, anchor: 'middle' });
const num = (s: PartState, k: string, d: number) => (typeof s[k] === 'number' ? (s[k] as number) : d);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Papan pembanding LM393: potensiometer biru, IC, LED daya dan LED DO. Lebar `w` px, mulai dari y. */
function lm393Board(s: PartState, w: number, y: number, h: number, attr: string) {
  const cx = w / 2;
  return (
    <>
      <rect x={0} y={y} width={w} height={h} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
      <rect x={cx - 25} y={y + 20} width={50} height={46} rx={4} fill="#2C6FD6" stroke="#1A4A96" />
      <circle cx={cx} cy={y + 43} r={11} fill="#D9DEE3" />
      <rect x={cx - 28} y={y + 78} width={56} height={24} rx={2} fill="#17191C" />
      <circle cx={18} cy={y + 30} r={6} fill={s.powered ? '#FF5A4E' : '#5A2A28'} />
      <circle {...{ [attr]: s.doLow ? 'aktif' : 'diam' }} cx={w - 18} cy={y + 30} r={6} fill={s.doLow ? '#5BDC72' : '#1F4A2A'} />
    </>
  );
}

export const soilMoistureArt: PartArt = {
  draw: (s) => {
    const wet = clamp01(num(s, 'level', 0.3));
    return (
      <>
        <path d="M30 0 H80 V500 L55 560 L30 500 Z M120 0 H170 V500 L145 560 L120 500 Z" fill="#C9CDD1" stroke="#8A9097" strokeWidth={2} />
        <rect x={30} y={0} width={140} height={60} fill="#C9CDD1" stroke="#8A9097" strokeWidth={2} />
        <path d="M45 70 V490 M155 70 V490" stroke={COPPER} strokeWidth={8} />
        <rect data-soil-wet={wet.toFixed(2)} x={0} y={300} width={200} height={240} fill="#6B4A2B" opacity={0.25 + 0.55 * wet} />
        <text x={100} y={430} fontFamily={MONO} fontSize={26} fill={SILK} textAnchor="middle" fontWeight={600}>{`${Math.round(wet * 100)}%`}</text>
        {lm393Board(s, 200, 580, 180, 'data-soil-do')}
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const mq2Art: PartArt = {
  draw: (s) => {
    const gas = clamp01(num(s, 'level', 0.1));
    return (
      <>
        <rect x={0} y={0} width={220} height={340} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
        <circle cx={110} cy={110} r={90} fill="#B9BEC4" stroke="#7D838A" strokeWidth={3} />
        <circle cx={110} cy={110} r={70} fill="#9EA4AB" />
        {Array.from({ length: 7 }, (_, i) => (
          <line key={i} x1={50 + i * 20} y1={50} x2={50 + i * 20} y2={170} stroke="#7D838A" strokeWidth={2} />
        ))}
        {gas > 0.05 && <circle data-mq2-gas={gas.toFixed(2)} cx={110} cy={110} r={100} fill="#6E6E6E" opacity={0.5 * gas} />}
        <text x={110} y={225} fontFamily={MONO} fontSize={16} fill={SILK} textAnchor="middle" fontWeight={600}>MQ-2</text>
        {lm393Board({ ...s }, 220, 230, 110, 'data-mq2-do')}
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const flameArt: PartArt = {
  draw: (s) => {
    const fire = clamp01(num(s, 'level', 0));
    return (
      <>
        {fire > 0.05 && (
          <path
            data-flame={fire.toFixed(2)}
            d="M75 -10 C40 -40 60 -80 75 -110 C90 -80 115 -50 90 -20 C100 -40 95 -55 85 -60 C85 -35 70 -30 75 -10 Z"
            fill="#FF8A1F"
            opacity={0.35 + 0.65 * fire}
            transform={`translate(${75 * (1 - (0.6 + 0.4 * fire))} ${-10 * (1 - fire)}) scale(${0.6 + 0.4 * fire} 1)`}
          />
        )}
        <rect x={0} y={20} width={150} height={340} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
        <path d="M55 70 V35 A20 20 0 0 1 95 35 V70 Z" fill="#17191C" stroke="#000" />
        <line x1={65} y1={70} x2={65} y2={110} stroke="#B8BCC0" strokeWidth={4} />
        <line x1={85} y1={70} x2={85} y2={110} stroke="#B8BCC0" strokeWidth={4} />
        {lm393Board(s, 150, 160, 200, 'data-flame-do')}
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const rainArt: PartArt = {
  draw: (s) => {
    const wet = clamp01(num(s, 'level', 0));
    const drops = Math.round(wet * 14);
    return (
      <>
        <rect x={0} y={0} width={540} height={400} rx={6} fill="#1E7A4C" stroke="#0F4A2D" strokeWidth={2} />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${i % 2 ? 60 : 40} ${40 + i * 38} H${i % 2 ? 500 : 480}`} stroke="#C9CDD1" strokeWidth={10} />
        ))}
        <path d="M40 40 V344 M500 78 V382" stroke="#C9CDD1" strokeWidth={10} />
        {Array.from({ length: drops }, (_, i) => (
          <ellipse key={i} cx={70 + ((i * 137) % 400)} cy={60 + ((i * 89) % 300)} rx={14} ry={18} fill="#7FC3FF" opacity={0.75} />
        ))}
        <rect data-rain-wet={wet.toFixed(2)} x={0} y={0} width={540} height={400} rx={6} fill="#7FC3FF" opacity={0.25 * wet} />
        <path d="M250 400 V440 M290 400 V440" stroke="#17191C" strokeWidth={6} />
        <g transform="translate(170 440)">{lm393Board(s, 200, 0, 260, 'data-rain-do')}</g>
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const waterLevelArt: PartArt = {
  draw: (s) => {
    const depth = clamp01(num(s, 'level', 0));
    const top = 40;
    const bottom = 440;
    return (
      <>
        <rect x={0} y={0} width={200} height={650} rx={8} fill={PCB_RED} stroke="#7A1A20" strokeWidth={2} />
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} x={30 + i * 15} y={top} width={8} height={bottom - top} fill={COPPER} />
        ))}
        <rect data-water={depth.toFixed(2)} x={0} y={bottom - (bottom - top) * depth} width={200} height={(bottom - top) * depth} fill="#3D8BFF" opacity={0.45} />
        <circle cx={100} cy={500} r={10} fill={s.powered ? '#FF5A4E' : '#5A2A28'} />
        <text x={100} y={560} fontFamily={MONO} fontSize={18} fill={SILK} textAnchor="middle" fontWeight={600}>{`${Math.round(depth * 100)}%`}</text>
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

export const ds18b20Art: PartArt = {
  draw: (s) => (
    <>
      <rect x={70} y={0} width={60} height={220} rx={28} fill="#C9CDD1" stroke="#8A9097" strokeWidth={2} />
      <rect x={78} y={220} width={44} height={40} fill="#17191C" />
      <path d="M90 260 C90 320 60 360 60 430 M100 260 C100 330 100 380 100 430 M110 260 C110 320 140 360 140 430" stroke="#17191C" strokeWidth={10} fill="none" />
      <path d="M60 430 V480 M100 430 V480 M140 430 V480" stroke="#17191C" strokeWidth={10} />
      <rect x={0} y={480} width={200} height={220} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
      <rect x={30} y={495} width={140} height={60} rx={4} fill="#2E8B57" stroke="#1D5C39" />
      <circle cx={100} cy={600} r={7} fill={s.powered ? '#FF5A4E' : '#5A2A28'} />
      {typeof s.tempC === 'number' && (
        <text data-ds18b20={s.tempC.toFixed(1)} x={100} y={120} fontFamily={MONO} fontSize={18} fill="#17191C" textAnchor="middle" fontWeight={600} transform="rotate(-90 100 120)">
          {`${s.tempC.toFixed(1)}°C`}
        </text>
      )}
    </>
  ),
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};

const OLED_W = 128;
const OLED_H = 64;
const OLED_PX = 2;
const OLED_X = 7;
const OLED_Y = 75;

/** Piksel OLED dari buffer heksadesimal SSD1306 (8 halaman × 128 kolom, bit 0 = baris atas). Satu path per baris. */
function oledPath(fb: string): string {
  if (fb.length < (OLED_W * OLED_H) / 4) return '';
  const bytes = new Uint8Array(1024);
  for (let i = 0; i < 1024; i++) bytes[i] = parseInt(fb.slice(i * 2, i * 2 + 2), 16);
  let d = '';
  for (let y = 0; y < OLED_H; y++) {
    const page = y >> 3;
    const bit = 1 << (y & 7);
    let x = 0;
    while (x < OLED_W) {
      if (!(bytes[page * OLED_W + x] & bit)) {
        x++;
        continue;
      }
      const start = x;
      while (x < OLED_W && bytes[page * OLED_W + x] & bit) x++;
      d += `M${OLED_X + start * OLED_PX} ${OLED_Y + y * OLED_PX}h${(x - start) * OLED_PX}v${OLED_PX}h${-(x - start) * OLED_PX}z`;
    }
  }
  return d;
}

export const oledArt: PartArt = {
  draw: (s) => {
    const on = s.powered === true && s.on === true;
    const d = on ? oledPath(String(s.fb ?? '')) : '';
    const invert = s.invert === true;
    return (
      <>
        <rect x={0} y={0} width={270} height={270} rx={10} fill="#1A3F7A" stroke="#0E2547" strokeWidth={2} />
        <rect x={0} y={45} width={270} height={190} fill="#0B0C0E" />
        <rect data-oled={on ? 'nyala' : 'mati'} x={OLED_X} y={OLED_Y} width={OLED_W * OLED_PX} height={OLED_H * OLED_PX} fill={on && invert ? '#9FE7FF' : '#050608'} />
        {d && <path data-oled-pixels={d.length} d={d} fill={invert ? '#050608' : '#9FE7FF'} />}
        <text x={135} y={258} fontFamily={MONO} fontSize={12} fill={SILK} textAnchor="middle">SSD1306 · 0x3C</text>
      </>
    );
  },
  pad: headerPad,
  label: (_pin, x, y) => ({ x, y: y + 22, anchor: 'middle' }),
  labelColor: SILK,
};

export const rtcArt: PartArt = {
  draw: (s) => (
    <>
      <rect x={0} y={0} width={380} height={220} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
      <rect x={110} y={40} width={90} height={70} rx={3} fill="#17191C" />
      <text x={155} y={82} fontFamily={MONO} fontSize={12} fill="#9AA1A8" textAnchor="middle">DS3231</text>
      <rect x={230} y={50} width={60} height={34} rx={2} fill="#17191C" />
      <circle cx={300} cy={160} r={46} fill="#C9CDD1" stroke="#8A9097" strokeWidth={2} opacity={0.6} />
      <text x={300} y={165} fontFamily={MONO} fontSize={11} fill="#3A3F45" textAnchor="middle">CR2032</text>
      <circle cx={70} cy={190} r={6} fill={s.powered ? '#FF5A4E' : '#5A2A28'} />
      {typeof s.time === 'string' && (
        <text data-rtc={s.time} x={155} y={160} fontFamily={MONO} fontSize={18} fill="#FFE28A" textAnchor="middle" fontWeight={600}>{s.time}</text>
      )}
      {typeof s.date === 'string' && <text x={155} y={188} fontFamily={MONO} fontSize={12} fill={SILK} textAnchor="middle">{s.date}</text>}
    </>
  ),
  pad: headerPad,
  label: (_pin, x, y) => ({ x: x + 10, y: y + 3.5, anchor: 'start' }),
  labelColor: SILK,
};

/** Ruas satu digit TM1637 (bit 0 = a ... bit 6 = g): [x, y, lebar, tinggi]. */
const TM_SEGS: [number, number, number, number][] = [
  [14, 0, 40, 8],
  [54, 6, 8, 46],
  [54, 62, 8, 46],
  [14, 106, 40, 8],
  [6, 62, 8, 46],
  [6, 6, 8, 46],
  [14, 53, 40, 8],
];

export const tm1637Art: PartArt = {
  draw: (s) => {
    const on = s.powered === true && s.on === true;
    const digits = String(s.digits ?? '').split(',').map((h) => parseInt(h, 16) || 0);
    const glow = on ? 0.45 + 0.55 * (num(s, 'brightness', 7) / 7) : 0;
    return (
      <>
        <rect x={0} y={0} width={420} height={240} rx={6} fill={PCB_BLUE} stroke="#123F7A" strokeWidth={2} />
        <rect x={20} y={30} width={360} height={180} rx={4} fill="#17191C" />
        {[0, 1, 2, 3].map((i) => {
          const segs = on ? digits[i] ?? 0 : 0;
          const ox = 48 + i * 82 + (i >= 2 ? 10 : 0);
          return (
            <g key={i} transform={`translate(${ox} 62)`}>
              {TM_SEGS.map(([x, y, w, h], b) => (
                <rect key={b} x={x} y={y} width={w} height={h} rx={3} fill={segs & (1 << b) ? '#FF3B2F' : '#3A2422'} opacity={segs & (1 << b) ? glow : 1} />
              ))}
            </g>
          );
        })}
        {[0, 1].map((k) => (
          <circle key={k} cx={210} cy={100 + k * 40} r={6} fill={on && (digits[1] ?? 0) & 0x80 ? '#FF3B2F' : '#3A2422'} opacity={on && (digits[1] ?? 0) & 0x80 ? glow : 1} />
        ))}
        <text data-tm1637={on ? digits.map((d) => d.toString(16).padStart(2, '0')).join(',') : 'mati'} x={200} y={228} fontFamily={MONO} fontSize={11} fill={SILK} textAnchor="middle">TM1637</text>
      </>
    );
  },
  pad: headerPad,
  label: (_pin, x, y) => ({ x: x - 10, y: y + 3.5, anchor: 'end' }),
  labelColor: SILK,
};

/** Sensor garis 5 titik: tiap TCRT5000 punya LED indikator yang menyala saat di atas garis hitam. */
export const lineSensor5Art: PartArt = {
  draw: (s) => {
    const bits = String(s.line ?? '00000');
    return (
      <>
        <rect x={0} y={0} width={800} height={220} rx={8} fill="#1B1D20" stroke="#000" strokeWidth={2} />
        {[0, 1, 2, 3, 4].map((i) => {
          const cx = 400 + (i - 2) * 140;
          const on = s.powered === true && bits[i] === '1';
          return (
            <g key={i} data-line-led={i + 1} data-on={on ? '1' : '0'}>
              <rect x={cx - 40} y={30} width={80} height={60} rx={6} fill="#2A2C30" stroke="#55585C" />
              <circle cx={cx - 18} cy={60} r={14} fill="#2B4E8C" />
              <circle cx={cx + 18} cy={60} r={14} fill="#18191B" stroke="#444" />
              <circle cx={cx} cy={125} r={10} fill={on ? '#FF5A4E' : '#4A2523'} />
              <text x={cx} y={160} fontFamily={MONO} fontSize={22} fill={SILK} textAnchor="middle">{`S${i + 1}`}</text>
            </g>
          );
        })}
      </>
    );
  },
  pad: headerPad,
  label: aboveLabel,
  labelColor: SILK,
};
