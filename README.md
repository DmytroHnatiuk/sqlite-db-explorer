# SQLite DB Explorer

Professional SQLite database viewer and editor for VS Code.

## Features

- **Data Grid** — Browse table data with sorting, filtering, and pagination. Inline cell editing, add/delete rows with batch save.
- **SQL Editor** — Write and execute raw SQL queries with syntax highlighting.
- **Schema Manager** — View tables, views, indexes, foreign keys, and constraints. Create/drop tables, views, and indexes.
- **ER Diagram** — Interactive entity-relationship diagram with auto-layout, foreign key visualization, and draggable nodes.
- **Sidebar** — Navigate tables, views, and indexes at a glance.

## Supported Files

Opens automatically for:

- `.db`
- `.sqlite`
- `.sqlite3`
- `.s3db`

Or use the command palette: **SQLite: Open Database**

## Getting Started

1. Install the extension
2. Open any `.db` / `.sqlite` / `.sqlite3` / `.s3db` file
3. Use the toolbar to switch between Data, SQL, Schema, and ER Diagram views

## Data Editing

- **Edit cells** — Double-click a cell to edit inline. Changed cells are highlighted.
- **Add rows** — Click "+ Add Row" in the toolbar.
- **Delete rows** — Select rows with checkboxes, then click "Delete".
- **Save/Discard** — Batch commit or revert all pending changes.

> Editing requires a primary key on the table. Views are read-only.

## Development

```bash
# Install dependencies
npm install

# Build extension + webview
npm run build

# Watch mode (run in separate terminals)
npm run watch:ext
npm run watch:webview

# Run tests
npm test
```

## Tech Stack

- **Extension host:** TypeScript, [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- **Webview:** React, Zustand, Vite
- **ER Diagram:** [React Flow](https://reactflow.dev/), dagre (auto-layout)

## License

MIT
