import { ART } from '../art';
import type { PartState } from '../art/types';
import { MONO } from '../art/types';
import { PX_PER_MM, type PartId, type PinDef } from '../geometry/types';
import { getPart } from '../parts/registry';

export type { PartState };
/** Jari-jari area klik/arah kursor di sekitar pad pin. */
const PIN_HIT_PX = 9;

export type Rotation = 0 | 90 | 180 | 270;

export interface PartViewProps {
  partId: PartId;
  x: number;
  y: number;
  rotation?: Rotation;
  scale?: number;
  state?: PartState;
  showLabels?: boolean;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function pinTooltip(pin: PinDef): string {
  const name = pin.label && pin.label !== pin.func ? `${pin.label} — ${pin.func}` : pin.func;
  return pin.warn ? `${name}. Perhatian: ${pin.warn}` : name;
}

export function partTransform(x: number, y: number, rotation: Rotation = 0, scale = 1): string {
  return `translate(${x} ${y}) rotate(${rotation}) scale(${scale})`;
}

export function PartView({ partId, x, y, rotation = 0, scale = 1, state = {}, showLabels = true }: PartViewProps) {
  const part = getPart(partId);
  const art = ART[partId];
  return (
    <g data-part={partId} transform={partTransform(x, y, rotation, scale)}>
      <title>{part.name}</title>
      {art.draw(state)}
      {part.pins.map((pin) => {
        const px = round1(pin.at.x * PX_PER_MM);
        const py = round1(pin.at.y * PX_PER_MM);
        // Soket USB sudah tergambar di art board; label dan pad header tidak cocok untuknya.
        const isUsb = pin.kind === 'usb';
        const label = showLabels && pin.label && !isUsb ? art.label(pin, px, py) : null;
        return (
          <g key={pin.id} data-pin={pin.id} data-x={px} data-y={py}>
            <title>{pinTooltip(pin)}</title>
            {isUsb ? <circle data-usb cx={px} cy={py} r={5} fill="#2B2E33" stroke="#C9CDD1" strokeWidth={2} /> : art.pad(pin, px, py)}
            <circle data-hit cx={px} cy={py} r={PIN_HIT_PX} fill="transparent" />
            {label && (
              <text
                x={label.x}
                y={label.y}
                textAnchor={label.anchor}
                fontFamily={MONO}
                fontSize={9.5}
                fill={art.labelColor ?? '#121416'}
                transform={label.rotate ? `rotate(${label.rotate} ${label.x} ${label.y})` : undefined}
              >
                {pin.label}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
