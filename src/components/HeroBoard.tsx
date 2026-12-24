import { PX_PER_MM } from '../geometry/types';
import { findPin, getPart } from '../parts/registry';
import { PartView } from '../render/PartView';

const SANS = "'Manrope', system-ui, sans-serif";
const RIGHT_X = 330;
const LEFT_X = -40;

interface Callout {
  pinId: string;
  title: string;
  sub: string;
}

const CALLOUTS: Callout[] = [
  { pinId: 'R-D23', title: 'D23', sub: 'GPIO23 · MOSI' },
  { pinId: 'R-D2', title: 'D2', sub: 'LED biru onboard' },
  { pinId: 'L-EN', title: 'EN', sub: 'reset board' },
  { pinId: 'L-VIN', title: 'VIN', sub: '5V dari USB' },
];

function CalloutMark({ pinId, title, sub }: Callout) {
  const pin = findPin(getPart('esp32-devkit-v1'), pinId);
  const x0 = pin.at.x * PX_PER_MM;
  const y0 = pin.at.y * PX_PER_MM;
  const right = pinId.startsWith('R-');
  const x1 = right ? RIGHT_X : LEFT_X;
  const tx = x1 + (right ? 10 : -10);
  const anchor = right ? 'start' : 'end';
  return (
    <g aria-hidden="true">
      <path d={`M${x0} ${y0} H${x1}`} stroke="#5BE37A" strokeWidth={1.5} strokeOpacity={0.8} />
      <circle cx={x0} cy={y0} r={12} fill="none" stroke="#5BE37A" strokeWidth={2} />
      <text x={tx} y={y0 - 2} fill="#E9F5EC" fontFamily={SANS} fontSize={15} fontWeight={600} textAnchor={anchor}>{title}</text>
      <text x={tx} y={y0 + 16} fill="#A3B0A8" fontFamily={SANS} fontSize={13} textAnchor={anchor}>{sub}</text>
    </g>
  );
}

export function HeroBoard() {
  return (
    <svg data-hero viewBox="-200 -10 700 575" role="img" aria-label="Ilustrasi ESP32 DevKit V1 30 pin dengan label pin sesuai board asli">
      <PartView partId="esp32-devkit-v1" x={0} y={0} state={{ led: true }} />
      {CALLOUTS.map((c) => (
        <CalloutMark key={c.pinId} {...c} />
      ))}
    </svg>
  );
}
