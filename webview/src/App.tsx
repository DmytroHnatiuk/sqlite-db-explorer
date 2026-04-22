import { lazy, Suspense, useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { DataGrid } from './components/DataGrid';
import { SchemaManager } from './components/SchemaManager';
import { ERDiagram } from './components/ERDiagram';

const SqlEditor = lazy(() => import('./components/SqlEditor').then(m => ({ default: m.SqlEditor })));
import { useDatabaseStore } from './stores/databaseStore';
import { useExtensionMessage, sendMessage } from './hooks/useExtension';
import './styles/app.css';

export function App() {
  const setDatabase = useDatabaseStore(s => s.setDatabase);
  const setTableData = useDatabaseStore(s => s.setTableData);
  const setQueryResults = useDatabaseStore(s => s.setQueryResults);
  const setError = useDatabaseStore(s => s.setError);
  const viewMode = useDatabaseStore(s => s.viewMode);
  const selectedTable = useDatabaseStore(s => s.selectedTable);

  useExtensionMessage((message) => {
    switch (message.type) {
      case 'databaseOpened':
        setDatabase(message.dbPath, message.tables, message.indexes, message.foreignKeys);
        break;
      case 'tableData':
        setTableData(message.data, message.page, message.pageSize);
        break;
      case 'queryResult':
        setQueryResults(message.data);
        break;
      case 'error':
        setError(message.message);
        break;
      case 'rowsUpdated':
        setError(null);
        break;
    }
  });

  useEffect(() => {
    sendMessage({ type: 'webviewReady' });
  }, []);

  const error = useDatabaseStore(s => s.error);
  const dbPath = useDatabaseStore(s => s.dbPath);

  return (
    <ErrorBoundary>
    <div className="app">
      <Toolbar />
      {error && !dbPath && (
        <div className="app__error">{error}</div>
      )}
      <div className="main">
        <Sidebar />
        <div className="content">
          {error && dbPath && (
            <div className="content__error">{error}</div>
          )}
          {viewMode === 'data' && !selectedTable && (
            <div className="content__empty">Select a table from the sidebar</div>
          )}
          {viewMode === 'data' && selectedTable && <DataGrid />}
          {viewMode === 'sql' && (
            <Suspense fallback={<div className="content__empty">Loading SQL editor…</div>}>
              <SqlEditor />
            </Suspense>
          )}
          {viewMode === 'schema' && <SchemaManager />}
          {viewMode === 'er-diagram' && <ERDiagram />}
        </div>
      </div>
    </div>
    </ErrorBoundary>
  );
}
