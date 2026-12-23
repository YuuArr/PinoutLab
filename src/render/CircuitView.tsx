import { describePin, pinPosition } from '../circuit/resolve';
import type { Circuit, PlacedPart } from '../circuit/types';
import { WIRE_HEX } from '../circuit/types';
import { PX_PER_MM, type Point } from '../geometry/types';
import { getPart } from '../parts/registry';
import { PartView, type PartState } from './PartView';

export interface CircuitViewProps {
  circuit: Circuit;
  state?: Record<string, PartState>;
  label: string;
  className?: string;
}

/** Ruang tepi agar konektor/label yang keluar dari badan part tidak terpotong. */
const MARGIN_PX = 40;
const WIRE_WIDTH = 5;

function partCorners(p: PlacedPart): Point[] {
  const part = getPart(p.type);
  const s = p.scale ?? 1;
  const rad = ((p.rotation ?? 0) * Math.PI) / 180;
  const w = part.size.w * PX_PER_MM * s;
  const h = part.size.h * PX_PER_MM * s;
  return [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ].map(([lx, ly]) => ({ x: p.x + lx * Math.cos(rad) - ly * Math.sin(rad), y: p.y + lx * Math.sin(rad) + ly * Math.cos(rad) }));
}

export function circuitViewBox(c: Circuit): string {
  const points = [...c.parts.flatMap(partCorners), ...c.wires.flatMap((w) => w.via ?? [])];
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs) - MARGIN_PX;
  const minY = Math.min(...ys) - MARGIN_PX;
  const r = (v: number) => Math.round(v * 10) / 10;
  return [minX, minY, Math.max(...xs) + MARGIN_PX - minX, Math.max(...ys) + MARGIN_PX - minY].map(r).join(' ');
}

const fmt = (p: Point) => `${Math.round(p.x * 10) / 10} ${Math.round(p.y * 10) / 10}`;

export function CircuitView({ circuit, state = {}, label, className }: CircuitViewProps) {
  return (
    <svg role="img" aria-label={label} viewBox={circuitViewBox(circuit)} className={className} xmlns="http://www.w3.org/2000/svg">
      {circuit.parts.map((p) => (
        <PartView key={p.id} partId={p.type} x={p.x} y={p.y} rotation={p.rotation} scale={p.scale} state={{ ...(p.props?.value ? { value: p.props.value } : {}), ...state[p.id] }} />
      ))}
      {circuit.wires.map((w, i) => {
        const points = [pinPosition(circuit, w.from), ...(w.via ?? []), pinPosition(circuit, w.to)];
        const d = `M${points.map(fmt).join(' L')}`;
        const color = WIRE_HEX[w.color];
        const ends = [points[0], points[points.length - 1]];
        return (
          <g key={i} data-wire={i}>
            <title>{`${describePin(circuit, w.from)} → ${describePin(circuit, w.to)}`}</title>
            <path d={d} stroke="#00000033" strokeWidth={WIRE_WIDTH + 3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <path d={d} stroke={color} strokeWidth={WIRE_WIDTH} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {ends.map((p, j) => (
              <circle key={j} cx={p.x} cy={p.y} r={WIRE_WIDTH * 0.9} fill={color} stroke={w.color === 'white' ? '#8A8F95' : undefined} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
