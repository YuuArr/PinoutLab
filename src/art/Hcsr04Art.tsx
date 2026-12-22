import type { PartArt } from './types';
import { MONO } from './types';

const W = 450;
const BOARD_H = 183;

export const hcsr04Art: PartArt = {
  draw: (state) => (
    <>
      <rect x={0} y={0} width={W} height={BOARD_H} rx={6} fill="#1D5FB4" stroke="#123F7A" strokeWidth={2} />
      {[[95, 'T'], [355, 'R']].map(([cx, t]) => (
        <g key={t}>
          <circle cx={cx} cy={86} r={76} fill="#B8BDC3" stroke="#7E858C" strokeWidth={3} />
          <circle cx={cx} cy={86} r={58} fill="#33373D" />
          <circle cx={cx} cy={86} r={58} fill="none" stroke="#4B5057" strokeWidth={2} strokeDasharray="3 4" />
          <text x={cx} y={176} fontFamily={MONO} fontSize={12} fill="#F4F4F2" textAnchor="middle" fontWeight={600}>{t}</text>
        </g>
      ))}
      <rect x={200} y={20} width={50} height={22} rx={11} fill="#D7DADD" />
      <text x={225} y={112} fontFamily={MONO} fontSize={12} fill="#F4F4F2" textAnchor="middle" fontWeight={600}>HC-SR04</text>
      {typeof state.distanceCm === 'number' && (
        <text x={225} y={132} fontFamily={MONO} fontSize={11} fill="#FFE28A" textAnchor="middle">{`${state.distanceCm} cm`}</text>
      )}
      <rect x={W / 2 - 52} y={BOARD_H - 4} width={104} height={8} fill="#17191C" />
    </>
  ),
  pad: (_pin, x, y) => <rect x={x - 3} y={BOARD_H} width={6} height={y - BOARD_H + 10} fill="#C9CDD1" />,
  label: (_pin, x) => ({ x, y: BOARD_H - 8, anchor: 'middle' }),
  labelColor: '#F4F4F2',
};
