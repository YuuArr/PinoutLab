import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { PartState } from '../art/types';
import { describePin, pinPosition } from '../circuit/resolve';
import type { Circuit, PinRef, WireColor } from '../circuit/types';
import { WIRE_HEX } from '../circuit/types';
import type { Point } from '../geometry/types';
import { getPart } from '../parts/registry';
import { circuitViewBox } from '../render/CircuitView';
import { PartView } from '../render/PartView';
import { movePart, removePart, removeWire } from './edit';
import { FIT, panBy, viewBoxOf, zoomAt, type BoardView } from './view';

export type Selection = { kind: 'part'; id: string } | { kind: 'wire'; index: number } | null;

interface WorkbenchProps {
  circuit: Circuit;
  states: Record<string, PartState>;
  running: boolean;
  selection: Selection;
  onSelect: (s: Selection) => void;
  onChange: (c: Circuit) => void;
  onPress: (partId: string, down: boolean) => void;
  /** Teks untuk wilayah aria-live: langkah pemasangan kabel, dsb. */
  onAnnounce: (text: string) => void;
}

const WIRE_WIDTH = 5;
const KEY_STEP = 10;
const PAD = 60;
const ZOOM_STEP = 1.25;
const fmt = (p: Point) => `${Math.round(p.x * 10) / 10} ${Math.round(p.y * 10) / 10}`;

export function defaultWireColor(c: Circuit, ref: PinRef): WireColor {
  const part = c.parts.find((p) => p.id === ref.part);
  const kind = part ? getPart(part.type).pins.find((p) => p.id === ref.pin)?.kind : undefined;
  return kind === 'power' ? 'red' : kind === 'ground' ? 'black' : 'yellow';
}

function grow(viewBox: string): string {
  const [x, y, w, h] = viewBox.split(' ').map(Number);
  return [x - PAD, y - PAD, w + 2 * PAD, h + 2 * PAD].join(' ');
}

