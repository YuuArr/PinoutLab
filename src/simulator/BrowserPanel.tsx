import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { FrameMessage, framePage, toRequest } from './browserPage';
import type { HttpReply } from './useEngine';

interface BrowserPanelProps {
  /** IP web server board, ada setelah server.begin(). */
  ip?: string;
  running: boolean;
  request: (req: ReturnType<typeof toRequest>) => Promise<HttpReply>;
}

interface Page {
  path: string;
  status: number;
  type: string;
  doc: string;
}

/** Berapa kali pengalihan (Location) diikuti berturut-turut. */
const MAX_REDIRECTS = 5;

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Permintaan gagal.');

/** Browser HP virtual: membuka halaman dari web server ESP32. */
export function BrowserPanel({ ip, running, request }: BrowserPanelProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [address, setAddress] = useState('/');
  const [history, setHistory] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const current = useRef<string | null>(null);

  const open = useCallback(
    async (method: string, url: string, body = '', push = true) => {
      setLoading(true);
      setNote('');
      try {
        let req = toRequest(method, url, body);
        let reply = await request(req);
        for (let i = 0; reply.location && i < MAX_REDIRECTS; i++) {
          req = toRequest('GET', reply.location, '');
          reply = await request(req);
        }
        const shown = req.path + (req.args.length && req.method === 'GET' ? `?${new URLSearchParams(req.args).toString()}` : '');
        const prev = current.current;
        if (push && prev !== null) setHistory((h) => [...h, prev].slice(-30));
        current.current = shown;
        setPage({ path: shown, status: reply.status, type: reply.type, doc: framePage(shown, reply.type, reply.body) });
        setAddress(shown);
      } catch (e) {
        setNote(errorText(e));
      } finally {
        setLoading(false);
      }
    },
    [request],
  );

  // Program baru menyalakan server: buka halaman utama sekali.
  useEffect(() => {
    setPage(null);
    current.current = null;
    setHistory([]);
    setNote('');
    setAddress('/');
    if (ip) void open('GET', '/', '', false);
  }, [ip, open]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const win = frame.current?.contentWindow;
      if (!win || e.source !== win) return;
      const msg = FrameMessage.safeParse(e.data);
      if (!msg.success) return;
      const m = msg.data;
      if (m.k === 'external') {
        setNote(`Browser HP simulator hanya bisa membuka halaman dari ESP32, bukan ${m.url}.`);
        return;
      }
      if (m.k === 'nav') {
        void open(m.method, m.url, m.body);
        return;
      }
      request(toRequest(m.method, m.url, m.body)).then(
        (r) => win.postMessage({ id: m.id, status: r.status, type: r.type, body: r.body }, '*'),
        (err: unknown) => {
          win.postMessage({ id: m.id, error: errorText(err) }, '*');
          setNote(errorText(err));
        },
      );
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [open, request]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void open('GET', address.trim() || '/');
  };
  const back = () => {
    const prev = history[history.length - 1];
    if (prev === undefined) return;
    setHistory((h) => h.slice(0, -1));
    void open('GET', prev, '', false);
  };

  const online = Boolean(ip) && running;
  const status = loading ? 'Memuat…' : note || (page ? `${page.status} · ${page.type}` : '');
  return (
    <section className="sim-panel sim-browser" aria-labelledby="sp-web" data-browser>
      <header className="sim-panel-head">
        <h2 id="sp-web">Browser HP</h2>
        <span className={`sim-pill${online ? ' ok' : ''}`}>{online ? `Server ${ip} menyala` : 'Server belum menyala'}</span>
      </header>
      <form className="sim-browser-bar" onSubmit={submit}>
        <button type="button" className="btn btn-line btn-sm" onClick={back} disabled={!online || history.length === 0} aria-label="Kembali">
          ‹
        </button>
        <label className="visually-hidden" htmlFor="web-url">Alamat halaman</label>
        <span className="sim-browser-host mono" aria-hidden="true">http://{ip ?? '…'}</span>
        <input id="web-url" className="mono" value={address} onChange={(e) => setAddress(e.target.value)} disabled={!online} autoComplete="off" spellCheck={false} data-browser-url />
        <button type="submit" className="btn btn-line btn-sm" disabled={!online || loading}>
          Buka
        </button>
      </form>
      <div className="sim-browser-screen">
        {online && page ? (
          <iframe ref={frame} title="Halaman dari ESP32" sandbox="allow-scripts allow-forms" srcDoc={page.doc} data-browser-frame />
        ) : (
          <p className="note">{online ? 'Memuat halaman…' : 'Jalankan program. Halaman terbuka sendiri setelah server.begin() dan WiFi tersambung.'}</p>
        )}
      </div>
      <p className="sim-browser-status" role="status" data-browser-status>
        {status}
      </p>
    </section>
  );
}
