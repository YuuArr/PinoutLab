import type { PrefData } from '../sim/prefs';

interface MemoryPanelProps {
  data: PrefData;
  running: boolean;
  onClear: () => void;
}

const shown = (v: PrefData[string][string]) => (v.t === 'str' ? `"${v.v}"` : v.t === 'bool' ? (v.v ? 'true' : 'false') : String(v.v));

/** Isi Preferences ESP32: tetap ada saat simulasi dijalankan ulang, seperti flash board asli. */
export function MemoryPanel({ data, running, onClear }: MemoryPanelProps) {
  const rows = Object.entries(data).flatMap(([ns, sp]) => Object.entries(sp).map(([key, v]) => ({ id: `${ns}/${key}`, ns, key, v })));
  return (
    <section className="sim-panel sim-memory" aria-labelledby="sp-mem" data-memory>
      <header className="sim-panel-head">
        <h2 id="sp-mem">Memori board</h2>
        <button type="button" className="btn btn-line btn-sm" onClick={onClear} disabled={running || rows.length === 0} data-memory-clear>
          Hapus memori
        </button>
      </header>
      {rows.length === 0 ? (
        <p className="note">Preferences masih kosong. Nilai yang disimpan program muncul di sini dan tetap ada saat simulasi dijalankan ulang.</p>
      ) : (
        <table className="sim-memory-table mono">
          <thead>
            <tr>
              <th scope="col">Namespace</th>
              <th scope="col">Key</th>
              <th scope="col">Nilai</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 60).map((r) => (
              <tr key={r.id}>
                <td>{r.ns}</td>
                <td>{r.key}</td>
                <td>
                  {shown(r.v)} <span className="sim-memory-type">{r.v.t}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {running && rows.length > 0 && <p className="note">Hentikan simulasi untuk menghapus memori.</p>}
    </section>
  );
}
