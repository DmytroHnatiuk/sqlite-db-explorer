import { useState, useRef, useCallback, useEffect } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';
import { getSchemaMap } from '../stores/databaseStore';
import { sendMessage, generateRequestId } from '../hooks/useExtension';
import { EditorView, keymap, placeholder as cmPlaceholder } from '@codemirror/view';
import { EditorState, Compartment } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { sql, SQLite } from '@codemirror/lang-sql';
import { autocompletion } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from '@codemirror/language';
import { sqliteFunctions, sqlitePragmas, sqliteTypes, sqliteSnippets } from '../utils/sqlCompletions';
import type { CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import '../styles/sqleditor.css';

function sqliteCompletions(context: CompletionContext): CompletionResult | null {
  const word = context.matchBefore(/[\w.]+/);
  if (!word && !context.explicit) return null;

  const from = word ? word.from : context.pos;
  const textBefore = context.state.doc.sliceString(0, context.pos).toUpperCase();

  const options = [...sqliteFunctions, ...sqliteTypes, ...sqliteSnippets];

  // After PRAGMA, suggest pragma names
  if (/PRAGMA\s+$/i.test(textBefore) || /PRAGMA\s+\w*$/i.test(textBefore)) {
    return { from, options: sqlitePragmas, validFor: /^\w*$/ };
  }

  return { from, options, validFor: /^\w*$/ };
}

function createEditorTheme() {
  return EditorView.theme({
    '&': {
      backgroundColor: 'var(--vscode-editor-background)',
      color: 'var(--vscode-editor-foreground)',
      fontFamily: 'var(--vscode-editor-font-family)',
      fontSize: 'var(--vscode-editor-font-size)',
    },
    '.cm-content': {
      caretColor: 'var(--vscode-editorCursor-foreground)',
      padding: '8px 0',
    },
    '.cm-cursor': {
      borderLeftColor: 'var(--vscode-editorCursor-foreground)',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'var(--vscode-editor-selectionBackground) !important',
    },
    '.cm-activeLine': {
      backgroundColor: 'var(--vscode-editor-lineHighlightBackground, transparent)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--vscode-editorGutter-background, var(--vscode-editor-background))',
      color: 'var(--vscode-editorLineNumber-foreground)',
      border: 'none',
    },
    '.cm-tooltip': {
      backgroundColor: 'var(--vscode-editorWidget-background)',
      color: 'var(--vscode-editorWidget-foreground)',
      border: '1px solid var(--vscode-editorWidget-border, var(--vscode-panel-border))',
    },
    '.cm-tooltip-autocomplete ul li[aria-selected]': {
      backgroundColor: 'var(--vscode-list-activeSelectionBackground)',
      color: 'var(--vscode-list-activeSelectionForeground)',
    },
    '.cm-tooltip-autocomplete ul li:hover': {
      backgroundColor: 'var(--vscode-list-hoverBackground)',
    },
    '.cm-completionLabel': {
      fontFamily: 'var(--vscode-editor-font-family)',
    },
    '.cm-completionDetail': {
      fontStyle: 'normal',
      opacity: '0.6',
    },
  }, { dark: document.body.classList.contains('vscode-dark') || document.body.classList.contains('vscode-high-contrast') });
}

export function SqlEditor() {
  const [queryHistory, setQueryHistory] = useState<string[]>([]);
  const queryResults = useDatabaseStore(s => s.queryResults);
  const loading = useDatabaseStore(s => s.loading);
  const setLoading = useDatabaseStore(s => s.setLoading);
  const error = useDatabaseStore(s => s.error);
  const tables = useDatabaseStore(s => s.tables);
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const sqlCompartment = useRef(new Compartment());

  const executeQuery = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    const trimmed = view.state.doc.toString().trim();
    if (!trimmed) return;
    setLoading(true);
    sendMessage({ type: 'executeQuery', requestId: generateRequestId(), sql: trimmed });
    setQueryHistory(prev => [trimmed, ...prev.filter(h => h !== trimmed)].slice(0, 50));
  }, [setLoading]);

  useEffect(() => {
    if (!editorRef.current) return;

    const schemaMap = getSchemaMap();

    const state = EditorState.create({
      doc: '',
      extensions: [
        createEditorTheme(),
        history(),
        bracketMatching(),
        highlightSelectionMatches(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        sqlCompartment.current.of(sql({
          dialect: SQLite,
          schema: schemaMap,
          upperCaseKeywords: true,
        })),
        autocompletion({
          override: [sqliteCompletions],
          defaultKeymap: true,
          activateOnTyping: true,
          maxRenderedOptions: 30,
        }),
        keymap.of([
          {
            key: 'Ctrl-Enter',
            mac: 'Cmd-Enter',
            run: () => { executeQuery(); return true; },
          },
          ...defaultKeymap,
          ...historyKeymap,
          ...searchKeymap,
        ]),
        cmPlaceholder('Enter SQL query... (Ctrl+Enter to execute)'),
        EditorView.lineWrapping,
      ],
    });

    const view = new EditorView({ state, parent: editorRef.current });
    viewRef.current = view;

    return () => { view.destroy(); viewRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update schema when tables change
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    const schemaMap = getSchemaMap();
    view.dispatch({
      effects: sqlCompartment.current.reconfigure(sql({
        dialect: SQLite,
        schema: schemaMap,
        upperCaseKeywords: true,
      })),
    });
  }, [tables]);

  const setEditorContent = (content: string) => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: content },
    });
    view.focus();
  };

  return (
    <div className="sql-editor">
      <div className="sql-editor__input">
        <div ref={editorRef} className="sql-editor__cm" />
        <div className="sql-editor__actions">
          <button className="toolbar__btn toolbar__btn--active" onClick={executeQuery} disabled={loading}>
            {loading ? 'Running...' : 'Execute (Ctrl+Enter)'}
          </button>
          {queryHistory.length > 0 && (
            <select
              className="datagrid__page-size"
              onChange={e => setEditorContent(e.target.value)}
              value=""
            >
              <option value="" disabled>History...</option>
              {queryHistory.map((h, i) => (
                <option key={i} value={h}>{h.substring(0, 60)}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && <div className="sql-editor__error">{error}</div>}

      {queryResults && (
        <div className="sql-editor__results">
          <div className="datagrid__toolbar">
            <strong>Results</strong>
            <span style={{ opacity: 0.6 }}>{queryResults.totalRows} rows</span>
            <span style={{ opacity: 0.6 }}>({queryResults.executionTime.toFixed(1)}ms)</span>
          </div>
          <div className="datagrid__table-wrap">
            <table className="datagrid__table">
              <thead>
                <tr>
                  {queryResults.columns.map(col => <th key={col}>{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {queryResults.rows.map((row, i) => (
                  <tr key={i}>
                    {queryResults.columns.map(col => (
                      <td key={col}>{(() => {
                        const v = (row as Record<string, unknown>)[col];
                        if (v === null) return <span className="datagrid__null">NULL</span>;
                        if (v instanceof ArrayBuffer || (typeof v === 'object' && v !== null && 'type' in (v as any) && (v as any).type === 'Buffer')) {
                          return <span className="datagrid__blob">[BLOB]</span>;
                        }
                        return String(v);
                      })()}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
