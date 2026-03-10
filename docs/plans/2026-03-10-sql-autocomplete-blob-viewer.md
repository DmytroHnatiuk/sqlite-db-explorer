# SQL Autocomplete & BLOB Viewer Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add full SQL autocomplete with CodeMirror 6 (keywords, tables, columns, SQLite functions, PRAGMAs, snippets) and a universal BLOB viewer (image/text preview, hex dump, save-to-file) to the SQLite DB Explorer VS Code extension.

**Architecture:** Replace the plain `<textarea>` SQL editor with CodeMirror 6 using `@codemirror/lang-sql` for syntax highlighting and schema-aware autocomplete, plus a custom CompletionSource for SQLite-specific completions. Add a modal BLOB viewer component with auto-detection of content type (images, text, binary), hex dump with search, and save-to-file via VS Code dialog. Backend sends BLOB data as base64 with MIME type detection via magic bytes.

**Tech Stack:** CodeMirror 6, React 18, Zustand, better-sqlite3, VS Code Extension API

---

### Task 1: Install CodeMirror dependencies

**Files:**
- Modify: `webview/package.json`

**Step 1: Install CodeMirror packages**

Run:
```bash
cd webview && npm install codemirror @codemirror/lang-sql @codemirror/autocomplete @codemirror/view @codemirror/state @codemirror/commands @codemirror/language @codemirror/search
```

**Step 2: Verify installation**

