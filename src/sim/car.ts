/**
 * Mobil robot dua roda (penggerak diferensial) di arena 2D.
 * Satuan cm, koordinat layar (x ke kanan, y ke bawah), sudut hadap dalam radian searah jarum jam dari +x.
 */
import type { PartState } from '../art/types';

export type TrackId = 'oval' | 'angka-8' | 'siku' | 'rintangan' | 'labirin' | 'sumo' | 'ambil';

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
  /** HC-SR04 tambahan yang dipasang tetap; deg = arah pasang (0 depan, 90 kiri, −90 kanan). */
  sonars?: { id: string; deg: number }[];
  /** Id servo SG90 penggerak capit (opsional; sudut di bawah GRIP_CLOSED_DEG = tertutup). */
  gripper?: string;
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
  /** Kotak finis labirin. */
  goal?: Block;
  /** Ring sumo: lantai hitam berbatas garis putih, di luarnya lantai terang. */
  ring?: { x: number; y: number; r: number };
  /** Posisi awal robot lawan (sumo). */
  opponent?: Pose;
  /** Kaleng yang bisa dicapit. */
  items?: Pt[];
  /** Area hitam terisi (zona tujuan pencapit); terbaca hitam oleh sensor garis. */
  zones?: Block[];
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

/** Capit: titik pegang di depan pusat mobil, jangkauan, dan sudut servo batas tertutup. */
export const GRIP_AHEAD_CM = 13;
const GRIP_REACH_CM = 6;
export const GRIP_CLOSED_DEG = 60;
export const ITEM_RADIUS_CM = 3.5;
/** Ring sumo: lebar garis tepi putih. */
export const RING_EDGE_CM = 5;
/** Robot lawan sumo: jeda mulai, kecepatan maju, dan kecepatan belok. */
const OPP_DELAY_S = 1;
const OPP_SPEED_CM_S = 24;
const OPP_TURN_RAD_S = 2;
const OPP_FACING_RAD = 0.5;
const OPP_EDGE_MARGIN_CM = 12;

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

