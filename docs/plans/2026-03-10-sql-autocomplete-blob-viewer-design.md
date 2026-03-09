# SQL Autocomplete & BLOB Viewer — Design

## SQL Autocomplete

### Approach
Replace the plain textarea in SqlEditor with CodeMirror 6 using `@codemirror/lang-sql` for syntax highlighting and autocomplete. Combine the built-in `schema` parameter (for table/column completion) with a custom `CompletionSource` for SQLite functions, PRAGMAs, snippets, and data types.

### New Dependencies (webview)
- `codemirror`, `@codemirror/lang-sql`, `@codemirror/autocomplete`
- `@codemirror/view`, `@codemirror/state`, `@codemirror/commands`
- `@codemirror/language`, `@codemirror/search`

### Changes

**`SqlEditor.tsx`** — Replace textarea with CodeMirror editor instance:
- SQL language mode with schema-aware completions
- Ctrl+Enter keybinding for query execution
- Query history integration
- Theme matching VS Code dark/light via CSS custom properties

**`databaseStore.ts`** — Add getter that builds schema map `{tableName: [columnNames]}` from existing schema data for CodeMirror's SQL dialect config.

**New file `webview/src/utils/sqlCompletions.ts`** — Custom CompletionSource providing:
- SQLite functions (~50: COUNT, MAX, MIN, AVG, SUBSTR, COALESCE, IFNULL, etc.)
- PRAGMA statements (~20: journal_mode, table_info, foreign_keys, etc.)
- Snippet templates (INSERT INTO...VALUES, CREATE TABLE, ALTER TABLE, etc.)
- Data types (INTEGER, TEXT, REAL, BLOB, NUMERIC)

### Completion Levels
1. Built-in `schema` parameter handles table and column name completion automatically
2. Custom source adds SQLite-specific functions, PRAGMAs, templates, types
3. Context-aware: after FROM → tables, after SELECT/WHERE → columns, after PRAGMA → pragma names

---

## BLOB Viewer

### Approach
Modal component with auto-detection of content type. Backend detects MIME type via magic bytes and sends blob as base64. Frontend shows modal with three tabs.

### New IPC Messages

**Webview → Extension:**
- `getBlobData` — request blob by table/rowid/column

**Extension → Webview:**
- `blobData` — response with base64 data, size, MIME type

### Backend Changes

**`query.ts`** — New method `getBlobData()` returning BLOB as Buffer.

**`messages.ts`** — New message types for getBlobData/blobData.

**`webviewProvider.ts`** — Handle `getBlobData` message.

### Frontend Changes

**New component `BlobViewer.tsx`** — Modal with 3 tabs:
- **Preview** — images (img tag with data: URL for PNG/JPEG/GIF/WebP/SVG) or text (pre tag with JSON/XML formatting, UTF-8 decode)
- **Hex** — hex dump (offset | hex bytes | ASCII), 16 bytes per row, search (Ctrl+F)
- **Info** — file size, MIME type, encoding (if text)
- **Save to file** button — sends message to backend for VS Code save dialog

**`DataGrid.tsx`** — `[BLOB]` becomes clickable, opens BlobViewer modal.

**`SqlEditor.tsx`** — Query results also get clickable `[BLOB]` links.

### MIME Detection
Backend uses magic bytes to detect type:
- Images: PNG (89504E47), JPEG (FFD8FF), GIF (474946), WebP (52494646...57454250), SVG (3C737667 or XML with svg)
- Text: attempt UTF-8 decode, check for JSON/XML patterns
- Fallback: application/octet-stream

### Save to File
- Backend receives `saveBlobToFile` message
- Opens VS Code save dialog with suggested extension based on MIME type
- Writes raw buffer to selected path
