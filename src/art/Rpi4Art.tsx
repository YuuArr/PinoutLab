import type { PinDef } from '../geometry/types';
import type { PartArt } from './types';
import { MONO } from './types';

const W = 850;
const H = 560;

/** Warna konvensi diagram GPIO: 3V3 oranye, 5V merah, GND hitam, ID kuning, GPIO hijau. */
function pinColor(pin: PinDef): string {
  if (pin.label === '3V3') return '#F0A030';
  if (pin.label === '5V') return '#E0453A';
  if (pin.kind === 'ground') return '#111111';
  if (pin.kind === 'control') return '#F2D24B';
  return '#3BAF5C';
}

export const rpi4Art: PartArt = {
  draw: () => (
    <>
      <rect x={0} y={0} width={W} height={H} rx={30} fill="#2E8B57" stroke="#1F6640" strokeWidth={2} />
      {[[35, 35], [615, 35], [35, 525], [615, 525]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={14} fill="#F3F3F1" stroke="#D4B96A" strokeWidth={5} />
      ))}
      <rect x={68} y={8} width={19 * 25.4 + 32} height={54} fill="#17191C" />
      <text x={60} y={52} fontFamily={MONO} fontSize={11} fill="#F4F4F2" textAnchor="end" fontWeight={700}>1</text>
      <rect x={260} y={200} width={150} height={150} rx={4} fill="#BFC3C8" stroke="#8C9298" strokeWidth={2} />
      <text x={335} y={280} fontFamily={MONO} fontSize={12} fill="#3B4046" textAnchor="middle" fontWeight={600}>BCM2711</text>
      <rect x={450} y={230} width={90} height={110} fill="#17191C" />
      <rect x={700} y={20} width={175} height={140} rx={3} fill="#C3C7CC" stroke="#7D838A" strokeWidth={2} />
      <rect x={700} y={190} width={175} height={140} rx={3} fill="#C3C7CC" stroke="#7D838A" strokeWidth={2} />
      <rect x={725} y={220} width={125} height={80} fill="#2B6CD6" />
      <rect x={690} y={360} width={185} height={170} rx={3} fill="#C3C7CC" stroke="#7D838A" strokeWidth={2} />
      <rect x={80} y={520} width={80} height={55} rx={6} fill="#C3C7CC" stroke="#7D838A" />
      <rect x={210} y={525} width={70} height={45} rx={4} fill="#C3C7CC" stroke="#7D838A" />
      <rect x={330} y={525} width={70} height={45} rx={4} fill="#C3C7CC" stroke="#7D838A" />
      <text x={260} y={400} fontFamily={MONO} fontSize={14} fill="#F4F4F2" fontWeight={600}>Raspberry Pi 4 Model B</text>
    </>
  ),
  pad: (pin, x, y) => <rect x={x - 6} y={y - 6} width={12} height={12} fill={pinColor(pin)} stroke="#E6E6E6" strokeWidth={1} />,
  label: (pin, x, y) => {
    const odd = Number(pin.id.slice(1)) % 2 === 1;
    return odd ? { x: x + 3, y: y + 26, anchor: 'start', rotate: 90 } : { x: x + 3, y: y - 26, anchor: 'start', rotate: -90 };
  },
  labelColor: '#121416',
};