Run: `cd webview && npm ls codemirror`
Expected: Shows codemirror and all @codemirror/* packages installed

**Step 3: Commit**

```bash
git add webview/package.json webview/package-lock.json
git commit -m "feat: add CodeMirror 6 dependencies for SQL editor"
```

---

### Task 2: Create SQLite completions data

**Files:**
- Create: `webview/src/utils/sqlCompletions.ts`

**Step 1: Create the completions file**

Create `webview/src/utils/sqlCompletions.ts` with SQLite-specific completion data:

```typescript
import type { Completion } from '@codemirror/autocomplete';

export const sqliteKeywords: Completion[] = [
  'ABORT', 'ACTION', 'ADD', 'AFTER', 'ALL', 'ALTER', 'ALWAYS', 'ANALYZE', 'AND', 'AS', 'ASC',
  'ATTACH', 'AUTOINCREMENT', 'BEFORE', 'BEGIN', 'BETWEEN', 'BY', 'CASCADE', 'CASE', 'CAST',
  'CHECK', 'COLLATE', 'COLUMN', 'COMMIT', 'CONFLICT', 'CONSTRAINT', 'CREATE', 'CROSS',
  'CURRENT', 'CURRENT_DATE', 'CURRENT_TIME', 'CURRENT_TIMESTAMP', 'DATABASE', 'DEFAULT',
  'DEFERRABLE', 'DEFERRED', 'DELETE', 'DESC', 'DETACH', 'DISTINCT', 'DO', 'DROP', 'EACH',
  'ELSE', 'END', 'ESCAPE', 'EXCEPT', 'EXCLUDE', 'EXCLUSIVE', 'EXISTS', 'EXPLAIN', 'FAIL',
  'FILTER', 'FIRST', 'FOLLOWING', 'FOR', 'FOREIGN', 'FROM', 'FULL', 'GENERATED', 'GLOB',
  'GROUP', 'GROUPS', 'HAVING', 'IF', 'IGNORE', 'IMMEDIATE', 'IN', 'INDEX', 'INDEXED',
  'INITIALLY', 'INNER', 'INSERT', 'INSTEAD', 'INTERSECT', 'INTO', 'IS', 'ISNULL', 'JOIN',
  'KEY', 'LAST', 'LEFT', 'LIKE', 'LIMIT', 'MATCH', 'MATERIALIZED', 'NATURAL', 'NO', 'NOT',
  'NOTHING', 'NOTNULL', 'NULL', 'NULLS', 'OF', 'OFFSET', 'ON', 'OR', 'ORDER', 'OTHERS',
  'OUTER', 'OVER', 'PARTITION', 'PLAN', 'PRAGMA', 'PRECEDING', 'PRIMARY', 'QUERY', 'RAISE',
  'RANGE', 'RECURSIVE', 'REFERENCES', 'REGEXP', 'REINDEX', 'RELEASE', 'RENAME', 'REPLACE',
  'RESTRICT', 'RETURNING', 'RIGHT', 'ROLLBACK', 'ROW', 'ROWS', 'SAVEPOINT', 'SELECT', 'SET',
  'TABLE', 'TEMP', 'TEMPORARY', 'THEN', 'TIES', 'TO', 'TRANSACTION', 'TRIGGER', 'UNBOUNDED',
  'UNION', 'UNIQUE', 'UPDATE', 'USING', 'VACUUM', 'VALUES', 'VIEW', 'VIRTUAL', 'WHEN',
  'WHERE', 'WINDOW', 'WITH', 'WITHOUT',
].map(kw => ({ label: kw, type: 'keyword' }));

export const sqliteFunctions: Completion[] = [
  // Aggregate functions
  { label: 'AVG', type: 'function', detail: 'aggregate', apply: 'AVG(${})' },
  { label: 'COUNT', type: 'function', detail: 'aggregate', apply: 'COUNT(${})' },
  { label: 'GROUP_CONCAT', type: 'function', detail: 'aggregate', apply: 'GROUP_CONCAT(${})' },
  { label: 'MAX', type: 'function', detail: 'aggregate', apply: 'MAX(${})' },
  { label: 'MIN', type: 'function', detail: 'aggregate', apply: 'MIN(${})' },
  { label: 'SUM', type: 'function', detail: 'aggregate', apply: 'SUM(${})' },
  { label: 'TOTAL', type: 'function', detail: 'aggregate', apply: 'TOTAL(${})' },
  // Scalar functions
  { label: 'ABS', type: 'function', detail: 'scalar', apply: 'ABS(${})' },
  { label: 'CHANGES', type: 'function', detail: 'scalar' },
  { label: 'CHAR', type: 'function', detail: 'scalar', apply: 'CHAR(${})' },
  { label: 'COALESCE', type: 'function', detail: 'scalar', apply: 'COALESCE(${})' },
  { label: 'GLOB', type: 'function', detail: 'scalar', apply: 'GLOB(${})' },
  { label: 'HEX', type: 'function', detail: 'scalar', apply: 'HEX(${})' },
  { label: 'IFNULL', type: 'function', detail: 'scalar', apply: 'IFNULL(${})' },
  { label: 'IIF', type: 'function', detail: 'scalar', apply: 'IIF(${})' },
  { label: 'INSTR', type: 'function', detail: 'scalar', apply: 'INSTR(${})' },
  { label: 'LAST_INSERT_ROWID', type: 'function', detail: 'scalar' },
  { label: 'LENGTH', type: 'function', detail: 'scalar', apply: 'LENGTH(${})' },
  { label: 'LIKE', type: 'function', detail: 'scalar', apply: 'LIKE(${})' },
  { label: 'LIKELIHOOD', type: 'function', detail: 'scalar', apply: 'LIKELIHOOD(${})' },
  { label: 'LIKELY', type: 'function', detail: 'scalar', apply: 'LIKELY(${})' },
  { label: 'LOWER', type: 'function', detail: 'scalar', apply: 'LOWER(${})' },
  { label: 'LTRIM', type: 'function', detail: 'scalar', apply: 'LTRIM(${})' },
  { label: 'MAX', type: 'function', detail: 'scalar', apply: 'MAX(${})' },
  { label: 'MIN', type: 'function', detail: 'scalar', apply: 'MIN(${})' },
  { label: 'NULLIF', type: 'function', detail: 'scalar', apply: 'NULLIF(${})' },
  { label: 'PRINTF', type: 'function', detail: 'scalar', apply: 'PRINTF(${})' },
  { label: 'QUOTE', type: 'function', detail: 'scalar', apply: 'QUOTE(${})' },
  { label: 'RANDOM', type: 'function', detail: 'scalar' },
  { label: 'RANDOMBLOB', type: 'function', detail: 'scalar', apply: 'RANDOMBLOB(${})' },
  { label: 'REPLACE', type: 'function', detail: 'scalar', apply: 'REPLACE(${})' },
  { label: 'ROUND', type: 'function', detail: 'scalar', apply: 'ROUND(${})' },
  { label: 'RTRIM', type: 'function', detail: 'scalar', apply: 'RTRIM(${})' },
  { label: 'SUBSTR', type: 'function', detail: 'scalar', apply: 'SUBSTR(${})' },
  { label: 'SUBSTRING', type: 'function', detail: 'scalar', apply: 'SUBSTRING(${})' },
  { label: 'TOTAL_CHANGES', type: 'function', detail: 'scalar' },
  { label: 'TRIM', type: 'function', detail: 'scalar', apply: 'TRIM(${})' },
  { label: 'TYPEOF', type: 'function', detail: 'scalar', apply: 'TYPEOF(${})' },
  { label: 'UNICODE', type: 'function', detail: 'scalar', apply: 'UNICODE(${})' },
  { label: 'UNLIKELY', type: 'function', detail: 'scalar', apply: 'UNLIKELY(${})' },
  { label: 'UPPER', type: 'function', detail: 'scalar', apply: 'UPPER(${})' },
  { label: 'ZEROBLOB', type: 'function', detail: 'scalar', apply: 'ZEROBLOB(${})' },
  // Date/time functions
  { label: 'DATE', type: 'function', detail: 'date/time', apply: "DATE(${})" },
  { label: 'TIME', type: 'function', detail: 'date/time', apply: "TIME(${})" },
  { label: 'DATETIME', type: 'function', detail: 'date/time', apply: "DATETIME(${})" },
  { label: 'JULIANDAY', type: 'function', detail: 'date/time', apply: "JULIANDAY(${})" },
  { label: 'STRFTIME', type: 'function', detail: 'date/time', apply: "STRFTIME(${})" },
  { label: 'UNIXEPOCH', type: 'function', detail: 'date/time', apply: "UNIXEPOCH(${})" },
  // JSON functions
  { label: 'JSON', type: 'function', detail: 'json', apply: 'JSON(${})' },
  { label: 'JSON_ARRAY', type: 'function', detail: 'json', apply: 'JSON_ARRAY(${})' },
  { label: 'JSON_ARRAY_LENGTH', type: 'function', detail: 'json', apply: 'JSON_ARRAY_LENGTH(${})' },
  { label: 'JSON_EXTRACT', type: 'function', detail: 'json', apply: 'JSON_EXTRACT(${})' },
  { label: 'JSON_INSERT', type: 'function', detail: 'json', apply: 'JSON_INSERT(${})' },
  { label: 'JSON_OBJECT', type: 'function', detail: 'json', apply: 'JSON_OBJECT(${})' },
  { label: 'JSON_PATCH', type: 'function', detail: 'json', apply: 'JSON_PATCH(${})' },
  { label: 'JSON_REMOVE', type: 'function', detail: 'json', apply: 'JSON_REMOVE(${})' },
  { label: 'JSON_REPLACE', type: 'function', detail: 'json', apply: 'JSON_REPLACE(${})' },
  { label: 'JSON_SET', type: 'function', detail: 'json', apply: 'JSON_SET(${})' },
  { label: 'JSON_TYPE', type: 'function', detail: 'json', apply: 'JSON_TYPE(${})' },
  { label: 'JSON_VALID', type: 'function', detail: 'json', apply: 'JSON_VALID(${})' },
  { label: 'JSON_QUOTE', type: 'function', detail: 'json', apply: 'JSON_QUOTE(${})' },
];

export const sqlitePragmas: Completion[] = [
  'analysis_limit', 'application_id', 'auto_vacuum', 'automatic_index',
  'busy_timeout', 'cache_size', 'cache_spill', 'case_sensitive_like',
  'cell_size_check', 'checkpoint_fullfsync', 'collation_list', 'compile_options',
  'data_version', 'database_list', 'defer_foreign_keys', 'encoding',
  'foreign_key_check', 'foreign_key_list', 'foreign_keys', 'freelist_count',
  'fullfsync', 'function_list', 'hard_heap_limit', 'ignore_check_constraints',
  'incremental_vacuum', 'index_info', 'index_list', 'index_xinfo',
  'integrity_check', 'journal_mode', 'journal_size_limit', 'legacy_alter_table',
  'locking_mode', 'max_page_count', 'mmap_size', 'module_list', 'optimize',
  'page_count', 'page_size', 'pragma_list', 'query_only', 'quick_check',
  'read_uncommitted', 'recursive_triggers', 'reverse_unordered_selects',
  'schema_version', 'secure_delete', 'soft_heap_limit', 'synchronous',
  'table_info', 'table_list', 'table_xinfo', 'temp_store', 'threads',
  'trusted_schema', 'user_version', 'wal_autocheckpoint', 'wal_checkpoint',
  'writable_schema',
].map(p => ({ label: p, type: 'variable', detail: 'pragma', apply: p }));

export const sqliteTypes: Completion[] = [
  'INTEGER', 'TEXT', 'REAL', 'BLOB', 'NUMERIC', 'INT', 'TINYINT', 'SMALLINT',
  'MEDIUMINT', 'BIGINT', 'VARCHAR', 'CHARACTER', 'NCHAR', 'NVARCHAR', 'CLOB',
  'DOUBLE', 'FLOAT', 'BOOLEAN', 'DATE', 'DATETIME',
].map(t => ({ label: t, type: 'type', detail: 'data type' }));

export const sqliteSnippets: Completion[] = [
  {
    label: 'SELECT ... FROM',
    type: 'text',
    detail: 'snippet',
    apply: 'SELECT * FROM ',
  },
  {
    label: 'SELECT ... WHERE',
    type: 'text',
    detail: 'snippet',
    apply: 'SELECT * FROM  WHERE ',
  },
  {
    label: 'INSERT INTO ... VALUES',
    type: 'text',
    detail: 'snippet',
    apply: 'INSERT INTO  () VALUES ()',
  },
  {
    label: 'UPDATE ... SET',
    type: 'text',
    detail: 'snippet',
    apply: 'UPDATE  SET  WHERE ',
  },
  {
    label: 'DELETE FROM ... WHERE',
    type: 'text',
    detail: 'snippet',
    apply: 'DELETE FROM  WHERE ',
  },
  {
    label: 'CREATE TABLE',
    type: 'text',
    detail: 'snippet',
    apply: 'CREATE TABLE  (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  \n)',
  },
  {
    label: 'CREATE INDEX',
    type: 'text',
    detail: 'snippet',
    apply: 'CREATE INDEX  ON  ()',
  },
  {
    label: 'CREATE VIEW',
    type: 'text',
    detail: 'snippet',
    apply: 'CREATE VIEW  AS\nSELECT ',
  },
  {
    label: 'ALTER TABLE ... ADD COLUMN',
    type: 'text',
    detail: 'snippet',
    apply: 'ALTER TABLE  ADD COLUMN  TEXT',
  },
  {
    label: 'DROP TABLE IF EXISTS',
    type: 'text',
    detail: 'snippet',
    apply: 'DROP TABLE IF EXISTS ',
  },
  {
    label: 'CASE ... WHEN ... THEN',
    type: 'text',
    detail: 'snippet',
    apply: 'CASE  WHEN  THEN  ELSE  END',
  },
  {
    label: 'WITH ... AS (CTE)',
    type: 'text',
    detail: 'snippet',
    apply: 'WITH  AS (\n  SELECT \n)\nSELECT * FROM ',
  },
];
```

**Step 2: Commit**

```bash
git add webview/src/utils/sqlCompletions.ts
git commit -m "feat: add SQLite completion data (keywords, functions, pragmas, snippets)"
```

---

### Task 3: Add schema selector to Zustand store

**Files:**
- Modify: `webview/src/stores/databaseStore.ts`

**Step 1: Add a `getSchemaMap` function**

Add after the store definition (after line 80 in `databaseStore.ts`):

```typescript
/** Build schema map for CodeMirror SQL autocomplete: { tableName: [columnNames] } */
export function getSchemaMap(): Record<string, string[]> {
  const { tables } = useDatabaseStore.getState();
  const schema: Record<string, string[]> = {};
  for (const table of tables) {
    schema[table.name] = table.columns.map(c => c.name);
  }
  return schema;
}
```

**Step 2: Commit**

```bash
git add webview/src/stores/databaseStore.ts
git commit -m "feat: add getSchemaMap helper for CodeMirror SQL autocomplete"
```

---

### Task 4: Replace textarea with CodeMirror in SqlEditor

**Files:**
- Modify: `webview/src/components/SqlEditor.tsx`
- Modify: `webview/src/styles/sqleditor.css`

**Step 1: Rewrite SqlEditor.tsx**

Replace the entire content of `webview/src/components/SqlEditor.tsx` with:

```tsx
import { useState, useRef, useCallback, useEffect } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';
import { getSchemaMap } from '../stores/databaseStore';
import { sendMessage, generateRequestId } from '../hooks/useExtension';
import { EditorView, keymap, placeholder as cmPlaceholder } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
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
        sql({
          dialect: SQLite,
          schema: schemaMap,
          upperCaseKeywords: true,
        }),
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
      effects: EditorView.reconfigure.of([
        createEditorTheme(),
        history(),
        bracketMatching(),
        highlightSelectionMatches(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        sql({
          dialect: SQLite,
          schema: schemaMap,
          upperCaseKeywords: true,
        }),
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
      ]),
    });
  }, [tables, executeQuery]);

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
```

**Step 2: Update sqleditor.css**

Replace the `.sql-editor__textarea` rule in `webview/src/styles/sqleditor.css` with a `.sql-editor__cm` rule:

Remove line 3–8 (the `.sql-editor__textarea` rule) and add:

```css
.sql-editor__cm {
  min-height: 120px;
  max-height: 300px;
  overflow: auto;
}
.sql-editor__cm .cm-editor {
  height: 100%;
  outline: none;
}
.sql-editor__cm .cm-editor.cm-focused {
  outline: none;
}
```

**Step 3: Build webview and verify no compilation errors**

Run: `cd webview && npm run build`
Expected: Build succeeds with no errors

**Step 4: Commit**

```bash
git add webview/src/components/SqlEditor.tsx webview/src/styles/sqleditor.css
git commit -m "feat: replace textarea with CodeMirror 6 SQL editor with autocomplete"
```

---

### Task 5: Add BLOB IPC messages to shared types

**Files:**
- Modify: `src/shared/messages.ts`

**Step 1: Add new message types**

At the end of the `ExtensionMessage` union type (line 87), add:

```typescript
  | { type: 'blobData'; requestId: string; data: string; size: number; mimeType: string; column: string }
  | { type: 'blobSaved'; requestId: string }
