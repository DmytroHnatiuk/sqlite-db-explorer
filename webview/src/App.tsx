import { Toolbar } from './components/Toolbar';
import { Sidebar } from './components/Sidebar';
import { DataGrid } from './components/DataGrid';
import { SqlEditor } from './components/SqlEditor';
import { SchemaManager } from './components/SchemaManager';
import { ERDiagram } from './components/ERDiagram';
import { useDatabaseStore } from './stores/databaseStore';
import { useExtensionMessage } from './hooks/useExtension';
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
    }
  });

  return (
    <div className="app">
      <Toolbar />
      <div className="main">
        <Sidebar />
        <div className="content">
          {viewMode === 'data' && !selectedTable && (
            <div className="content__empty">Select a table from the sidebar</div>
          )}
          {viewMode === 'data' && selectedTable && <DataGrid />}
          {viewMode === 'sql' && <SqlEditor />}
          {viewMode === 'schema' && <SchemaManager />}
          {viewMode === 'er-diagram' && <ERDiagram />}
        </div>
      </div>
    </div>
  );
}
