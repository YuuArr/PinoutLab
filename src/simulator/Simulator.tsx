import { MemoryPanel } from './MemoryPanel';
import type { PrefData } from '../sim/prefs';
import { BrowserPanel } from './BrowserPanel';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Circuit, PinRef, WireColor } from '../circuit/types';
import type { PartId } from '../geometry/types';
import { getPart } from '../parts/registry';
import { COMPILE_BOARD } from '../sim/boards';
import { partOwners, serialLinks } from '../sim/dual';
import type { EngineBoard } from '../sim/protocol';
import { BOARD_TYPES, validateWiring } from '../sim/validate';
import { CodeEditor } from './CodeEditor';
import { getProgram, idbCache, type CompileError, type ProgramFormat } from './compileClient';
import { addPart, removePart, removeWire } from './edit';
import { CarArena } from './CarArena';
import { InputsPanel, PhonePanel, SerialMonitor, TelegramPanel, Warnings } from './Panels';
import { clearSaved, loadPrefs, loadSaved, savePrefs, saveWork } from './storage';
import { resolveCompileUrl, type ServerSource } from './serverUrl';
import { Palette, WireForm } from './Tools';
import { useEngine, type StartParams } from './useEngine';
import { Workbench, type Selection } from './Workbench';
import { canRedo, canUndo, createHistory, record, redo, undo, type History } from './history';
import './simulator.css';

export interface SimProject {
  slug: string;
  code: string;
  title: string;
  board: PartId;
  sketchName: string;
  circuit: Circuit;
  sketch: string;
  /** Proyek dua board: board kedua dan kodenya. */
  second?: { board: PartId; boardId: string; sketchName: string; sketch: string };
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
  const [history, setHistory] = useState<History<Circuit>>(() => createHistory(saved?.circuit ?? project.circuit));
  const circuit = history.present;
  const [code, setCode] = useState(saved?.code ?? project.sketch);
  const [code2, setCode2] = useState(saved?.code2 ?? project.second?.sketch ?? '');
  const [tab, setTab] = useState<0 | 1>(0);
  const [selection, setSelection] = useState<Selection>(null);
  const [announce, setAnnounce] = useState('');
  const [compileErrors, setCompileErrors] = useState<CompileError[]>([]);
  const [values, setValues] = useState<Record<string, number>>({});
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  /** Posisi "Bersihkan" Serial Monitor per board. */
  const [serialCut, setSerialCut] = useState<Record<string, { serial: number; log: number }>>({});
  const engine = useEngine();
  const { view } = engine;
  const running = view.status === 'running' || view.status === 'compiling';
  const runId = useRef(0);

  const secondId = project.second?.boardId;
  const board = circuit.parts.find((p) => BOARD_TYPES.includes(p.type) && p.id !== secondId);
  const board2 = secondId ? circuit.parts.find((p) => p.id === secondId && BOARD_TYPES.includes(p.type)) : undefined;
  const engineBoard = board ? engineBoardOf(board.type) : undefined;
  const engineBoard2 = board2 ? engineBoardOf(board2.type) : undefined;
  const files = project.second ? [project.sketchName, project.second.sketchName] : [project.sketchName];
  const tabBoard = tab === 1 ? engineBoard2 : engineBoard;
  const language = tabBoard === 'pi' ? 'python' : 'cpp';
  const wiring = useMemo(() => validateWiring(circuit).map((w) => w.message), [circuit]);
  const modified = circuit !== project.circuit || code !== project.sketch || (!!project.second && code2 !== project.second.sketch);
  const allCode = project.second ? `${code}\n${code2}` : code;
  const usesBt = /BluetoothSerial/.test(allCode);
  const usesTg = /UniversalTelegramBot/.test(allCode);
  const usesWeb = /\bWebServer\b/.test(allCode);
  const usesPrefs = /\bPreferences\b/.test(allCode);
  /** Isi Preferences board utama, dibawa dari run ke run. */
  const [prefs, setPrefs] = useState<PrefData>({});

  useEffect(() => setPrefs(loadPrefs(project.slug)), [project.slug]);
  useEffect(() => {
    if (!view.prefs) return;
    setPrefs(view.prefs);
    savePrefs(project.slug, view.prefs);
  }, [view.prefs, project.slug]);

  useEffect(() => {
    if (circuit === project.circuit && code === project.sketch && (!project.second || code2 === project.second.sketch)) return;
    saveWork(project.slug, project.second ? { circuit, code, code2 } : { circuit, code });
  }, [circuit, code, code2, project]);