```

At the end of the `WebviewMessage` union type (line 103), add:

```typescript
  | { type: 'getBlobData'; requestId: string; table: string; primaryKey: Record<string, unknown>; column: string }
  | { type: 'saveBlobToFile'; requestId: string; table: string; primaryKey: Record<string, unknown>; column: string; suggestedName: string }
```

**Step 2: Add `blobData` and `blobSaved` to the valid types set in `webview/src/hooks/useExtension.ts`**

Update line 15:

```typescript
const validTypes = new Set(['databaseOpened', 'tableData', 'queryResult', 'error', 'rowsUpdated', 'schemaUpdated', 'exportReady', 'blobData', 'blobSaved']);
```

**Step 3: Copy shared types to webview**

Run: `node -e "const fs=require('fs');fs.cpSync('src/shared','webview/src/shared',{recursive:true,force:true})"`

**Step 4: Commit**

```bash
git add src/shared/messages.ts webview/src/shared/messages.ts webview/src/hooks/useExtension.ts
git commit -m "feat: add BLOB IPC message types (getBlobData, saveBlobToFile, blobData, blobSaved)"
```

---

### Task 6: Add BLOB backend — query and MIME detection

**Files:**
- Modify: `src/database/query.ts`

**Step 1: Add `getBlobData` method and MIME detection to QueryExecutor**

Add to `QueryExecutor` class in `src/database/query.ts`, after `getColumnNames` method (line 91):

```typescript
  getBlobData(table: string, primaryKey: Record<string, unknown>, column: string): { data: Buffer; mimeType: string } {
    const db = this.conn.getDb();

    const pkEntries = Object.entries(primaryKey);
    const whereClause = pkEntries.map(([col]) => `${quoteId(col)} = ?`).join(' AND ');
    const params = pkEntries.map(([, val]) => val);

    const sqlStr = `SELECT ${quoteId(column)} FROM ${quoteId(table)} WHERE ${whereClause} LIMIT 1`;
    const row = db.prepare(sqlStr).get(...params) as Record<string, unknown> | undefined;

    if (!row) throw new Error('Row not found');
    const blob = row[column];
    if (!(blob instanceof Buffer)) throw new Error('Column is not a BLOB');

    return { data: blob, mimeType: detectMimeType(blob) };
  }
