import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { PICK_LINE_EVENT } from '../lib/events';
import type { LineNote } from '../lib/projectSchema';
import './CodeExplainer.css';

export interface CodeExplainerProps {
  filename: string;
  source: string;
  notes: LineNote[];
  initialLine?: number;
}

export function CodeExplainer({ filename, source, notes, initialLine }: CodeExplainerProps) {
  const lines = source.replace(/\n$/, '').split('\n');
  const byLine = new Map(notes.map((n) => [n.line, n]));
  const noted = [...byLine.keys()].sort((a, b) => a - b);
  const [selected, setSelected] = useState(initialLine && byLine.has(initialLine) ? initialLine : noted[0]);
  const buttons = useRef(new Map<number, HTMLButtonElement>());

  const select = (n: number, focus = false) => {
    setSelected(n);
    if (focus) buttons.current.get(n)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, n: number) => {
    const i = noted.indexOf(n);
    const next = e.key === 'ArrowDown' ? noted[i + 1] : e.key === 'ArrowUp' ? noted[i - 1] : undefined;
    if (next === undefined) return;
    e.preventDefault();
    select(next, true);
  };

  // Tombol "Lihat baris N" di bagian Otak-atik memilih baris lewat event ini.
  useEffect(() => {
    const onPick = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      if (byLine.has(n)) select(n, true);
    };
    window.addEventListener(PICK_LINE_EVENT, onPick);
    return () => window.removeEventListener(PICK_LINE_EVENT, onPick);
  });

  const note = byLine.get(selected);

  return (
    <div className="cx">
      <div className="cx-code">
        <div className="cx-bar">
          <span className="cx-file">{filename}</span>
          <span className="cx-hint">Klik baris untuk penjelasan · ↑ ↓ untuk pindah</span>
        </div>
        <div className="cx-lines">
          {lines.map((code, i) => {
            const n = i + 1;
            const content = (
              <>
                <span className="cx-n">
                  <span className="visually-hidden">Baris </span>
                  {n}
                </span>
                <span className="cx-src">{code || ' '}</span>
              </>
            );
            if (!byLine.has(n)) {
              return (
                <span key={n} data-line={n} className="cx-line">
                  {content}
                </span>
              );
            }
            return (
              <button
                key={n}
                type="button"
                data-line={n}
                className="cx-line cx-pick"
                aria-pressed={n === selected}
                ref={(el) => {
                  if (el) buttons.current.set(n, el);
                  else buttons.current.delete(n);
                }}
                onClick={() => select(n)}
                onKeyDown={(e) => onKeyDown(e, n)}
              >
                {content}
              </button>
            );
          })}
        </div>
      </div>
      <div className="cx-note" aria-live="polite">
        <p className="cx-note-n">Baris {selected}</p>
        <p className="cx-note-code">{lines[selected - 1]?.trim()}</p>
        <p className="cx-note-why">{note?.why}</p>
        {note?.tryIt && (
          <p className="cx-note-try">
            <b>Coba ubah:</b> {note.tryIt}
          </p>
        )}
      </div>
    </div>
  );
}
