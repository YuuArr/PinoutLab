import type { PartArt } from './types';
import { MONO } from './types';

const W = 282;
const H = 545;
const LED_ON = '#4EA8FF';
const LED_OFF = '#2A3A4F';

function Label({ x, y, children, size = 9, fill = '#F4F4F2' }: { x: number; y: number; children: string; size?: number; fill?: string }) {
  return (
    <text x={x} y={y} fontFamily={MONO} fontSize={size} fill={fill} textAnchor="middle">
      {children}
    </text>
  );
}

export const esp32Art: PartArt = {
  draw: (state) => (
    <>
      <rect x={0} y={0} width={W} height={H} rx={10} fill="#1E242C" stroke="#0E1116" strokeWidth={2} />
      <rect x={62} y={6} width={158} height={262} rx={3} fill="#24303D" stroke="#0E1116" strokeWidth={1.5} />
      <path d="M78 22 h18 v26 h14 v-26 h14 v26 h14 v-26 h14 v26 h14 v-26 h18" fill="none" stroke="#C9A24A" strokeWidth={3} />
      <rect x={70} y={66} width={142} height={196} rx={2} fill="#C8CCD1" stroke="#9AA0A6" />
      <rect x={76} y={72} width={130} height={184} rx={2} fill="none" stroke="#B3B8BE" />
      <Label x={141} y={150} size={12.5} fill="#3B4046">ESP-WROOM-32</Label>
      <Label x={141} y={170} size={10} fill="#545A61">Wi-Fi · BT · BLE</Label>
      <Label x={141} y={230} fill="#6A7077">ESP32-D0WDQ6</Label>
      <rect x={104} y={292} width={74} height={34} rx={2} fill="#16191E" />
      <rect x={128} y={282} width={26} height={10} fill="#B9BDC2" />
      <Label x={141} y={314} fill="#C9CCD0">AMS1117</Label>
      <rect x={114} y={344} width={54} height={54} rx={3} fill="#121418" />
      <Label x={141} y={374} fill="#C9CCD0">CP2102</Label>
      <rect x={88} y={414} width={12} height={8} fill="#D33A2C" />
      <Label x={94} y={436} size={8}>PWR</Label>
      <rect data-led="D2" x={182} y={414} width={12} height={8} fill={state.led ? LED_ON : LED_OFF} />
      <Label x={188} y={436} size={8}>D2</Label>
      <rect x={70} y={452} width={34} height={30} rx={3} fill="#D9DCDF" stroke="#8A9096" />
      <circle cx={87} cy={467} r={8} fill="#2A2E33" />
      <Label x={87} y={496}>EN</Label>
      <rect x={178} y={452} width={34} height={30} rx={3} fill="#D9DCDF" stroke="#8A9096" />
      <circle cx={195} cy={467} r={8} fill="#2A2E33" />
      <Label x={195} y={496}>BOOT</Label>
      <rect x={114} y={510} width={54} height={44} rx={4} fill="#C3C7CC" stroke="#80868C" />
      <rect x={124} y={540} width={34} height={8} rx={2} fill="#3A3F45" />
    </>
  ),
  pad: (_pin, x, y) => (
    <>
      <circle cx={x} cy={y} r={7.5} fill="#C9A24A" stroke="#8A6D2A" />
      <circle cx={x} cy={y} r={3.2} fill="#14181D" />
    </>
  ),
  label: (pin, x, y) => (pin.id.startsWith('L-') ? { x: x + 14, y: y + 3.5, anchor: 'start' } : { x: x - 14, y: y + 3.5, anchor: 'end' }),
  labelColor: '#F4F4F2',
};
