import type { PartArt } from './types';
import { MONO } from './types';

/** Badan servo mulai x=132 px; konektor kabel di x 0–34. */
const BODY_X = 132;
const HORN_CX = 302;
const HORN_CY = 61;
const WIRE_Y = [70, 95.4, 120.8];
const WIRE_COLORS = ['#7A4A22', '#D33A2C', '#F08A24'];

export const sg90Art: PartArt = {
  draw: (state) => (
    <>
      <rect x={BODY_X - 40} y={40} width={320} height={16} rx={3} fill="#2F6FD6" opacity={0.85} />
      <rect x={BODY_X} y={0} width={230} height={122} rx={6} fill="#2F6FD6" stroke="#1D4C99" strokeWidth={2} />
      <circle cx={HORN_CX} cy={HORN_CY} r={34} fill="#3B7EE4" stroke="#1D4C99" strokeWidth={2} />
      <g data-horn transform={`rotate(${Number(state.servoAngle ?? 90) - 90} ${HORN_CX} ${HORN_CY})`}>
        <rect x={HORN_CX - 10} y={-14} width={20} height={150} rx={10} fill="#F4F4F2" stroke="#B8BCC0" />
      </g>
      <circle cx={HORN_CX} cy={HORN_CY} r={9} fill="#C9CDD1" />
      <text x={BODY_X + 80} y={68} fontFamily={MONO} fontSize={15} fill="#FFFFFF" textAnchor="middle" fontWeight={700}>SG90</text>
      {WIRE_Y.map((y, i) => (
        <path key={y} d={`M${BODY_X} ${76 + i * 8} C ${BODY_X - 40} ${76 + i * 8} 70 ${y} 34 ${y}`} stroke={WIRE_COLORS[i]} strokeWidth={5} fill="none" />
      ))}
      <rect x={0} y={WIRE_Y[0] - 14} width={34} height={WIRE_Y[2] - WIRE_Y[0] + 28} fill="#17191C" />
    </>
  ),
  pad: (_pin, x, y) => <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill="#C9CDD1" />,
  label: () => null,
};
