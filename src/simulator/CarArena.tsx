import { useEffect, useRef, useState } from 'react';
import type { PartState } from '../art/types';
import type { CarConfig, Pose, TrackId } from '../sim/car';
import { BODY_RADIUS_CM, GRIP_AHEAD_CM, GRIP_CLOSED_DEG, ITEM_RADIUS_CM, LINE_AHEAD_CM, LINE_PITCH_CM, LINE_WIDTH_CM, RING_EDGE_CM, TRACK_IDS, TRACKS, WHEEL_TRACK_CM } from '../sim/car';
import { CAR_STATE_ID } from '../sim/models';

/** Jejak roda: jumlah titik maksimum dan jarak minimum antar titik (cm). */
const TRAIL_MAX = 400;
const TRAIL_STEP_CM = 1.5;

interface CarArenaProps {
  car: CarConfig;
  parts: Record<string, PartState>;
  running: boolean;
  onTrack: (track: TrackId) => void;
}

function poseOf(state: PartState | undefined, fallback: Pose): Pose {
  if (!state || typeof state.x !== 'number' || typeof state.y !== 'number' || typeof state.h !== 'number') return fallback;
  return { x: state.x, y: state.y, h: state.h };
}

/** Jejak posisi mobil selama simulasi berjalan; dikosongkan saat mulai lagi atau ganti lintasan. */
function useTrail(pose: Pose, running: boolean, track: TrackId): Pose[] {
  const [trail, setTrail] = useState<Pose[]>([]);
  const wasRunning = useRef(running);
  useEffect(() => {
    if (running && !wasRunning.current) setTrail([]);
    wasRunning.current = running;
  }, [running]);
  useEffect(() => setTrail([]), [track]);
  useEffect(() => {
    if (!running) return;
    setTrail((t) => {
      const last = t[t.length - 1];
      if (last && Math.hypot(last.x - pose.x, last.y - pose.y) < TRAIL_STEP_CM) return t;
      return [...t, pose].slice(-TRAIL_MAX);
    });
  }, [pose.x, pose.y, running]);
  return trail;
}

