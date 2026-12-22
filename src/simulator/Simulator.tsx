import { useEffect, useMemo, useRef, useState } from 'react';
import type { Circuit, PinRef, WireColor } from '../circuit/types';
import type { PartId } from '../geometry/types';
import { getPart } from '../parts/registry';
import { COMPILE_BOARD } from '../sim/boards';
import type { EngineBoard } from '../sim/protocol';
import { BOARD_TYPES, validateWiring } from '../sim/validate';
import { CodeEditor } from './CodeEditor';
import { getProgram, idbCache, type CompileError, type ProgramFormat } from './compileClient';
import { addPart, removePart, removeWire } from './edit';
import { InputsPanel, PhonePanel, SerialMonitor, TelegramPanel, Warnings } from './Panels';
import { clearSaved, loadSaved, saveWork } from './storage';
import { resolveCompileUrl, type ServerSource } from './serverUrl';
import { Palette, WireForm } from './Tools';
import { useEngine } from './useEngine';
import { Workbench, type Selection } from './Workbench';
import './simulator.css';

export interface SimProject {
  slug: string;
  code: string;
  title: string;
  board: PartId;
  sketchName: string;
  circuit: Circuit;
  sketch: string;
}

export interface SimulatorProps {
  projects: SimProject[];
  manifest: Record<string, { hash: string; format: ProgramFormat }>;
  compileUrl: string;
}

/** Chat id yang dipakai Telegram virtual saat pengguna mengirim pesan ke bot. */
const USER_CHAT = '123456789';
const cache = idbCache();

function engineBoardOf(type: PartId): EngineBoard | undefined {
  return type === 'rpi4-b' ? 'pi' : COMPILE_BOARD[type];
}

export function Simulator({ projects, manifest, compileUrl }: SimulatorProps) {
  const slug = useMemo(() => new URLSearchParams(window.location.search).get('proyek') ?? '', []);
  const server = useMemo(
    () => resolveCompileUrl({ buildUrl: compileUrl, search: window.location.search, storage: window.localStorage }),
    [compileUrl],
  );
  const project = projects.find((p) => p.slug === slug);
  if (!project) return <ProjectPicker projects={projects} unknown={slug} />;
  return <Bench key={project.slug} project={project} manifest={manifest} compileUrl={server.url} serverSource={server.source} />;
}