export function Workbench({ circuit, states, running, selection, onSelect, onChange, onPress, onAnnounce }: WorkbenchProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [pending, setPending] = useState<PinRef | null>(null);
  const [layoutKey, setLayoutKey] = useState(0);
  const drag = useRef<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const pressed = useRef<string | null>(null);
  // viewBox dihitung ulang hanya setelah geser selesai atau jumlah part berubah, agar papan tidak "lari" saat digeser.
  const baseBox = useMemo(() => grow(circuitViewBox(circuit)), [layoutKey, circuit.parts.length]);
  const [view, setView] = useState<BoardView>(FIT);
  const viewBox = viewBoxOf(baseBox, view);
  const pan = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  // Roda mouse memperbesar/memperkecil di titik kursor. Listener asli karena React memasang wheel sebagai pasif.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const at = toSvg(e);
      setView((v) => zoomAt(v, baseBox, e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, at));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [baseBox]);

  const unitsPerPx = () => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    return m ? 1 / m.a : 1;
  };

  const panDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.target !== svg.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pan.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const panMove = (e: PointerEvent<SVGSVGElement>) => {
    const p = pan.current;
    if (!p) return;
    const k = unitsPerPx();
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) p.moved = true;
    p.x = e.clientX;
    p.y = e.clientY;
    setView((v) => panBy(v, -dx * k, -dy * k));
  };
  const panUp = () => {
    pan.current = null;
  };

  const toSvg = (e: { clientX: number; clientY: number }): Point => {
    const el = svg.current;
    const m = el?.getScreenCTM();
    if (!el || !m) return { x: e.clientX, y: e.clientY };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const pickPin = (target: EventTarget): PinRef | null => {
    const el = target as Element;
    const pin = el.closest?.('[data-pin]');
    const part = el.closest?.('[data-part-id]');
    return pin && part ? { part: part.getAttribute('data-part-id')!, pin: pin.getAttribute('data-pin')! } : null;
  };

  const clickPin = (ref: PinRef) => {
    if (running) return;
    if (!pending) {
      setPending(ref);
      onAnnounce(`Kabel dimulai dari ${describePin(circuit, ref)}. Klik pin tujuan, atau klik pin yang sama untuk batal.`);
      return;
    }
    setPending(null);
    if (pending.part === ref.part && pending.pin === ref.pin) {
      onAnnounce('Pemasangan kabel dibatalkan.');
      return;
    }
    onChange({ ...circuit, wires: [...circuit.wires, { from: pending, to: ref, color: defaultWireColor(circuit, pending) }] });
    onAnnounce(`Kabel terpasang: ${describePin(circuit, pending)} ke ${describePin(circuit, ref)}.`);
  };

  const partDown = (id: string, type: string) => (e: PointerEvent<SVGGElement>) => {
    if (pickPin(e.target)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (running) {
      if (type === 'button-6mm') {
        pressed.current = id;
        onPress(id, true);
      }
      return;
    }
    const part = circuit.parts.find((p) => p.id === id)!;
    const at = toSvg(e);
    drag.current = { id, dx: at.x - part.x, dy: at.y - part.y, moved: false };
    onSelect({ kind: 'part', id });
  };

  const partMove = (e: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d) return;
    const at = toSvg(e);
    d.moved = true;
    onChange(movePart(circuit, d.id, Math.round(at.x - d.dx), Math.round(at.y - d.dy)));
  };

  const partUp = () => {
    if (pressed.current) onPress(pressed.current, false);
    pressed.current = null;
    if (drag.current?.moved) setLayoutKey((k) => k + 1);
    drag.current = null;
  };

  const partKey = (id: string, type: string) => (e: KeyboardEvent<SVGGElement>) => {
    if (running) {
      if (type === 'button-6mm' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        if (!e.repeat) onPress(id, true);
      }
      return;
    }
    const part = circuit.parts.find((p) => p.id === id)!;
    const step = e.shiftKey ? 1 : KEY_STEP;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      onChange(movePart(circuit, id, part.x + moves[e.key][0], part.y + moves[e.key][1]));
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onChange(removePart(circuit, id));
      onSelect(null);
      onAnnounce(`${getPart(part.type).name} dihapus beserta kabelnya.`);
    }
  };

  const partKeyUp = (id: string, type: string) => (e: KeyboardEvent<SVGGElement>) => {
    if (running && type === 'button-6mm' && (e.key === ' ' || e.key === 'Enter')) onPress(id, false);
  };

  const wireKey = (index: number) => (e: KeyboardEvent<SVGGElement>) => {
    if (e.key !== 'Delete' && e.key !== 'Backspace') return;
    e.preventDefault();
    onChange(removeWire(circuit, index));
    onSelect(null);
    onAnnounce('Kabel dilepas.');
  };

  const pendingAt = pending ? pinPosition(circuit, pending) : null;

  return (
    <>
    <div className="sim-zoom" role="group" aria-label="Tampilan papan">
      <button type="button" className="sim-zoom-btn" aria-label="Perbesar papan" title="Perbesar" onClick={() => setView((v) => zoomAt(v, baseBox, ZOOM_STEP))}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg>
      </button>
      <button type="button" className="sim-zoom-btn" aria-label="Perkecil papan" title="Perkecil" onClick={() => setView((v) => zoomAt(v, baseBox, 1 / ZOOM_STEP))}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" /></svg>
      </button>
      <button type="button" className="sim-zoom-btn sim-zoom-fit" aria-label="Pas di layar" title="Pas di layar" onClick={() => setView(FIT)}>
        Pas
      </button>
      <span className="sim-zoom-level" aria-live="polite">{Math.round(view.zoom * 100)}%</span>
    </div>
    <svg
      ref={svg}
      viewBox={viewBox}
      className={`sim-board${running ? ' is-running' : ''}${pending ? ' is-wiring' : ''}`}
      aria-label="Papan kerja rangkaian"
      data-workbench
      onPointerDown={panDown}
      onPointerMove={panMove}
      onPointerUp={panUp}
      onPointerCancel={panUp}
      onClick={(e) => {
        const ref = pickPin(e.target);
        if (ref) clickPin(ref);
        else if (e.target === svg.current && !pan.current?.moved) onSelect(null);
      }}
    >
      {circuit.parts.map((p) => {
        const part = getPart(p.type);
        const selected = selection?.kind === 'part' && selection.id === p.id;
        const press = running && p.type === 'button-6mm';
        return (
          <g
            key={p.id}
            data-part-id={p.id}
            role="group"
            aria-roledescription="komponen"
            tabIndex={0}
            aria-label={press ? `${part.name} ${p.id}: tahan untuk menekan (Spasi)` : `${part.name} ${p.id}: geser dengan tombol panah, Delete untuk menghapus`}
            data-pressable={press || undefined}
            className={`sim-part${selected ? ' is-selected' : ''}`}
            onPointerDown={partDown(p.id, p.type)}
            onPointerMove={partMove}
            onPointerUp={partUp}
            onPointerCancel={partUp}
            onKeyDown={partKey(p.id, p.type)}
            onKeyUp={partKeyUp(p.id, p.type)}
            onFocus={() => !running && onSelect({ kind: 'part', id: p.id })}
          >
            <g>
              <PartView partId={p.type} x={p.x} y={p.y} rotation={p.rotation} scale={p.scale} state={{ ...(p.props?.value ? { value: p.props.value } : {}), ...states[p.id] }} />
            </g>
          </g>
        );
      })}
      {circuit.wires.map((w, i) => {
        const points = [pinPosition(circuit, w.from), ...(w.via ?? []), pinPosition(circuit, w.to)];
        const d = `M${points.map(fmt).join(' L')}`;
        const color = WIRE_HEX[w.color];
        const selected = selection?.kind === 'wire' && selection.index === i;
        const label = `Kabel ${describePin(circuit, w.from)} ke ${describePin(circuit, w.to)}`;
        return (
          <g
            key={i}
            data-wire={i}
            role="button"
            tabIndex={0}
            aria-label={`${label}. Delete untuk melepas.`}
            className={`sim-wire${selected ? ' is-selected' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect({ kind: 'wire', index: i });
            }}
            onFocus={() => onSelect({ kind: 'wire', index: i })}
            onKeyDown={wireKey(i)}
          >
            <title>{label}</title>
            <path d={d} stroke="transparent" strokeWidth={WIRE_WIDTH + 12} fill="none" />
            {selected && <path d={d} stroke="var(--c-accent)" strokeWidth={WIRE_WIDTH + 6} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={0.5} />}
            <path d={d} stroke="#00000033" strokeWidth={WIRE_WIDTH + 3} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            <path d={d} stroke={color} strokeWidth={WIRE_WIDTH} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {[points[0], points[points.length - 1]].map((p, j) => (
              <circle key={j} cx={p.x} cy={p.y} r={WIRE_WIDTH * 0.9} fill={color} />
            ))}
          </g>
        );
      })}
      {pendingAt && <circle cx={pendingAt.x} cy={pendingAt.y} r={9} fill="none" stroke="var(--c-accent)" strokeWidth={3} pointerEvents="none" />}
    </svg>
    </>
  );
}
