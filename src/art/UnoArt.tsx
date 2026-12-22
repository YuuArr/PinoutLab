import { milToMm } from '../boards/arduinoUnoR3';
import { PX_PER_MM } from '../geometry/types';
import type { PartArt } from './types';
import { MONO } from './types';

const W = 2700 * 0.254;
const H = 2100 * 0.254;

const px = (xMil: number, yMil: number) => {
  const p = milToMm(xMil, yMil);
  return { x: p.x * PX_PER_MM, y: p.y * PX_PER_MM };
};

function Text({ x, y, children, size = 9, fill = '#F4F4F2', anchor = 'start', weight = 400, italic = false }: {
  x: number; y: number; children: string; size?: number; fill?: string; anchor?: 'start' | 'middle' | 'end'; weight?: number; italic?: boolean;
}) {
  return (
    <text x={x} y={y} fontFamily={MONO} fontSize={size} fill={fill} textAnchor={anchor} fontWeight={weight} fontStyle={italic ? 'italic' : undefined}>
      {children}
    </text>
  );
}

function HeaderBody({ fromMil, toMil, yMil }: { fromMil: number; toMil: number; yMil: number }) {
  const a = px(fromMil, yMil);
  const b = px(toMil, yMil);
  return <rect x={a.x - 13} y={a.y - 13} width={b.x - a.x + 26} height={26} fill="#17191C" />;
}

function Atmega() {
  const x0 = px(1180, 0).x;
  const x1 = px(2520, 0).x;
  const yt = px(0, 820).y;
  const yb = px(0, 480).y;
  return (
    <>
      <rect x={x0} y={yt} width={x1 - x0} height={yb - yt} rx={3} fill="#202226" />
      <path d={`M${x0} ${(yt + yb) / 2 - 10} a10 10 0 0 1 0 20`} fill="#3A3D42" />
      <Text x={(x0 + x1) / 2} y={(yt + yb) / 2 + 4} size={11} fill="#C9CCD0" anchor="middle" weight={600}>ATMEGA328P-PU</Text>
      {Array.from({ length: 14 }, (_, i) => {
        const x = px(1250 + i * 100, 0).x;
        return (
          <g key={i}>
            <rect x={x - 4} y={yb} width={8} height={12} fill="#C9CDD1" />
            <rect x={x - 4} y={yt - 12} width={8} height={12} fill="#C9CDD1" />
          </g>
        );
      })}
    </>
  );
}

function Icsp() {
  const cells = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      const p = px(2600 - j * 100, 1050 - (i - 1) * 100);
      cells.push(
        <g key={`${i}-${j}`}>
          <rect x={p.x - 9} y={p.y - 9} width={18} height={18} fill="#17191C" />
          <rect x={p.x - 3.5} y={p.y - 3.5} width={7} height={7} fill="#C9CDD1" />
        </g>,
      );
    }
  }
  return <>{cells}</>;
}

export const unoArt: PartArt = {
  draw: (state) => (
    <>
      <path
        d={`M0 8 Q0 0 8 0 H${W - 30} L${W} 30 V${H - 8} Q${W} ${H} ${W - 8} ${H} H8 Q0 ${H} 0 ${H - 8} Z`}
        fill="#0E7C86"
        stroke="#075961"
        strokeWidth={2}
      />
      {[[550, 100], [600, 2000], [2600, 1400], [2600, 300]].map(([mx, my]) => {
        const p = px(mx, my);
        return <circle key={`${mx}-${my}`} cx={p.x} cy={p.y} r={11} fill="#F3F3F1" stroke="#C9CDD1" strokeWidth={3} />;
      })}
      <rect x={-26} y={92} width={140} height={118} rx={3} fill="#C3C7CC" stroke="#7D838A" strokeWidth={2} />
      <rect x={-26} y={122} width={40} height={58} fill="#E4E6E8" />
      <rect x={-18} y={388} width={150} height={104} rx={4} fill="#1A1C1F" />
      <circle cx={18} cy={440} r={24} fill="#2B2E33" />
      <rect x={38} y={20} width={40} height={40} rx={3} fill="#D3D6D9" stroke="#80868C" />
      <circle cx={58} cy={40} r={11} fill="#A4302A" />
      <Text x={58} y={76} size={8.5} anchor="middle">RESET</Text>
      <rect x={250} y={190} width={70} height={26} rx={13} fill="#D7DADD" stroke="#8D9399" />
      <Text x={285} y={207} size={8} fill="#3B4046" anchor="middle">16.000</Text>
      {['L', 'TX', 'RX'].map((t, i) => (
        <g key={t}>
          <rect
            data-led={t === 'L' ? 'D13' : undefined}
            x={232}
            y={132 + i * 20}
            width={9}
            height={13}
            fill={t === 'L' && state.led ? '#FFB020' : '#F1C232'}
            opacity={t === 'L' && !state.led ? 0.55 : 1}
          />
          <Text x={250} y={143 + i * 20}>{t}</Text>
        </g>
      ))}
      <rect x={190} y={300} width={46} height={40} fill="#1A1C1F" />
      <rect x={150} y={96} width={70} height={70} fill="#17191C" />
      <Text x={185} y={135} size={8} fill="#B9BDC2" anchor="middle">16U2</Text>
      <Text x={170} y={268} size={46} weight={700} italic>UNO</Text>
      <Text x={172} y={290} size={12}>R3</Text>
      <Text x={560} y={250}>ON</Text>
      <rect x={582} y={240} width={9} height={13} fill="#5BD15B" />
      <HeaderBody fromMil={840} toMil={1740} yMil={2000} />
      <HeaderBody fromMil={1900} toMil={2600} yMil={2000} />
      <HeaderBody fromMil={1000} toMil={1700} yMil={100} />
      <HeaderBody fromMil={2000} toMil={2500} yMil={100} />
      <Text x={px(1900, 0).x} y={px(0, 1700).y} size={10} weight={600}>DIGITAL (PWM~)</Text>
      <Text x={px(1250, 0).x} y={px(0, 380).y} size={10} weight={600}>POWER</Text>
      <Text x={px(2150, 0).x} y={px(0, 380).y} size={10} weight={600}>ANALOG IN</Text>
      <Icsp />
      <Text x={px(2470, 0).x} y={px(0, 1250).y - 6} anchor="middle">ICSP</Text>
      <Atmega />
    </>
  ),
  pad: (_pin, x, y) => <rect x={x - 5} y={y - 5} width={10} height={10} fill="#050506" />,
  label: (pin, x, y) => {
    if (!pin.label) return null;
    return y < 100 ? { x: x + 3, y: y + 22, anchor: 'start', rotate: 90 } : { x: x + 3, y: y - 20, anchor: 'start', rotate: -90 };
  },
  labelColor: '#F4F4F2',
};
