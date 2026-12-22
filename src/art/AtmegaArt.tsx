import type { PartArt } from './types';
import { MONO } from './types';

const BODY_X = 24;
const BODY_W = 53.6;
const H = 355.6;

export const atmegaArt: PartArt = {
  draw: () => (
    <>
      <rect x={BODY_X} y={0} width={BODY_W} height={H} rx={4} fill="#202226" />
      <path d={`M${BODY_X + BODY_W / 2 - 9} 0 a9 9 0 0 0 18 0`} fill="#3A3D42" />
      <circle cx={BODY_X + 9} cy={12} r={3.5} fill="#3A3D42" />
      <text
        x={BODY_X + BODY_W / 2}
        y={H / 2}
        fontFamily={MONO}
        fontSize={11}
        fill="#C9CCD0"
        textAnchor="middle"
        fontWeight={600}
        transform={`rotate(90 ${BODY_X + BODY_W / 2} ${H / 2})`}
      >
        ATMEGA328P-PU
      </text>
    </>
  ),
  pad: (_pin, x, y) => {
    const left = x < BODY_X;
    return <rect x={left ? x - 4 : BODY_X + BODY_W} y={y - 4} width={left ? BODY_X - x + 4 : x + 4 - BODY_X - BODY_W} height={8} fill="#C9CDD1" />;
  },
  label: (_pin, x, y) => (x < BODY_X ? { x: x - 9, y: y + 3.5, anchor: 'end' } : { x: x + 9, y: y + 3.5, anchor: 'start' }),
  labelColor: '#121416',
};