```

Add `detectMimeType` as a module-level function at the bottom of the file:

```typescript
function detectMimeType(buffer: Buffer): string {
  if (buffer.length < 4) return 'application/octet-stream';

  // PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) {
    return 'image/png';
  }
  // JPEG
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return 'image/jpeg';
  }
  // GIF
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
    return 'image/gif';
  }
  // WebP (RIFF....WEBP)
  if (buffer.length >= 12 && buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46 &&
      buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
    return 'image/webp';
  }
  // SVG (starts with < and contains <svg)
  const textStart = buffer.subarray(0, Math.min(buffer.length, 256)).toString('utf-8');
  if (textStart.trim().startsWith('<') && textStart.includes('<svg')) {
    return 'image/svg+xml';
  }
  // PDF
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return 'application/pdf';
  }

  // Try to detect text content
  try {
    const text = buffer.toString('utf-8');
    // Check if valid UTF-8 by looking for replacement characters
    if (!text.includes('\uFFFD')) {
      const trimmed = text.trim();
      if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'application/json';
      if (trimmed.startsWith('<?xml') || trimmed.startsWith('<')) return 'application/xml';
      return 'text/plain';
    }
  } catch { /* not text */ }

  return 'application/octet-stream';
}
```

**Step 2: Commit**

```bash
git add src/database/query.ts
git commit -m "feat: add getBlobData method with MIME type detection via magic bytes"
```

---

### Task 7: Handle BLOB messages in webviewProvider

**Files:**
- Modify: `src/providers/webviewProvider.ts`

**Step 1: Add getBlobData and saveBlobToFile handlers**

In `handleMessage` method, add two new cases before the `'refreshSchema'` case (before line 207):

```typescript
        case 'getBlobData': {
          const result = executor.getBlobData(message.table, message.primaryKey, message.column);
          this.postMessage(webview, {
            type: 'blobData',
            requestId: message.requestId,
            data: result.data.toString('base64'),
            size: result.data.length,
            mimeType: result.mimeType,
            column: message.column,
          });
          break;
        }
        case 'saveBlobToFile': {
          const blobResult = executor.getBlobData(message.table, message.primaryKey, message.column);
          const ext = mimeToExtension(blobResult.mimeType);
          const defaultUri = vscode.Uri.file(message.suggestedName + ext);
          const uri = await vscode.window.showSaveDialog({
            defaultUri,
            filters: { 'All Files': ['*'] },
          });
          if (uri) {
            await vscode.workspace.fs.writeFile(uri, blobResult.data);
            this.postMessage(webview, { type: 'blobSaved', requestId: message.requestId });
          }
          break;
        }
