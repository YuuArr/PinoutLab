import type { PinDef } from '../geometry/types';
import type { PartArt } from './types';
import { MONO } from './types';

const GOLD = '#D9A441';
const SILK = '#F4F4F2';

const headerPad = (_pin: PinDef, x: number, y: number) => <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill={GOLD} stroke="#8B6A22" />;

/** Antena: jalur tembaga persegi bertingkat di bagian atas papan. */
const ANTENNA = [0, 1, 2, 3].map((i) => ({ x: 40 + i * 14, y: 30 + i * 14, w: 320 - i * 28, h: 300 - i * 28 }));

export const rc522Art: PartArt = {
  draw: (s) => {
    const card = typeof s.card === 'string' ? s.card : '';
    const read = s.read === true;
    return (
      <>
        <rect x={0} y={0} width={400} height={600} rx={10} fill="#1D5FB4" stroke="#123F7A" strokeWidth={2} />
        {ANTENNA.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={18} fill="none" stroke="#D8A25A" strokeWidth={5} opacity={0.75} />
        ))}
        <rect x={140} y={390} width={120} height={120} rx={4} fill="#17191C" />
        <text x={200} y={455} fontFamily={MONO} fontSize={16} fill="#9AA1A8" textAnchor="middle">MFRC522</text>
        <circle cx={340} cy={430} r={10} fill={s.powered ? '#FF5A4E' : '#5A2A28'} />
        <text x={200} y={545} fontFamily={MONO} fontSize={18} fill={SILK} textAnchor="middle">RFID-RC522</text>
        {card && (
          <g data-rfid-card={card} data-rfid-read={read ? '1' : '0'}>
            <rect x={70} y={80} width={260} height={170} rx={16} fill="#F7F5EF" stroke={read ? '#3FB868' : '#8A9097'} strokeWidth={read ? 8 : 4} opacity={0.95} />
            <text x={200} y={155} fontFamily={MONO} fontSize={26} fill="#1B1D20" textAnchor="middle" fontWeight={600}>{card}</text>
            <text x={200} y={200} fontFamily={MONO} fontSize={18} fill="#3A3F45" textAnchor="middle">{String(s.uid ?? '')}</text>
          </g>
        )}
      </>
    );
  },
  pad: headerPad,
  label: (_pin, x, y) => ({ x, y: y - 12, anchor: 'middle' }),
  labelColor: SILK,
};