function ProjectPicker({ projects, unknown }: { projects: SimProject[]; unknown: string }) {
  return (
    <div className="wrap sim-picker">
      <h1>Simulator</h1>
      {unknown && <p className="callout">Proyek “{unknown}” tidak ditemukan. Pilih salah satu di bawah.</p>}
      <p className="lead">Pilih proyek untuk dibuka di papan kerja. Rangkaian dan kode bisa diubah, lalu dijalankan langsung di browser.</p>
      <p><a href="/simulator/dukungan/">Lihat fungsi dan library yang didukung</a></p>
      <ul className="sim-picker-list">
        {projects.map((p) => (
          <li key={p.slug}>
            <a href={`/simulator/?proyek=${p.slug}`}>
              <span className="mono">{p.code}</span>
              <strong>{p.title}</strong>
              <span className="muted">{getPart(p.board).name}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface BenchProps {
  project: SimProject;
  manifest: SimulatorProps['manifest'];
  compileUrl: string;
  serverSource: ServerSource;
}

function Bench({ project, manifest, compileUrl, serverSource }: BenchProps) {
  const saved = useMemo(() => loadSaved(project.slug), [project.slug]);
  const [circuit, setCircuit] = useState<Circuit>(saved?.circuit ?? project.circuit);
  const [code, setCode] = useState(saved?.code ?? project.sketch);
  const [selection, setSelection] = useState<Selection>(null);
  const [announce, setAnnounce] = useState('');
  const [compileErrors, setCompileErrors] = useState<CompileError[]>([]);
  const [values, setValues] = useState<Record<string, number>>({});
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  const [serialCut, setSerialCut] = useState(0);
  const engine = useEngine();
  const { view } = engine;
  const running = view.status === 'running' || view.status === 'compiling';
  const runId = useRef(0);

  const board = circuit.parts.find((p) => BOARD_TYPES.includes(p.type));
  const engineBoard = board ? engineBoardOf(board.type) : undefined;
  const language = engineBoard === 'pi' ? 'python' : 'cpp';
  const wiring = useMemo(() => validateWiring(circuit).map((w) => w.message), [circuit]);
  const modified = circuit !== project.circuit || code !== project.sketch;
  const usesBt = /BluetoothSerial/.test(code);
  const usesTg = /UniversalTelegramBot/.test(code);

  useEffect(() => {
    if (circuit === project.circuit && code === project.sketch) return;
    saveWork(project.slug, { circuit, code });
  }, [circuit, code, project]);

  const changeCircuit = (c: Circuit) => {
    if (running) {
      runId.current++;
      engine.stop('Rangkaian berubah, jalankan ulang.');
      setAnnounce('Rangkaian berubah, simulasi dihentikan. Jalankan ulang.');
    }
    setCircuit(c);
  };

  const run = async () => {
    const id = ++runId.current;
    setCompileErrors([]);
    setSerialCut(0);
    if (!board || !engineBoard) {
      engine.setError('Rangkaian belum punya board (ESP32, Arduino Uno, ATmega328P, atau Raspberry Pi).');
      return;
    }
    engine.stop('');
    let program: Uint8Array | string = code;
    if (engineBoard !== 'pi') {
      engine.setCompiling('Menyiapkan program…');
      const builtin = manifest[project.slug] ? { slug: project.slug, ...manifest[project.slug] } : undefined;
      const r = await getProgram(
        { board: engineBoard, source: code, builtin },
        { fetch: (...a) => fetch(...a), cache, url: compileUrl, onStatus: (s) => id === runId.current && engine.setCompiling(s) },
      );
      if (id !== runId.current) return;
      if (!r.ok) {
        setCompileErrors(r.errors);
        engine.setError('');
        return;
      }
      if (r.interpret) {
        // Tanpa server kompilasi: periksa kode di browser, lalu jalankan dengan penerjemah.
        const { checkSource } = await import('../sim/interp');
        if (id !== runId.current) return;
        const errors = checkSource(engineBoard, code);
        if (errors.length) {
          setCompileErrors(errors);
          engine.setError(r.note);
          return;
        }
        engine.start({ board: engineBoard, program: code, interpret: true, circuit, boardId: board.id });
        applyInputs();
        setAnnounce(r.note ? `${r.note} Simulasi berjalan.` : 'Simulasi berjalan dengan penerjemah di browser.');
        return;
      }
      program = r.data;
    }
    engine.start({ board: engineBoard, program, circuit, boardId: board.id });
    applyInputs();
    setAnnounce('Simulasi berjalan.');
  };

  const applyInputs = () => {
    const inputs = engine.inputs.current;
    Object.entries(values).forEach(([k, v]) => inputs?.setValue(k, v));
    Object.entries(pressed).forEach(([k, v]) => inputs?.setPressed(k, v));
  };

  const stop = () => {
    runId.current++;
    engine.stop();
    setAnnounce('Simulasi dihentikan.');
  };

  const reset = () => {
    if (!window.confirm('Kembalikan rangkaian dan kode ke bawaan proyek? Perubahan Anda akan hilang.')) return;
    runId.current++;
    engine.clear();
    setCompileErrors([]);
    setSerialCut(0);
    clearSaved(project.slug);
    setCircuit(project.circuit);
    setCode(project.sketch);
    setSelection(null);
  };

  const press = (id: string, down: boolean) => {
    setPressed((p) => ({ ...p, [id]: down }));
    engine.inputs.current?.setPressed(id, down);
  };
  const setValue = (id: string, v: number) => {
    setValues((s) => ({ ...s, [id]: v }));
    engine.inputs.current?.setValue(id, v);
  };

  const add = (type: PartId) => {
    const next = addPart(circuit, type, 40, 40);
    changeCircuit(next);
    const added = next.parts[next.parts.length - 1];
    setSelection({ kind: 'part', id: added.id });
    setAnnounce(`${getPart(type).name} ditambahkan di kiri atas papan. Geser dengan mouse atau tombol panah.`);
  };

  const addWire = (from: PinRef, to: PinRef, color: WireColor) => {
    changeCircuit({ ...circuit, wires: [...circuit.wires, { from, to, color }] });
    setAnnounce('Kabel terpasang.');
  };

  const removeSelected = () => {
    if (!selection) return;
    if (selection.kind === 'wire') changeCircuit(removeWire(circuit, selection.index));
    else changeCircuit(removePart(circuit, selection.id));
    setSelection(null);
  };

  const parts = view.parts;
  const serial = view.serial.slice(serialCut);
  const statusText = view.statusText || (view.status === 'idle' ? 'Siap' : '');

  return (
    <div className="sim">
      <div className="sim-bar">
        <div className="sim-title">
          <a href={`/proyek/${project.slug}/`} className="mono sim-code">{project.code}</a>
          <h1>{project.title}</h1>
          {modified && <span className="sim-pill">diubah</span>}
        </div>
        <div className="sim-actions">
          <span className={`sim-status s-${view.status}`} role="status" data-status={view.status}>
            {statusText}
          </span>
          {running ? (
            <button type="button" className="btn btn-dark btn-sm" onClick={stop} data-stop>
              ■ Hentikan
            </button>
          ) : (
            <button type="button" className="btn btn-dark btn-sm sim-run" onClick={run} data-run>
              ▶ Jalankan
            </button>
          )}
          <button type="button" className="btn btn-line btn-sm" onClick={reset} disabled={!modified}>
            Kembalikan ke bawaan
          </button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">{announce}</p>

      <div className="sim-grid">
        <section className="sim-bench" aria-label="Papan kerja">
          <div className="sim-bench-tools">
            <Palette disabled={running} onAdd={add} />
            <WireForm circuit={circuit} disabled={running} onAdd={addWire} />
            <button type="button" className="btn btn-line btn-sm" onClick={removeSelected} disabled={!selection || running}>
              Hapus yang dipilih
            </button>
          </div>
          <div className="sim-board-wrap">
            <Workbench
              circuit={circuit}
              states={parts}
              running={running}
              selection={selection}
              onSelect={setSelection}
              onChange={changeCircuit}
              onPress={press}
              onAnnounce={setAnnounce}
            />
          </div>
          <p className="sim-hint muted">
            {running
              ? 'Simulasi berjalan. Tahan klik pada tombol tekan untuk menekannya. Mengubah rangkaian akan menghentikan simulasi.'
              : 'Klik satu pin lalu pin lain untuk memasang kabel. Pilih kabel lalu tekan Delete untuk melepas. Geser komponen dengan mouse atau tombol panah.'}
          </p>
          {(serverSource === 'link' || serverSource === 'saved') && (
            <p className="sim-hint muted" data-server={compileUrl}>
              Server kompilasi: <span className="mono">{new URL(compileUrl).host}</span> ·{' '}
              <a href={`?proyek=${project.slug}&server=hapus`}>lupakan</a>
            </p>
          )}
        </section>

        <section className="sim-code-col" aria-label="Kode">
          <div className="sim-file mono">{project.sketchName}</div>
          <CodeEditor value={code} language={language} label={`Kode ${project.sketchName}`} onChange={setCode} />
        </section>
      </div>

      <div className="sim-panels">
        <Warnings wiring={wiring} runtime={view.warnings} errors={compileErrors} error={view.error || undefined} />
        <InputsPanel circuit={circuit} values={values} pressed={pressed} running={view.status === 'running'} onValue={setValue} onPress={press} />
        <SerialMonitor text={serial} canSend={view.status === 'running'} onSend={(t) => engine.inputs.current?.push('serial', t)} onClear={() => setSerialCut(view.serial.length)} />
        {usesBt && (
          <PhonePanel
            name={view.btName}
            lines={view.bt}
            canSend={view.status === 'running'}
            onSend={(t) => {
              engine.inputs.current?.push('bt', t);
              engine.userLine('bt', t);
            }}
          />
        )}
        {usesTg && (
          <TelegramPanel
            wifi={view.wifi}
            lines={view.telegram}
            canSend={view.status === 'running'}
            onSend={(t) => {
              engine.inputs.current?.pushTelegram({ text: t, chat: USER_CHAT, from: 'Anda' });
              engine.userLine('telegram', t);
            }}
          />
        )}
      </div>
    </div>
  );
}
