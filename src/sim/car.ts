/**
 * Mobil robot dua roda (penggerak diferensial) di arena 2D.
 * Satuan cm, koordinat layar (x ke kanan, y ke bawah), sudut hadap dalam radian searah jarum jam dari +x.
 */
import type { PartState } from '../art/types';

export type TrackId = 'oval' | 'angka-8' | 'siku' | 'rintangan';

export interface CarConfig {
  track: TrackId;
  /** Id part motor TT roda kiri dan kanan. */
  left: string;
  right: string;
  /** Id part sensor garis 5 titik (opsional). */
  line?: string;
  /** Id part HC-SR04 di depan mobil (opsional). */
  sonar?: string;
  /** Id servo SG90 yang memutar HC-SR04 (opsional; 90° = lurus ke depan). */
  servo?: string;
}

export interface Pt {
  x: number;
  y: number;
}

export interface Pose extends Pt {
  h: number;
}

export interface Track {
  id: TrackId;
  name: string;
  w: number;
  h: number;
  /** Garis hitam (lakban) sebagai polyline titik tengah. */
  lines: Pt[][];
  /** Dinding dan kotak rintangan sebagai ruas garis. */
  walls: [Pt, Pt][];
  /** Kotak rintangan (untuk digambar terisi; sisinya sudah ada di walls). */
  blocks: Block[];
  start: Pose;
}

export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Kecepatan roda maksimum: motor TT 1:48 ± 200 rpm pada ± 5.5V, roda 65 mm → ± 60 cm/s. */
export const MAX_WHEEL_CM_S = 60;
/** Di bawah duty ini motor TT tidak kuat berputar (gesekan gearbox). */
export const STALL_DUTY = 0.25;
/** Konstanta waktu percepatan roda. */
const MOTOR_TAU_S = 0.08;
/** Jarak antar roda. */
export const WHEEL_TRACK_CM = 13.5;
/** Sensor garis: jarak dari poros roda ke depan dan jarak antar sensor (modul TCRT5000 5 titik). */
export const LINE_AHEAD_CM = 8;
export const LINE_PITCH_CM = 1.8;
/** Lebar lakban hitam. */
export const LINE_WIDTH_CM = 1.9;
/** HC-SR04 dipasang di ujung depan; sudut pancaran ± 15°. */
const SONAR_AHEAD_CM = 9;
const SONAR_RAYS_DEG = [-15, -10, -5, 0, 5, 10, 15];
export const SONAR_MAX_CM = 400;
/** Badan mobil dianggap lingkaran untuk tumbukan. */
export const BODY_RADIUS_CM = 9;
/** Toleransi geseran sepanjang dinding (pembulatan saat mengitari sudut). */
const SLIDE_TOLERANCE_CM = 0.01;
/** Di bawah kecepatan roda ini mobil dianggap diam. */
const MOVING_EPS_CM_S = 0.05;
/** Langkah integrasi maksimum. */
const STEP_S = 0.002;

const ARENA_W = 240;
const ARENA_H = 160;