  const changeCircuit = (c: Circuit, gesture?: string) => {
    if (running) {
      runId.current++;
      engine.stop('Rangkaian berubah, jalankan ulang.');
      setAnnounce('Rangkaian berubah, simulasi dihentikan. Jalankan ulang.');
    }
    setHistory((h) => record(h, c, gesture));
  };

  const stepHistory = (dir: 'undo' | 'redo') => {
    if (running) return;
    const can = dir === 'undo' ? canUndo(history) : canRedo(history);
    if (!can) return;
    setHistory(dir === 'undo' ? undo : redo);
    setSelection(null);
    setAnnounce(dir === 'undo' ? 'Perubahan rangkaian diurungkan.' : 'Perubahan rangkaian diulangi.');
  };

  // Ctrl+Z / Ctrl+Y untuk rangkaian. Di editor kode dan kolom isian, pintasan itu milik editornya sendiri.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target as Element | null;
      if (target?.closest?.('.cm-editor, input, textarea, select, [contenteditable="true"]')) return;
      const key = e.key.toLowerCase();
      const dir = key === 'y' || (key === 'z' && e.shiftKey) ? 'redo' : key === 'z' ? 'undo' : null;
      if (!dir) return;
      e.preventDefault();
      stepHistory(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /** Program siap jalan untuk satu board: hasil precompile, cache, server, atau penerjemah. */
  const prepare = async (
    id: number,
    eb: EngineBoard,
    source: string,
    key: string,
    fileName: string,
  ): Promise<{ program: Uint8Array | string; interpret?: boolean; note?: string } | { errors: CompileError[]; note?: string } | undefined> => {
    if (eb === 'pi') return { program: source };
    const builtin = manifest[key] ? { slug: key, ...manifest[key] } : undefined;
    const r = await getProgram(
      { board: eb, source, builtin },
      { fetch: (...a) => fetch(...a), cache, url: compileUrl, onStatus: (st) => id === runId.current && engine.setCompiling(st) },
    );
    if (id !== runId.current) return undefined;
    const label = (errs: CompileError[]) => (project.second ? errs.map((e) => ({ ...e, message: `${fileName}: ${e.message}` })) : errs);
    if (!r.ok) return { errors: label(r.errors) };
    if (!r.interpret) return { program: r.data };
    // Tanpa server kompilasi: periksa kode di browser, lalu jalankan dengan penerjemah.
    const { checkSource } = await import('../sim/interp');
    if (id !== runId.current) return undefined;
    const errors = checkSource(eb, source);
    if (errors.length) return { errors: label(errors), note: r.note };
    return { program: source, interpret: true, note: r.note };
  };

  const run = async () => {
    const id = ++runId.current;
    setCompileErrors([]);
    setSerialCut({});
    if (!board || !engineBoard) {
      engine.setError('Rangkaian belum punya board (ESP32, Arduino Uno, ATmega328P, atau Raspberry Pi).');
      return;
    }
    if (project.second && (!board2 || !engineBoard2)) {
      engine.setError(`Proyek ini butuh dua board. Board kedua (${project.second.boardId}) tidak ada di rangkaian.`);
      return;
    }
    engine.stop('');
    const targets: [string, EngineBoard, string, string, string][] = [[board.id, engineBoard, code, project.slug, project.sketchName]];
    if (project.second && board2 && engineBoard2) targets.push([board2.id, engineBoard2, code2, `${project.slug}--b2`, project.second.sketchName]);
    if (targets.some(([, eb]) => eb !== 'pi')) engine.setCompiling('Menyiapkan program…');
    const params: StartParams[] = [];
    const errors: CompileError[] = [];
    let note = '';
    for (const [boardId, eb, source, key, fileName] of targets) {
      const r = await prepare(id, eb, source, key, fileName);
      if (!r) return;
      if ('errors' in r) {
        errors.push(...r.errors);
        note = r.note ?? note;
        continue;
      }
      if (r.note) note = r.note;
      params.push({ board: eb, program: r.program, interpret: r.interpret, circuit, boardId, ...(boardId === board.id && eb === 'esp32' ? { prefs } : {}) });
    }
    if (errors.length) {
      setCompileErrors(errors);
      engine.setError(note);
      return;
    }
    if (params.length > 1) {
      const boards = params.map((p) => ({ id: p.boardId, engine: p.board }));
      engine.start(params, { links: serialLinks(circuit, boards), owners: partOwners(circuit, boards.map((b) => b.id)) });
    } else engine.start(params[0]);
    applyInputs();
    const interpreted = params.some((p) => p.interpret);
    setAnnounce(interpreted ? (note ? `${note} Simulasi berjalan.` : 'Simulasi berjalan dengan penerjemah di browser.') : 'Simulasi berjalan.');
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
    setSerialCut({});
    clearSaved(project.slug);
    setHistory(createHistory(project.circuit));
    setCode(project.sketch);
    setCode2(project.second?.sketch ?? '');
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
  const monitors = (project.second && board2 ? [board, board2] : [board]).flatMap((b, i) =>
    b ? [{ id: b.id, index: i, title: project.second ? `Serial Monitor · ${getPart(b.type).name}` : 'Serial Monitor', text: (view.serialBy[b.id] ?? '').slice(serialCut[b.id]?.serial ?? 0), log: (view.logBy[b.id] ?? '').slice(serialCut[b.id]?.log ?? 0) }] : [],
  );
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
        <div className="sim-left">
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
                onUndo={canUndo(history) && !running ? () => stepHistory('undo') : undefined}
                onRedo={canRedo(history) && !running ? () => stepHistory('redo') : undefined}
                onPress={press}
                onAnnounce={setAnnounce}
              />
            </div>
            <p className="sim-hint muted">
              {running
                ? 'Simulasi berjalan. Tahan klik pada tombol tekan untuk menekannya. Mengubah rangkaian akan menghentikan simulasi.'
                : 'Klik satu pin lalu pin lain untuk memasang kabel. Tarik badan kabel untuk membengkokkannya, tarik titik beloknya untuk memindah, klik ganda titik belok untuk menghapusnya. Pilih kabel lalu tekan Delete untuk melepas. Geser komponen dengan mouse atau tombol panah. Ctrl+Z mengurungkan, Ctrl+Y mengulangi. Perbesar dengan roda mouse atau tombol + dan −, geser papan dengan menyeret bagian kosong.'}
            </p>
            {(serverSource === 'link' || serverSource === 'saved') && (
              <p className="sim-hint muted" data-server={compileUrl}>
                Server kompilasi: <span className="mono">{new URL(compileUrl).host}</span> ·{' '}
                <a href={`?proyek=${project.slug}&server=hapus`}>lupakan</a>
              </p>
            )}
          </section>
          <div className="sim-panels">
            <Warnings wiring={wiring} runtime={view.warnings} errors={compileErrors} error={view.error || undefined} />
            {circuit.car && (
              <CarArena car={circuit.car} parts={parts} running={view.status === 'running'} onTrack={(track) => circuit.car && changeCircuit({ ...circuit, car: { ...circuit.car, track } })} />
            )}
            <InputsPanel circuit={circuit} values={values} pressed={pressed} running={view.status === 'running'} onValue={setValue} onPress={press} />
            {monitors.map((m) => (
              <SerialMonitor
                key={m.id}
                title={m.title}
                idSuffix={m.index ? `-${m.index + 1}` : ''}
                text={m.text}
                log={m.log}
                canSend={view.status === 'running'}
                onSend={(t) => engine.inputs.current?.push('serial', t, m.index)}
                onClear={() => setSerialCut((c) => ({ ...c, [m.id]: { serial: (view.serialBy[m.id] ?? '').length, log: (view.logBy[m.id] ?? '').length } }))}
              />
            ))}
            {usesBt && (
              <PhonePanel
                name={view.btName}
                lines={view.bt}
                canSend={view.status === 'running'}
                gripper={!!circuit.car?.gripper}
                onSend={(t) => {
                  engine.inputs.current?.push('bt', t);
                  engine.userLine('bt', t);
                }}
              />
            )}
            {usesPrefs && (
              <MemoryPanel
                data={prefs}
                running={running}
                onClear={() => {
                  setPrefs({});
                  savePrefs(project.slug, {});
                }}
              />
            )}
            {usesWeb && <BrowserPanel ip={view.status === 'running' ? view.web : undefined} running={view.status === 'running'} request={engine.requestHttp} />}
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

        <section className="sim-code-col" aria-label="Kode">
          {files.length > 1 ? (
            <div className="sim-file sim-tabs mono" role="tablist" aria-label="File kode per board">
              {files.map((f, i) => (
                <button key={f} type="button" role="tab" aria-selected={tab === i} className={tab === i ? 'on' : ''} onClick={() => setTab(i as 0 | 1)} data-tab={i}>
                  {f}
                </button>
              ))}
            </div>
          ) : (
            <div className="sim-file mono">{project.sketchName}</div>
          )}
          {tab === 1 ? (
            <CodeEditor key="b2" value={code2} language={language} label={`Kode ${files[1]}`} onChange={setCode2} />
          ) : (
            <CodeEditor key="b1" value={code} language={language} label={`Kode ${project.sketchName}`} onChange={setCode} />
          )}
        </section>
      </div>
    </div>
  );
}
