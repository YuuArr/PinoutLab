import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { basicSetup } from 'codemirror';
import { useEffect, useRef } from 'react';

interface CodeEditorProps {
  value: string;
  language: 'cpp' | 'python';
  label: string;
  onChange: (value: string) => void;
}

/** Tema gelap sesuai --c-editor. */
const theme = EditorView.theme(
  {
    '&': { backgroundColor: 'var(--c-editor)', color: '#E6E6E3', fontSize: '14px', height: '100%' },
    '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
    '.cm-content': { caretColor: '#F4B27A' },
    '.cm-gutters': { backgroundColor: 'var(--c-editor)', color: '#80868C', border: 'none' },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#FFFFFF0D' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: '#B4532A55' },
    '&.cm-focused': { outline: '2px solid var(--c-accent)' },
  },
  { dark: true },
);

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword], color: '#F0A070' },
  { tag: [tags.string, tags.special(tags.string)], color: '#A8D08D' },
  { tag: [tags.number, tags.bool], color: '#E8C66A' },
  { tag: [tags.comment, tags.lineComment, tags.blockComment], color: '#8B9199', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: '#8CC4E8' },
  { tag: [tags.typeName, tags.className], color: '#D7A8E8' },
  { tag: [tags.processingInstruction, tags.macroName], color: '#F0A070' },
]);

export function CodeEditor({ value, language, label, onChange }: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const changed = useRef(onChange);
  changed.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          language === 'python' ? python() : cpp(),
          theme,
          syntaxHighlighting(highlight),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) changed.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    // Area gulir harus bisa difokus agar bisa digulir dengan keyboard (axe: scrollable-region-focusable).
    v.scrollDOM.tabIndex = 0;
    v.scrollDOM.setAttribute('aria-label', 'Area gulir kode');
    view.current = v;
    return () => v.destroy();
    // Editor dibuat ulang hanya saat bahasa berganti; isi diperbarui lewat efek di bawah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, label]);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  return <div ref={host} className="sim-editor" data-code-editor />;
}