function stadium(cx: number, cy: number, half: number, r: number): Pt[] {
  const pts: Pt[] = [];
  const n = 24;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / n;
    pts.push({ x: cx + half + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / n;
    pts.push({ x: cx - half + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  pts.push(pts[0]);
  return pts;
}

function figureEight(cx: number, cy: number, ax: number, ay: number): Pt[] {
  const n = 120;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / n;
    return { x: cx + ax * Math.sin(t), y: cy + ay * Math.sin(2 * t) };
  });
}

const OBSTACLES: Block[] = [
  { x: 85, y: 15, w: 25, h: 30 },
  { x: 150, y: 95, w: 30, h: 30 },
  { x: 175, y: 20, w: 25, h: 25 },
  { x: 60, y: 110, w: 20, h: 20 },
];

function box(x: number, y: number, w: number, h: number): [Pt, Pt][] {
  const a = { x, y };
  const b = { x: x + w, y };
  const c = { x: x + w, y: y + h };
  const d = { x, y: y + h };
  return [
    [a, b],
    [b, c],
    [c, d],
    [d, a],
  ];
}

const BORDER = box(0, 0, ARENA_W, ARENA_H);

export const TRACKS: Record<TrackId, Track> = {
  oval: { id: 'oval', name: 'Oval', w: ARENA_W, h: ARENA_H, lines: [stadium(120, 80, 55, 50)], walls: BORDER, blocks: [], start: { x: 120, y: 30, h: 0 } },
  'angka-8': {
    id: 'angka-8',
    name: 'Angka 8',
    w: ARENA_W,
    h: ARENA_H,
    lines: [figureEight(120, 80, 95, 55)],
    walls: BORDER,
    blocks: [],
    // Titik awal di persilangan, menghadap kanan bawah mengikuti arah lintasan (dx = 95, dy = 110).
    start: { x: 120, y: 80, h: Math.atan2(110, 95) },
  },
  siku: {
    id: 'siku',
    name: 'Kotak bersiku 90°',
    w: ARENA_W,
    h: ARENA_H,
    lines: [[{ x: 40, y: 30 }, { x: 200, y: 30 }, { x: 200, y: 130 }, { x: 40, y: 130 }, { x: 40, y: 30 }]],
    walls: BORDER,
    blocks: [],
    start: { x: 100, y: 30, h: 0 },
  },
  rintangan: {
    id: 'rintangan',
    name: 'Arena rintangan',
    w: ARENA_W,
    h: ARENA_H,
    lines: [],
    walls: [...BORDER, ...OBSTACLES.flatMap((b) => box(b.x, b.y, b.w, b.h))],
    blocks: OBSTACLES,
    start: { x: 25, y: 80, h: 0 },
  },
};

export const TRACK_IDS = Object.keys(TRACKS) as TrackId[];

/** Jarak titik ke ruas garis. */
export function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Jarak sinar dari o ke arah d (vektor satuan) sampai ruas a–b; Infinity bila tidak kena. */
function rayHit(o: Pt, d: Pt, a: Pt, b: Pt): number {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const den = d.x * ey - d.y * ex;
  if (Math.abs(den) < 1e-9) return Infinity;
  const ax = a.x - o.x;
  const ay = a.y - o.y;
  const t = (ax * ey - ay * ex) / den;
  const u = (ax * d.y - ay * d.x) / den;
  return t >= 0 && u >= 0 && u <= 1 ? t : Infinity;
}

/** Lantai di titik p hitam (di atas lakban)? */
export function onLine(track: Track, p: Pt): boolean {
  for (const line of track.lines) {
    for (let i = 0; i + 1 < line.length; i++) if (segDist(p, line[i], line[i + 1]) <= LINE_WIDTH_CM / 2) return true;
  }
  return false;
}

/** Kecepatan roda (cm/s) dari duty bertanda −1..1 keluaran L298N. */
export function wheelTarget(drive: number): number {
  const d = Math.max(-1, Math.min(1, drive));
  return Math.abs(d) < STALL_DUTY ? 0 : d * MAX_WHEEL_CM_S;
}

export class CarSim {
  readonly track: Track;
  pose: Pose;
  /** Kecepatan roda saat ini (cm/s). */
  vl = 0;
  vr = 0;
  /** Menabrak dinding pada langkah terakhir. */
  hit = false;
  private drive: [number, number] = [0, 0];
  private tUs?: number;

  constructor(readonly config: CarConfig) {
    this.track = TRACKS[config.track] ?? TRACKS.oval;
    this.pose = { ...this.track.start };
  }

  /** Duty bertanda (−1..1) motor kiri dan kanan; positif = maju. */
  setDrive(left: number, right: number): void {
    this.drive = [left, right];
  }

  /** Majukan simulasi sampai waktu tUs (µs). Waktu mundur diabaikan. */
  advance(tUs: number): void {
    if (this.tUs === undefined) {
      this.tUs = tUs;
      return;
    }
    let dt = (tUs - this.tUs) / 1e6;
    if (dt <= 0) return;
    this.tUs = tUs;
    while (dt > 0) {
      const s = Math.min(STEP_S, dt);
      this.step(s);
      dt -= s;
    }
  }

  private step(s: number): void {
    const k = 1 - Math.exp(-s / MOTOR_TAU_S);
    this.vl += (wheelTarget(this.drive[0]) - this.vl) * k;
    this.vr += (wheelTarget(this.drive[1]) - this.vr) * k;
    const v = (this.vl + this.vr) / 2;
    const h = this.pose.h + ((this.vl - this.vr) / WHEEL_TRACK_CM) * s;
    const next = { x: this.pose.x + v * Math.cos(h) * s, y: this.pose.y + v * Math.sin(h) * s, h };
    this.hit = this.blocked(next) && this.wallDistance(next) < this.wallDistance(this.pose);
    if (!this.hit) {
      this.pose = next;
      return;
    }
    // Menabrak: badan mobil menggeser sepanjang dinding (komponen gerak ke arah dinding hilang).
    const q = this.nearestWallPoint(this.pose);
    const nx = this.pose.x - q.x;
    const ny = this.pose.y - q.y;
    const len = Math.hypot(nx, ny) || 1;
    const dx = next.x - this.pose.x;
    const dy = next.y - this.pose.y;
    const into = Math.min(0, (dx * nx + dy * ny) / len);
    const slide = { x: this.pose.x + dx - (into * nx) / len, y: this.pose.y + dy - (into * ny) / len, h };
    // Geseran ditolak bila justru makin masuk ke dinding lain (terjepit di sudut).
    this.pose = this.blocked(slide) && this.wallDistance(slide) < this.wallDistance(this.pose) - SLIDE_TOLERANCE_CM ? { ...this.pose, h } : slide;
  }

  private blocked(p: Pt): boolean {
    return this.track.walls.some(([a, b]) => segDist(p, a, b) < BODY_RADIUS_CM);
  }

  private nearestWallPoint(p: Pt): Pt {
    let best = { d: Infinity, q: p };
    for (const [a, b] of this.track.walls) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) : 0;
      const q = { x: a.x + t * dx, y: a.y + t * dy };
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < best.d) best = { d, q };
    }
    return best.q;
  }

  private wallDistance(p: Pt): number {
    return Math.min(...this.track.walls.map(([a, b]) => segDist(p, a, b)));
  }

  /** Posisi sensor garis ke-i (0 = S1, paling kiri dilihat dari atas menghadap depan). */
  sensorPoint(i: number): Pt {
    const { x, y, h } = this.pose;
    const fx = Math.cos(h);
    const fy = Math.sin(h);
    // Kiri mobil dalam koordinat layar = (sin h, −cos h).
    const side = (2 - i) * LINE_PITCH_CM;
    return { x: x + fx * LINE_AHEAD_CM + Math.sin(h) * side, y: y + fy * LINE_AHEAD_CM - Math.cos(h) * side };
  }

  /** true = sensor di atas garis hitam (keluaran modul HIGH). */
  lineBits(): boolean[] {
    return [0, 1, 2, 3, 4].map((i) => onLine(this.track, this.sensorPoint(i)));
  }

  /** Jarak terdekat (cm) yang dilihat HC-SR04; servoAngle 90 = lurus ke depan, 0 = kanan, 180 = kiri. */
  sonarCm(servoAngle = 90): number {
    const { x, y, h } = this.pose;
    const o = { x: x + Math.cos(h) * SONAR_AHEAD_CM, y: y + Math.sin(h) * SONAR_AHEAD_CM };
    // Servo menoleh ke kiri (sudut > 90) = berlawanan jarum jam di layar = sudut hadap berkurang.
    const base = h - ((servoAngle - 90) * Math.PI) / 180;
    let best = Infinity;
    for (const deg of SONAR_RAYS_DEG) {
      const a = base + (deg * Math.PI) / 180;
      const d = { x: Math.cos(a), y: Math.sin(a) };
      for (const [p, q] of this.track.walls) best = Math.min(best, rayHit(o, d, p, q));
    }
    return best > SONAR_MAX_CM ? 0 : Math.round(best * 10) / 10;
  }

  /** Mobil sedang bergerak atau diperintah bergerak (UI perlu digambar ulang setiap frame). */
  moving(): boolean {
    return Math.abs(this.vl) + Math.abs(this.vr) > MOVING_EPS_CM_S || this.drive.some((d) => Math.abs(d) >= STALL_DUTY);
  }

  state(): PartState {
    const bits = this.lineBits();
    return {
      track: this.track.id,
      x: Math.round(this.pose.x * 10) / 10,
      y: Math.round(this.pose.y * 10) / 10,
      h: Math.round(this.pose.h * 1000) / 1000,
      hit: this.hit,
      line: bits.map((b) => (b ? '1' : '0')).join(''),
    };
  }
}