const seg = (x1: number, y1: number, x2: number, y2: number): [Pt, Pt] => [{ x: x1, y: y1 }, { x: x2, y: y2 }];
const MAZE_WALLS: [Pt, Pt][] = [seg(0, 120, 200, 120), seg(40, 80, 240, 80), seg(0, 40, 200, 40)];
const ZONE: Block = { x: 200, y: 62, w: 34, h: 36 };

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
  labirin: {
    id: 'labirin',
    name: 'Labirin berliku',
    w: ARENA_W,
    h: ARENA_H,
    lines: [],
    walls: [...BORDER, ...MAZE_WALLS],
    blocks: [],
    start: { x: 20, y: 140, h: 0 },
    goal: { x: 4, y: 4, w: 32, h: 32 },
  },
  sumo: {
    id: 'sumo',
    name: 'Ring sumo',
    w: ARENA_W,
    h: ARENA_H,
    lines: [],
    walls: BORDER,
    blocks: [],
    ring: { x: 120, y: 80, r: 70 },
    start: { x: 85, y: 80, h: 0 },
    opponent: { x: 155, y: 80, h: Math.PI },
  },
  ambil: {
    id: 'ambil',
    name: 'Ambil dan antar kaleng',
    w: ARENA_W,
    h: ARENA_H,
    lines: [[{ x: 15, y: 80 }, { x: 205, y: 80 }]],
    walls: BORDER,
    blocks: [],
    items: [{ x: 130, y: 80 }],
    zones: [ZONE],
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

/** Jarak sinar dari o ke arah d sampai lingkaran pusat c jari-jari r; Infinity bila tidak kena. */
function rayCircle(o: Pt, d: Pt, c: Pt, r: number): number {
  const fx = o.x - c.x;
  const fy = o.y - c.y;
  const b = fx * d.x + fy * d.y;
  const disc = b * b - (fx * fx + fy * fy - r * r);
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : Infinity;
}

const inBlock = (b: Block, p: Pt) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

/** Lantai di titik p hitam (di atas lakban, zona hitam, atau lantai ring sumo)? */
export function onLine(track: Track, p: Pt): boolean {
  if (track.ring) return Math.hypot(p.x - track.ring.x, p.y - track.ring.y) < track.ring.r - RING_EDGE_CM;
  if (track.zones?.some((z) => inBlock(z, p))) return true;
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
  /** Robot lawan sumo (bila lintasan punya lawan). */
  opp?: Pose;
  /** Posisi kaleng saat ini. */
  items: Pt[];
  /** Indeks kaleng yang sedang dicapit. */
  held: number | null = null;
  /** Hasil akhir: sampai (labirin), menang/kalah (sumo), selesai (pencapit). */
  result: '' | 'sampai' | 'menang' | 'kalah' | 'selesai' = '';
  private gripClosed = false;
  private elapsedS = 0;
  private drive: [number, number] = [0, 0];
  private tUs?: number;

  constructor(readonly config: CarConfig) {
    this.track = TRACKS[config.track] ?? TRACKS.oval;
    this.pose = { ...this.track.start };
    this.opp = this.track.opponent ? { ...this.track.opponent } : undefined;
    this.items = (this.track.items ?? []).map((p) => ({ ...p }));
  }

  /** Titik pegang capit di depan mobil. */
  gripPoint(): Pt {
    return { x: this.pose.x + Math.cos(this.pose.h) * GRIP_AHEAD_CM, y: this.pose.y + Math.sin(this.pose.h) * GRIP_AHEAD_CM };
  }

  /** Capit menutup (mengambil kaleng terdekat dalam jangkauan) atau membuka (melepas). */
  setGrip(closed: boolean): void {
    if (closed && !this.gripClosed && this.held === null) {
      const g = this.gripPoint();
      const i = this.items.findIndex((it) => Math.hypot(it.x - g.x, it.y - g.y) < GRIP_REACH_CM);
      if (i >= 0) this.held = i;
    }
    if (!closed && this.held !== null) {
      this.items[this.held] = this.gripPoint();
      this.held = null;
      this.checkDelivered();
    }
    this.gripClosed = closed;
  }

  private checkDelivered(): void {
    const zones = this.track.zones ?? [];
    if (this.items.length && zones.length && this.items.every((it, i) => i !== this.held && zones.some((z) => inBlock(z, it)))) this.result = 'selesai';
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
    this.elapsedS += s;
    if (this.result === 'kalah' || this.result === 'menang') {
      this.vl = 0;
      this.vr = 0;
      return;
    }
    this.moveCar(s);
    if (this.opp) this.stepOpponent(s);
    this.pushItems();
    if (this.held !== null) this.items[this.held] = this.gripPoint();
    this.judge();
  }

  private judge(): void {
    const ring = this.track.ring;
    if (ring) {
      const out = (p: Pt) => Math.hypot(p.x - ring.x, p.y - ring.y) > ring.r;
      if (out(this.pose)) this.result = 'kalah';
      else if (this.opp && out(this.opp)) this.result = 'menang';
    }
    if (this.track.goal && inBlock(this.track.goal, this.pose)) this.result = 'sampai';
  }

  /** Lawan sumo: setelah jeda, berbelok menghadap mobil lalu maju; menjauhi tepi ring. */
  private stepOpponent(s: number): void {
    const o = this.opp!;
    const ring = this.track.ring;
    if (this.elapsedS >= OPP_DELAY_S) {
      const nearEdge = ring && Math.hypot(o.x - ring.x, o.y - ring.y) > ring.r - OPP_EDGE_MARGIN_CM;
      const target = nearEdge && ring ? ring : this.pose;
      const want = Math.atan2(target.y - o.y, target.x - o.x);
      const err = Math.atan2(Math.sin(want - o.h), Math.cos(want - o.h));
      o.h += Math.max(-OPP_TURN_RAD_S * s, Math.min(OPP_TURN_RAD_S * s, err));
      if (Math.abs(err) < OPP_FACING_RAD) {
        o.x += Math.cos(o.h) * OPP_SPEED_CM_S * s;
        o.y += Math.sin(o.h) * OPP_SPEED_CM_S * s;
      }
    }
    // Saling dorong: tumpang tindih dibagi menurut seberapa kuat masing-masing mendorong ke arah lawannya.
    const dx = o.x - this.pose.x;
    const dy = o.y - this.pose.y;
    const dist = Math.hypot(dx, dy) || 1;
    const overlap = 2 * BODY_RADIUS_CM - dist;
    if (overlap <= 0) return;
    const nx = dx / dist;
    const ny = dy / dist;
    const v = (this.vl + this.vr) / 2;
    const mine = Math.max(0, v * (Math.cos(this.pose.h) * nx + Math.sin(this.pose.h) * ny));
    const theirs = this.elapsedS >= OPP_DELAY_S ? Math.max(0, OPP_SPEED_CM_S * -(Math.cos(o.h) * nx + Math.sin(o.h) * ny)) : 0;
    const share = mine + theirs > 0 ? mine / (mine + theirs) : 0.5;
    // Bagian yang didorong mobil bergerak searah hadap mobil (bilah depan sumo), bukan tergelincir ke samping.
    const hx = Math.cos(this.pose.h);
    const hy = Math.sin(this.pose.h);
    const along = Math.max(0.3, hx * nx + hy * ny);
    o.x += hx * (overlap * share) / along;
    o.y += hy * (overlap * share) / along;
    this.pose = { ...this.pose, x: this.pose.x - nx * overlap * (1 - share), y: this.pose.y - ny * overlap * (1 - share) };
  }

  /** Kaleng yang tidak dicapit terdorong badan mobil. */
  private pushItems(): void {
    this.items.forEach((it, i) => {
      if (i === this.held) return;
      const dx = it.x - this.pose.x;
      const dy = it.y - this.pose.y;
      const dist = Math.hypot(dx, dy) || 1;
      const overlap = BODY_RADIUS_CM + ITEM_RADIUS_CM - dist;
      if (overlap > 0) this.items[i] = { x: it.x + (dx / dist) * overlap, y: it.y + (dy / dist) * overlap };
    });
  }

  private moveCar(s: number): void {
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

  /** Jarak terdekat (cm) yang dilihat HC-SR04 di depan; servoAngle 90 = lurus ke depan, 0 = kanan, 180 = kiri. */
  sonarCm(servoAngle = 90): number {
    const { x, y, h } = this.pose;
    const o = { x: x + Math.cos(h) * SONAR_AHEAD_CM, y: y + Math.sin(h) * SONAR_AHEAD_CM };
    // Servo menoleh ke kiri (sudut > 90) = berlawanan jarum jam di layar = sudut hadap berkurang.
    return this.ping(o, h - ((servoAngle - 90) * Math.PI) / 180);
  }

  /** Jarak dari HC-SR04 yang dipasang tetap menghadap deg (0 depan, 90 kiri, −90 kanan) di tepi badan. */
  sonarAt(deg: number): number {
    const a = this.pose.h - (deg * Math.PI) / 180;
    return this.ping({ x: this.pose.x + Math.cos(a) * SONAR_AHEAD_CM, y: this.pose.y + Math.sin(a) * SONAR_AHEAD_CM }, a);
  }

  private ping(o: Pt, base: number): number {
    let best = Infinity;
    for (const deg of SONAR_RAYS_DEG) {
      const a = base + (deg * Math.PI) / 180;
      const d = { x: Math.cos(a), y: Math.sin(a) };
      for (const [p, q] of this.track.walls) best = Math.min(best, rayHit(o, d, p, q));
      if (this.opp) best = Math.min(best, rayCircle(o, d, this.opp, BODY_RADIUS_CM));
      this.items.forEach((it, i) => {
        if (i !== this.held) best = Math.min(best, rayCircle(o, d, it, ITEM_RADIUS_CM));
      });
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
      result: this.result,
      held: this.held !== null,
      items: this.items.map((p) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`).join(';'),
      ...(this.opp ? { ox: Math.round(this.opp.x * 10) / 10, oy: Math.round(this.opp.y * 10) / 10, oh: Math.round(this.opp.h * 1000) / 1000 } : {}),
    };
  }
}
