import { RAIL_HOLES } from '../parts/powerRail';
import type { PartArt } from './types';
import { MONO } from './types';

const W = RAIL_HOLES * 25.4 + 40;

export const powerRailArt: PartArt = {
  draw: () => (
    <>
      <rect x={0} y={0} width={W} height={80} rx={4} fill="#F1F0EC" stroke="#CFCCC4" />
      <path d={`M10 10 H${W - 10}`} stroke="#D33A2C" strokeWidth={2} />
      <path d={`M10 70 H${W - 10}`} stroke="#2B5BD7" strokeWidth={2} />
      <text x={6} y={32} fontFamily={MONO} fontSize={14} fill="#D33A2C" fontWeight={700}>+</text>
      <text x={6} y={60} fontFamily={MONO} fontSize={14} fill="#2B5BD7" fontWeight={700}>−</text>
    </>
  ),
  pad: (_pin, x, y) => <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill="#4A4A48" />,
  label: () => null,
};