```

**Step 2: Make handleMessage async**

Change the method signature on line 95 from:

```typescript
  private handleMessage(
```

to:

```typescript
  private async handleMessage(
```

**Step 3: Add mimeToExtension helper**

Add at the bottom of the file, after `getNonce`:

```typescript
function mimeToExtension(mimeType: string): string {
  const map: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'application/pdf': '.pdf',
    'application/json': '.json',
    'application/xml': '.xml',
    'text/plain': '.txt',
  };
  return map[mimeType] || '.bin';
}
```

**Step 4: Update CSP to allow data: images**

On line 246, update the Content-Security-Policy meta tag. Add `img-src data:` to the policy:

Change:
```
content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource};"
```
To:
```
content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'; font-src ${webview.cspSource}; img-src data:;"
```

**Step 5: Build extension and verify**

Run: `npm run build:ext`
Expected: Build succeeds

**Step 6: Commit**

```bash
git add src/providers/webviewProvider.ts
git commit -m "feat: handle getBlobData/saveBlobToFile messages with MIME detection and CSP update"
```

---

### Task 8: Create BlobViewer modal component

**Files:**
- Create: `webview/src/components/BlobViewer.tsx`
- Create: `webview/src/styles/blobviewer.css`

**Step 1: Create BlobViewer component**

Create `webview/src/components/BlobViewer.tsx`:

```tsx
import { useState, useMemo, useCallback, useEffect } from 'react';
import { sendMessage, generateRequestId, useExtensionMessage } from '../hooks/useExtension';
import '../styles/blobviewer.css';

interface BlobViewerProps {
  table: string;
  primaryKey: Record<string, unknown>;
  column: string;
  onClose: () => void;
}

type Tab = 'preview' | 'hex' | 'info';