const points = (pts: { x: number; y: number }[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

/** Badan mobil digambar menghadap +x di titik (0, 0), lalu diputar sesuai pose. */
const RESULT_TEXT: Record<string, string> = {
  sampai: 'Sampai di kotak finis',
  menang: 'Menang: lawan terdorong keluar ring',
  kalah: 'Kalah: mobil keluar ring',
  selesai: 'Selesai: kaleng sampai di zona tujuan',
};

/** Robot lawan sumo. */
function Opponent({ pose }: { pose: Pose }) {
  const half = WHEEL_TRACK_CM / 2;
  return (
    <g transform={`translate(${pose.x} ${pose.y}) rotate(${(pose.h * 180) / Math.PI})`} data-opponent>
      <rect x={-7} y={-half + 1.5} width={16} height={WHEEL_TRACK_CM - 3} rx={2.5} fill="#C0392B" stroke="#5E1A12" strokeWidth={0.5} />
      <rect x={-3.25} y={-half - 1.3} width={6.5} height={2.6} rx={0.8} fill="#222" />
      <rect x={-3.25} y={half - 1.3} width={6.5} height={2.6} rx={0.8} fill="#222" />
      <polygon points="9,0 6,-2 6,2" fill="#FFFFFF" opacity={0.85} />
    </g>
  );
}

function CarBody({ pose, line, hit, sonarDeg, grip }: { pose: Pose; line: string; hit: boolean; sonarDeg?: number; grip?: boolean }) {
  const half = WHEEL_TRACK_CM / 2;
  return (
    <g transform={`translate(${pose.x} ${pose.y}) rotate(${(pose.h * 180) / Math.PI})`} data-car-body>
      <rect x={-7} y={-half + 1.5} width={16} height={WHEEL_TRACK_CM - 3} rx={2.5} fill={hit ? '#C0392B' : '#1F6FEB'} stroke="#0B2E5C" strokeWidth={0.5} />
      <rect x={-3.25} y={-half - 1.3} width={6.5} height={2.6} rx={0.8} fill="#222" />
      <rect x={-3.25} y={half - 1.3} width={6.5} height={2.6} rx={0.8} fill="#222" />
      {line &&
        line.split('').map((bit, i) => (
          // S1 (i = 0) di sisi kiri mobil = y negatif dalam bingkai mobil.
          <circle key={i} cx={LINE_AHEAD_CM} cy={(i - 2) * LINE_PITCH_CM} r={0.7} fill={bit === '1' ? '#FF3B30' : '#FFFFFF'} stroke="#333" strokeWidth={0.2} />
        ))}
      {sonarDeg !== undefined && (
        <g transform={`translate(9 0) rotate(${-(sonarDeg - 90)})`}>
          <rect x={-1} y={-2.5} width={2} height={5} fill="#2E86C1" />
        </g>
      )}
      {grip !== undefined && (
        <g data-gripper={grip ? 'tutup' : 'buka'}>
          <line x1={9} y1={-2.5} x2={GRIP_AHEAD_CM + 2} y2={grip ? -1.6 : -5} stroke="#6B7280" strokeWidth={1.2} strokeLinecap="round" />
          <line x1={9} y1={2.5} x2={GRIP_AHEAD_CM + 2} y2={grip ? 1.6 : 5} stroke="#6B7280" strokeWidth={1.2} strokeLinecap="round" />
        </g>
      )}
      <polygon points="9,0 6,-2 6,2" fill="#FFFFFF" opacity={0.85} />
    </g>
  );
}

const itemsOf = (s: PartState | undefined, fallback: { x: number; y: number }[]) =>
  typeof s?.items === 'string' && s.items ? s.items.split(';').map((p) => ({ x: Number(p.split(',')[0]), y: Number(p.split(',')[1]) })) : fallback;

export function CarArena({ car, parts, running, onTrack }: CarArenaProps) {
  const track = TRACKS[car.track];
  const state = parts[CAR_STATE_ID];
  const pose = poseOf(state, track.start);
  const line = car.line && typeof state?.line === 'string' ? state.line : '';
  const hit = state?.hit === true;
  const servoDeg = car.servo && typeof parts[car.servo]?.servoAngle === 'number' ? (parts[car.servo].servoAngle as number) : 90;
  const distance = car.sonar && typeof parts[car.sonar]?.distanceCm === 'number' ? (parts[car.sonar].distanceCm as number) : undefined;
  const trail = useTrail(pose, running, car.track);
  const result = typeof state?.result === 'string' ? state.result : '';
  const items = itemsOf(state, track.items ?? []);
  const opp = track.opponent && typeof state?.ox === 'number' ? { x: state.ox as number, y: state.oy as number, h: state.oh as number } : track.opponent;
  const gripDeg = car.gripper && typeof parts[car.gripper]?.servoAngle === 'number' ? (parts[car.gripper].servoAngle as number) : 90;
  const beamAngle = pose.h - ((servoDeg - 90) * Math.PI) / 180;
  const beamFrom = { x: pose.x + Math.cos(pose.h) * BODY_RADIUS_CM, y: pose.y + Math.sin(pose.h) * BODY_RADIUS_CM };
  const beamTo = distance ? { x: beamFrom.x + Math.cos(beamAngle) * distance, y: beamFrom.y + Math.sin(beamAngle) * distance } : undefined;

  return (
    <section className="sim-panel sim-arena" aria-labelledby="sp-arena">
      <header className="sim-panel-head">
        <h2 id="sp-arena">Arena mobil</h2>
        <label className="sim-arena-pick">
          <span>Lintasan</span>
          <select value={car.track} disabled={running} onChange={(e) => onTrack(e.target.value as TrackId)} data-track-pick>
            {TRACK_IDS.map((id) => (
              <option key={id} value={id}>
                {TRACKS[id].name}
              </option>
            ))}
          </select>
        </label>
      </header>
      <svg viewBox={`-2 -2 ${track.w + 4} ${track.h + 4}`} className="sim-arena-svg" role="img" aria-label={`Arena ${track.name}, mobil di x ${Math.round(pose.x)} cm, y ${Math.round(pose.y)} cm${hit ? ', menabrak' : ''}`} data-car-x={pose.x} data-car-y={pose.y} data-car-hit={hit} data-result={result}>
        <rect x={0} y={0} width={track.w} height={track.h} fill="#F4F1EA" />
        {track.ring && (
          <g>
            <circle cx={track.ring.x} cy={track.ring.y} r={track.ring.r} fill="#FFFFFF" />
            <circle cx={track.ring.x} cy={track.ring.y} r={track.ring.r - RING_EDGE_CM} fill="#1B1B1B" />
          </g>
        )}
        {track.zones?.map((z, i) => <rect key={i} x={z.x} y={z.y} width={z.w} height={z.h} fill="#1B1B1B" />)}
        {track.goal && <rect x={track.goal.x} y={track.goal.y} width={track.goal.w} height={track.goal.h} fill="#2FA552" opacity={0.35} stroke="#2FA552" strokeWidth={1} strokeDasharray="3 2" />}
        {track.lines.map((l, i) => (
          <polyline key={i} points={points(l)} fill="none" stroke="#1B1B1B" strokeWidth={LINE_WIDTH_CM} strokeLinejoin="round" />
        ))}
        {track.blocks.map((b, i) => (
          <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill="#C8A27A" stroke="#7A5230" strokeWidth={1.2} rx={0.8} />
        ))}
        {track.walls.map(([a, b], i) => (
          <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#7A5230" strokeWidth={1.6} strokeLinecap="round" />
        ))}
        {trail.length > 1 && <polyline points={points(trail)} fill="none" stroke="#1F6FEB" strokeOpacity={0.35} strokeWidth={0.8} />}
        {beamTo && <line x1={beamFrom.x} y1={beamFrom.y} x2={beamTo.x} y2={beamTo.y} stroke="#2E86C1" strokeWidth={0.6} strokeDasharray="2 1.5" data-sonar-beam />}
        {items.map((it, i) => (
          <circle key={i} cx={it.x} cy={it.y} r={ITEM_RADIUS_CM} fill="#E0A100" stroke="#7A5800" strokeWidth={0.6} data-item />
        ))}
        {opp && <Opponent pose={opp} />}
        <CarBody pose={pose} line={line} hit={hit} sonarDeg={car.sonar ? servoDeg : undefined} grip={car.gripper ? gripDeg < GRIP_CLOSED_DEG : undefined} />
      </svg>
      <p className="sim-arena-info muted">
        {line && (
          <>
            Sensor garis <span className="mono" data-line-bits>{line}</span> ·{' '}
          </>
        )}
        {distance !== undefined && <>Jarak depan {Math.round(distance)} cm · </>}
        {result ? <strong className="sim-arena-result" data-arena-result>{RESULT_TEXT[result]}</strong> : hit ? <strong className="sim-arena-hit">Menabrak dinding</strong> : 'Arena 240 × 160 cm'}
      </p>
    </section>
  );
}
