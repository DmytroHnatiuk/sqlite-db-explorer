import { useState, useRef } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';
import { sendMessage, generateRequestId } from '../hooks/useExtension';
import '../styles/sqleditor.css';

export function SqlEditor() {
  const [sql, setSql] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const queryResults = useDatabaseStore(s => s.queryResults);
  const loading = useDatabaseStore(s => s.loading);
  const setLoading = useDatabaseStore(s => s.setLoading);
  const error = useDatabaseStore(s => s.error);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const executeQuery = () => {
    const trimmed = sql.trim();
    if (!trimmed) return;
    setLoading(true);
    sendMessage({ type: 'executeQuery', requestId: generateRequestId(), sql: trimmed });
    setHistory(prev => [trimmed, ...prev.filter(h => h !== trimmed)].slice(0, 50));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      executeQuery();
    }
  };

  return (
    <div className="sql-editor">
      <div className="sql-editor__input">
        <textarea
          ref={textareaRef}
          className="sql-editor__textarea"
          value={sql}
          onChange={e => setSql(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter SQL query... (Ctrl+Enter to execute)"
          spellCheck={false}
        />
        <div className="sql-editor__actions">
          <button className="toolbar__btn toolbar__btn--active" onClick={executeQuery} disabled={loading}>
            {loading ? 'Running...' : 'Execute (Ctrl+Enter)'}
          </button>
          {history.length > 0 && (
            <select
              className="datagrid__page-size"
              onChange={e => setSql(e.target.value)}
              value=""
            >
              <option value="" disabled>History...</option>
              {history.map((h, i) => (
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
                      <td key={col}>{(row as Record<string, unknown>)[col] === null ? <span className="datagrid__null">NULL</span> : String((row as Record<string, unknown>)[col])}</td>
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