export function BlobViewer({ table, primaryKey, column, onClose }: BlobViewerProps) {
  const [tab, setTab] = useState<Tab>('preview');
  const [blobData, setBlobData] = useState<{ data: string; size: number; mimeType: string } | null>(null);
  const [hexSearch, setHexSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useState(() => generateRequestId())[0];

  useEffect(() => {
    sendMessage({ type: 'getBlobData', requestId: requestIdRef, table, primaryKey, column });
  }, [table, primaryKey, column, requestIdRef]);

  useExtensionMessage((message) => {
    if (message.type === 'blobData' && message.requestId === requestIdRef) {
      setBlobData({ data: message.data, size: message.size, mimeType: message.mimeType });
      setLoading(false);
    }
    if (message.type === 'error' && message.requestId === requestIdRef) {
      setError(message.message);
      setLoading(false);
    }
  });

  const bytes = useMemo(() => {
    if (!blobData) return new Uint8Array(0);
    const binary = atob(blobData.data);
    const arr = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
    return arr;
  }, [blobData]);

  const isImage = blobData?.mimeType.startsWith('image/') ?? false;
  const isText = blobData ? ['text/plain', 'application/json', 'application/xml'].includes(blobData.mimeType) : false;

  const textContent = useMemo(() => {
    if (!isText || bytes.length === 0) return '';
    const decoder = new TextDecoder('utf-8', { fatal: false });
    const text = decoder.decode(bytes);
    if (blobData?.mimeType === 'application/json') {
      try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; }
    }
    return text;
  }, [isText, bytes, blobData?.mimeType]);

  const handleSave = useCallback(() => {
    const suggestedName = `${table}_${column}`;
    sendMessage({ type: 'saveBlobToFile', requestId: generateRequestId(), table, primaryKey, column, suggestedName });
  }, [table, primaryKey, column]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const formatSize = (size: number): string => {
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="blob-viewer__overlay" onClick={onClose}>
      <div className="blob-viewer__modal" onClick={e => e.stopPropagation()}>
        <div className="blob-viewer__header">
          <span className="blob-viewer__title">BLOB: {column}</span>
          <div className="blob-viewer__tabs">
            <button className={`blob-viewer__tab ${tab === 'preview' ? 'blob-viewer__tab--active' : ''}`} onClick={() => setTab('preview')}>Preview</button>
            <button className={`blob-viewer__tab ${tab === 'hex' ? 'blob-viewer__tab--active' : ''}`} onClick={() => setTab('hex')}>Hex</button>
            <button className={`blob-viewer__tab ${tab === 'info' ? 'blob-viewer__tab--active' : ''}`} onClick={() => setTab('info')}>Info</button>
          </div>
          <div className="blob-viewer__header-spacer" />
          <button className="blob-viewer__save" onClick={handleSave} disabled={loading}>Save to file</button>
          <button className="blob-viewer__close" onClick={onClose}>x</button>
        </div>

        <div className="blob-viewer__body">
          {loading && <div className="blob-viewer__loading">Loading...</div>}
          {error && <div className="blob-viewer__error">{error}</div>}

          {!loading && !error && blobData && tab === 'preview' && (
            <div className="blob-viewer__preview">
              {isImage && (
                <img
                  className="blob-viewer__image"
                  src={`data:${blobData.mimeType};base64,${blobData.data}`}
                  alt={`BLOB from ${column}`}
                />
              )}
              {isText && (
                <pre className="blob-viewer__text">{textContent}</pre>
              )}
              {!isImage && !isText && (
                <div className="blob-viewer__no-preview">
                  No preview available for {blobData.mimeType}
                  <br />
                  Use the Hex tab to inspect raw bytes
                </div>
              )}
            </div>
          )}

          {!loading && !error && blobData && tab === 'hex' && (
            <HexDump bytes={bytes} search={hexSearch} onSearchChange={setHexSearch} />
          )}

          {!loading && !error && blobData && tab === 'info' && (
            <div className="blob-viewer__info">
              <table className="blob-viewer__info-table">
                <tbody>
                  <tr><td>Column</td><td>{column}</td></tr>
                  <tr><td>Table</td><td>{table}</td></tr>
                  <tr><td>Size</td><td>{formatSize(blobData.size)} ({blobData.size.toLocaleString()} bytes)</td></tr>
                  <tr><td>MIME Type</td><td>{blobData.mimeType}</td></tr>
                  {isText && <tr><td>Encoding</td><td>UTF-8</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function HexDump({ bytes, search, onSearchChange }: { bytes: Uint8Array; search: string; onSearchChange: (s: string) => void }) {
  const BYTES_PER_ROW = 16;
  const rows = Math.ceil(bytes.length / BYTES_PER_ROW);

  const searchBytes = useMemo(() => {
    if (!search) return null;
    // Try hex search first (e.g. "FF D8 FF")
    const hexClean = search.replace(/\s+/g, '');
    if (/^[0-9A-Fa-f]+$/.test(hexClean) && hexClean.length % 2 === 0) {
      const result = new Uint8Array(hexClean.length / 2);
      for (let i = 0; i < result.length; i++) {
        result[i] = parseInt(hexClean.substr(i * 2, 2), 16);
      }
      return result;
    }
    // Fall back to ASCII search
    const encoder = new TextEncoder();
    return encoder.encode(search);
  }, [search]);

  const matchPositions = useMemo(() => {
    if (!searchBytes || searchBytes.length === 0) return new Set<number>();
    const positions = new Set<number>();
    for (let i = 0; i <= bytes.length - searchBytes.length; i++) {
      let match = true;
      for (let j = 0; j < searchBytes.length; j++) {
        if (bytes[i + j] !== searchBytes[j]) { match = false; break; }
      }
      if (match) {
        for (let j = 0; j < searchBytes.length; j++) positions.add(i + j);
      }
    }
    return positions;
  }, [bytes, searchBytes]);

  return (
    <div className="blob-viewer__hex">
      <div className="blob-viewer__hex-search">
        <input
          type="text"
          placeholder="Search (hex or ASCII)..."
          value={search}
          onChange={e => onSearchChange(e.target.value)}
          className="blob-viewer__hex-search-input"
        />
        {search && <span className="blob-viewer__hex-match-count">{matchPositions.size > 0 ? `${matchPositions.size} bytes matched` : 'No matches'}</span>}
      </div>
      <div className="blob-viewer__hex-content">
        <pre className="blob-viewer__hex-pre">
          <span className="blob-viewer__hex-header">
            {'Offset    '}
            {Array.from({ length: BYTES_PER_ROW }, (_, i) => i.toString(16).toUpperCase().padStart(2, '0')).join(' ')}
            {'  ASCII\n'}
          </span>
          {Array.from({ length: rows }, (_, rowIdx) => {
            const offset = rowIdx * BYTES_PER_ROW;
            const rowBytes = bytes.subarray(offset, Math.min(offset + BYTES_PER_ROW, bytes.length));

            const offsetStr = offset.toString(16).toUpperCase().padStart(8, '0') + '  ';

            const hexParts: JSX.Element[] = [];
            const asciiParts: JSX.Element[] = [];

            for (let i = 0; i < BYTES_PER_ROW; i++) {
              if (i < rowBytes.length) {
                const byteIdx = offset + i;
                const isMatch = matchPositions.has(byteIdx);
                const hex = rowBytes[i].toString(16).toUpperCase().padStart(2, '0');
                const ascii = rowBytes[i] >= 32 && rowBytes[i] <= 126 ? String.fromCharCode(rowBytes[i]) : '.';

                hexParts.push(
                  <span key={`h${i}`} className={isMatch ? 'blob-viewer__hex-match' : ''}>
                    {hex}{i < BYTES_PER_ROW - 1 ? ' ' : ''}
                  </span>
                );
                asciiParts.push(
                  <span key={`a${i}`} className={isMatch ? 'blob-viewer__hex-match' : ''}>
                    {ascii}
                  </span>
                );
              } else {
                hexParts.push(<span key={`h${i}`}>{'   '}</span>);
                asciiParts.push(<span key={`a${i}`}>{' '}</span>);
              }
            }

            return (
              <span key={rowIdx}>
                <span className="blob-viewer__hex-offset">{offsetStr}</span>
                {hexParts}
                {'  '}
                <span className="blob-viewer__hex-ascii">{asciiParts}</span>
                {'\n'}
              </span>
            );
          })}
        </pre>
      </div>
    </div>
  );
}
```

**Step 2: Create blobviewer.css**

Create `webview/src/styles/blobviewer.css`:

```css
.blob-viewer__overlay {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0, 0, 0, 0.5);
  display: flex; align-items: center; justify-content: center;
}
.blob-viewer__modal {
  background: var(--vscode-editor-background);
  border: 1px solid var(--vscode-panel-border);
  border-radius: 6px;
  width: 80vw; max-width: 900px;
  height: 70vh; max-height: 600px;
  display: flex; flex-direction: column;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}
.blob-viewer__header {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--vscode-panel-border);
  background: var(--vscode-editorGroupHeader-tabsBackground);
  border-radius: 6px 6px 0 0;
}
.blob-viewer__title { font-weight: 600; white-space: nowrap; }
.blob-viewer__header-spacer { flex: 1; }
.blob-viewer__tabs { display: flex; gap: 2px; }
.blob-viewer__tab {
  background: none; border: none;
  color: var(--vscode-foreground); padding: 4px 12px;
  cursor: pointer; border-radius: 3px; font-size: 12px;
}
.blob-viewer__tab:hover { background: var(--vscode-toolbar-hoverBackground); }
.blob-viewer__tab--active {
  background: var(--vscode-button-background);
  color: var(--vscode-button-foreground);
}
.blob-viewer__save {
  background: var(--vscode-button-background);
  color: var(--vscode-button-foreground);
  border: none; padding: 4px 10px;
  border-radius: 3px; cursor: pointer; font-size: 12px;
}
.blob-viewer__save:hover { background: var(--vscode-button-hoverBackground); }
.blob-viewer__save:disabled { opacity: 0.5; cursor: default; }
.blob-viewer__close {
  background: none; border: none;
  color: var(--vscode-foreground);
  cursor: pointer; font-size: 16px; padding: 2px 6px;
  line-height: 1; border-radius: 3px;
}
.blob-viewer__close:hover { background: var(--vscode-toolbar-hoverBackground); }
.blob-viewer__body {
  flex: 1; min-height: 0; overflow: auto; padding: 12px;
}
.blob-viewer__loading, .blob-viewer__no-preview {
  display: flex; align-items: center; justify-content: center;
  height: 100%; opacity: 0.6; text-align: center; line-height: 1.6;
}
.blob-viewer__error {
  padding: 8px 12px;
  background: var(--vscode-inputValidation-errorBackground);
  color: var(--vscode-inputValidation-errorForeground);
  border-radius: 3px;
}
/* Preview tab */
.blob-viewer__preview { height: 100%; display: flex; align-items: center; justify-content: center; }
.blob-viewer__image {
  max-width: 100%; max-height: 100%;
  object-fit: contain;
  image-rendering: auto;
  border-radius: 3px;
}
.blob-viewer__text {
  width: 100%; height: 100%; margin: 0;
  overflow: auto; white-space: pre-wrap; word-break: break-all;
  font-family: var(--vscode-editor-font-family);
  font-size: var(--vscode-editor-font-size);
  background: var(--vscode-editor-background);
  color: var(--vscode-editor-foreground);
}
/* Hex tab */
.blob-viewer__hex { display: flex; flex-direction: column; height: 100%; }
.blob-viewer__hex-search {
  display: flex; align-items: center; gap: 8px;
  margin-bottom: 8px;
}
.blob-viewer__hex-search-input {
  background: var(--vscode-input-background);
  color: var(--vscode-input-foreground);
  border: 1px solid var(--vscode-input-border);
  padding: 4px 8px; border-radius: 3px;
  font-size: 12px; width: 250px;
  outline: none;
}
.blob-viewer__hex-search-input:focus { border-color: var(--vscode-focusBorder); }
.blob-viewer__hex-match-count { font-size: 11px; opacity: 0.6; }
.blob-viewer__hex-content { flex: 1; min-height: 0; overflow: auto; }
.blob-viewer__hex-pre {
  margin: 0; font-family: var(--vscode-editor-font-family);
  font-size: 12px; line-height: 1.5; white-space: pre;
}
.blob-viewer__hex-header { opacity: 0.4; font-weight: 600; }
.blob-viewer__hex-offset { color: var(--vscode-editorLineNumber-foreground); }
.blob-viewer__hex-ascii { opacity: 0.7; }
.blob-viewer__hex-match {
  background: var(--vscode-editor-findMatchHighlightBackground, rgba(255, 200, 0, 0.3));
  border-radius: 2px;
}
/* Info tab */
.blob-viewer__info { padding: 12px; }
.blob-viewer__info-table { border-collapse: collapse; }
.blob-viewer__info-table td {
  padding: 6px 16px 6px 0;
  border-bottom: 1px solid var(--vscode-panel-border);
  font-size: 13px;
}
.blob-viewer__info-table td:first-child {
  font-weight: 600; opacity: 0.7; white-space: nowrap;
}
```

**Step 3: Build webview and verify**

Run: `cd webview && npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add webview/src/components/BlobViewer.tsx webview/src/styles/blobviewer.css
git commit -m "feat: add BlobViewer modal component with preview, hex dump, and info tabs"
```

---

### Task 9: Wire BlobViewer into DataGrid

**Files:**
- Modify: `webview/src/components/DataGrid.tsx`

**Step 1: Add BlobViewer state and import**

At the top of `DataGrid.tsx`, add the import:

```typescript
import { BlobViewer } from './BlobViewer';
```

Inside the `DataGrid` component, add state for blob viewer (after the existing state declarations around line 39):

```typescript
const [blobView, setBlobView] = useState<{ table: string; primaryKey: Record<string, unknown>; column: string } | null>(null);
```

**Step 2: Update renderCell to make BLOB clickable**

Replace the `renderCell` function (lines 280-286) with:

```typescript
  const renderCell = (value: unknown, rowIndex: number, column: string) => {
    if (value === null) return <span className="datagrid__null">NULL</span>;
    if (value instanceof ArrayBuffer || (typeof value === 'object' && value !== null && 'type' in (value as any) && (value as any).type === 'Buffer')) {
      const handleBlobClick = () => {
        if (!tableData || !selectedTable) return;
        const row = tableData.rows[rowIndex] as Record<string, unknown>;
        const pk: Record<string, unknown> = {};
        for (const pkCol of pkColumns) pk[pkCol] = row[pkCol];
        // Fallback to rowid if no PK
        if (pkColumns.length === 0) pk['rowid'] = rowIndex;
        setBlobView({ table: selectedTable, primaryKey: pk, column });
      };
      return <span className="datagrid__blob datagrid__blob--clickable" onClick={handleBlobClick}>[BLOB]</span>;
    }
    return String(value);
  };
```

**Step 3: Update renderCell call sites**

The `renderCell` call on line 389 needs to pass `rowIdx` and `col`:

Change: `renderCell(cellValue)`
To: `renderCell(cellValue, rowIdx, col)`

**Step 4: Add BlobViewer modal render**

At the end of the component's return, just before the closing `</div>` of the datagrid (before line 443), add:

```tsx
      {blobView && (
        <BlobViewer
          table={blobView.table}
          primaryKey={blobView.primaryKey}
          column={blobView.column}
          onClose={() => setBlobView(null)}
        />
      )}
```

**Step 5: Add clickable BLOB CSS**

In `webview/src/styles/datagrid.css`, update the `.datagrid__blob` rule (line 138) to add:

```css
.datagrid__blob--clickable {
  cursor: pointer;
  text-decoration: underline;
  text-decoration-style: dotted;
}
.datagrid__blob--clickable:hover {
  color: var(--vscode-textLink-foreground, #3794ff);
}
```

**Step 6: Build and verify**

Run: `cd webview && npm run build`
Expected: Build succeeds

**Step 7: Commit**

```bash
git add webview/src/components/DataGrid.tsx webview/src/styles/datagrid.css
git commit -m "feat: wire BlobViewer into DataGrid with clickable BLOB cells"
```

---

### Task 10: Wire BlobViewer into SqlEditor query results

**Files:**
- Modify: `webview/src/components/SqlEditor.tsx`

**Step 1: Add BlobViewer to SQL query results**

This is trickier because query results don't have a specific table/PK. Instead, we'll show a lightweight blob viewer using the raw data from the query result.

In `SqlEditor.tsx`, add the BlobViewer import and state:

```typescript
import { BlobViewer } from './BlobViewer';
```

Add state for blob view:

```typescript
const [blobView, setBlobView] = useState<{ table: string; primaryKey: Record<string, unknown>; column: string } | null>(null);
```

In the query results rendering section, update the BLOB cell rendering (around the inline function that checks for BLOB values) to make BLOBs clickable. Since query results come from arbitrary SQL (may not have a table/PK), we show the hex data inline for now — clicking won't work without table context. For simplicity, display BLOBs as non-clickable in query results — this matches the current behavior and avoids complexity. The BlobViewer is primarily for DataGrid where we have table/PK context.

No changes needed — BLOB display in SqlEditor query results stays as `[BLOB]` text. The BlobViewer feature works in DataGrid where table/PK context is available.

**Step 2: Commit**

No commit needed for this task — no changes made.

---

### Task 11: Full build and manual verification

**Step 1: Clean build everything**

Run:
```bash
npm run build
```
Expected: Both extension and webview build successfully with no errors

**Step 2: Manual test checklist**

Open VS Code with the extension, open a SQLite database:

1. **SQL Autocomplete:**
   - [ ] Type `SEL` in SQL editor → see `SELECT` in autocomplete dropdown
   - [ ] Type `SELECT * FROM ` → see table names from current database
   - [ ] Type `PRAGMA ` → see pragma names
   - [ ] Type `COU` → see `COUNT` function
   - [ ] Press Ctrl+Enter → query executes
   - [ ] History dropdown works — selecting fills the CodeMirror editor
   - [ ] Syntax highlighting is visible
   - [ ] Editor theme matches VS Code dark/light theme

2. **BLOB Viewer:**
   - [ ] Click `[BLOB]` in DataGrid → modal opens
   - [ ] If BLOB is an image → Preview tab shows the image
   - [ ] If BLOB is text/JSON → Preview tab shows formatted text
   - [ ] Hex tab shows hex dump with offset/hex/ASCII columns
   - [ ] Hex search works (search by hex bytes or ASCII text)
   - [ ] Info tab shows size, MIME type, column name
   - [ ] "Save to file" → VS Code save dialog opens
   - [ ] Press Escape or click overlay → modal closes

**Step 3: Final commit**

```bash
git add -A
git commit -m "feat: SQL autocomplete with CodeMirror 6 and universal BLOB viewer"
```
