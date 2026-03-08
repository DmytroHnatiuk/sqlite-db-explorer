import { useDatabaseStore, ViewMode } from '../stores/databaseStore';

const viewModes: { mode: ViewMode; label: string }[] = [
  { mode: 'data', label: 'Data' },
  { mode: 'sql', label: 'SQL' },
  { mode: 'schema', label: 'Schema' },
  { mode: 'er-diagram', label: 'ER Diagram' },
];

export function Toolbar() {
  const dbPath = useDatabaseStore(s => s.dbPath);
  const viewMode = useDatabaseStore(s => s.viewMode);
  const setViewMode = useDatabaseStore(s => s.setViewMode);
  const dbName = dbPath ? dbPath.split(/[/\\]/).pop() : 'No database';

  return (
    <div className="toolbar">
      <span className="toolbar__title">{dbName}</span>
      {viewModes.map(({ mode, label }) => (
        <button
          key={mode}
          className={`toolbar__btn ${viewMode === mode ? 'toolbar__btn--active' : ''}`}
          onClick={() => setViewMode(mode)}
          aria-pressed={viewMode === mode}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
