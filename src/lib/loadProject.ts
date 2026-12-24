import { validateCircuit } from '../circuit/resolve';
import type { Circuit } from '../circuit/types';
import { circuitSchema, lineNotesSchema, projectMetaSchema, type LineNote, type ProjectMeta } from './projectSchema';

export type { LineNote, ProjectMeta };

export interface ProjectFiles {
  meta: unknown;
  circuit: unknown;
  notes: unknown;
  sketch: string;
  sketch2?: string;
}

export interface Project {
  slug: string;
  meta: ProjectMeta;
  circuit: Circuit;
  sketch: string;
  /** Kode board kedua (proyek dua board). */
  sketch2?: string;
  notes: LineNote[];
}

const BASE = '/src/content/projects';
const metas = import.meta.glob('/src/content/projects/*/project.json', { eager: true, import: 'default' });
const circuits = import.meta.glob('/src/content/projects/*/circuit.json', { eager: true, import: 'default' });
const notesFiles = import.meta.glob('/src/content/projects/*/notes.json', { eager: true, import: 'default' });
const sketches = import.meta.glob('/src/content/projects/*/*.{ino,py,c}', { eager: true, query: '?raw', import: 'default' });

class ProjectError extends Error {
  constructor(path: string, problem: string) {
    super(`${path}: ${problem}`);
    this.name = 'ProjectError';
  }
}

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { message: string } } }, value: unknown, path: string): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ProjectError(path, result.error.message);
  return result.data;
}

/** Memvalidasi isi satu folder proyek. Melempar error berisi path bila ada yang salah. */
export function parseProject(files: ProjectFiles, dir: string, slug = dir.split('/').pop() ?? dir): Project {
  const meta = parse(projectMetaSchema, files.meta, `${dir}/project.json`);
  const circuit = parse(circuitSchema, files.circuit, `${dir}/circuit.json`) as Circuit;
  const notes = parse(lineNotesSchema, files.notes, `${dir}/notes.json`);

  const issues = validateCircuit(circuit);
  if (issues.length > 0) throw new ProjectError(`${dir}/circuit.json`, issues.map((i) => i.message).join(' '));

  const carProblem = circuit.car && checkCar(circuit);
  if (carProblem) throw new ProjectError(`${dir}/circuit.json`, carProblem);

  const lineCount = files.sketch.split('\n').length;
  const lines = files.sketch.split('\n');
  for (const note of notes) {
    if (note.line > lineCount) throw new ProjectError(`${dir}/notes.json`, `baris ${note.line} di luar sketch (${lineCount} baris).`);
    if (!lines[note.line - 1].trim()) throw new ProjectError(`${dir}/notes.json`, `baris ${note.line} kosong.`);
  }
  if (meta.second) {
    const second = circuit.parts.find((p) => p.id === meta.second!.boardId);
    if (second?.type !== meta.second.board) throw new ProjectError(`${dir}/project.json`, `board kedua "${meta.second.boardId}" (${meta.second.board}) tidak ada di circuit.json.`);
    if (typeof files.sketch2 !== 'string') throw new ProjectError(dir, `file kode "${meta.second.sketchName}" tidak ditemukan.`);
  }
  return { slug, meta, circuit, notes, sketch: files.sketch, sketch2: files.sketch2 };
}

/** Bagian mobil harus menunjuk part dengan jenis yang benar. Mengembalikan pesan masalah pertama. */
function checkCar(circuit: Circuit): string | undefined {
  const car = circuit.car;
  if (!car) return undefined;
  const roles: [keyof typeof car, string | undefined, string][] = [
    ['left', car.left, 'tt-motor'],
    ['right', car.right, 'tt-motor'],
    ['line', car.line, 'line-sensor-5'],
    ['sonar', car.sonar, 'hc-sr04'],
    ['servo', car.servo, 'sg90'],
    ['gripper', car.gripper, 'sg90'],
    ...(car.sonars ?? []).map((x): [keyof typeof car, string, string] => ['sonars', x.id, 'hc-sr04']),
  ];
  for (const [role, id, type] of roles) {
    if (id === undefined) continue;
    const part = circuit.parts.find((p) => p.id === id);
    if (part?.type !== type) return `mobil: "${role}" menunjuk part "${id}", seharusnya ${type}.`;
  }
  return undefined;
}

function filesFor(slug: string): ProjectFiles {
  const dir = `${BASE}/${slug}`;
  const meta = metas[`${dir}/project.json`];
  if (!meta) throw new ProjectError(dir, 'project.json tidak ditemukan.');
  const metaName = (meta as { sketchName?: string }).sketchName ?? '';
  const sketch = sketches[`${dir}/${metaName}`];
  if (typeof sketch !== 'string') throw new ProjectError(dir, `file kode "${metaName}" tidak ditemukan.`);
  const secondName = (meta as { second?: { sketchName?: string } }).second?.sketchName;
  const sketch2 = secondName ? sketches[`${dir}/${secondName}`] : undefined;
  return { meta, circuit: circuits[`${dir}/circuit.json`], notes: notesFiles[`${dir}/notes.json`], sketch, sketch2: typeof sketch2 === 'string' ? sketch2 : undefined };
}

export async function loadProject(slug: string): Promise<Project> {
  return parseProject(filesFor(slug), `src/content/projects/${slug}`, slug);
}

export async function listProjects(): Promise<Project[]> {
  const slugs = Object.keys(metas).map((k) => k.slice(BASE.length + 1).split('/')[0]);
  const projects = await Promise.all(slugs.map(loadProject));
  return projects.sort((a, b) => a.meta.code.localeCompare(b.meta.code));
}
