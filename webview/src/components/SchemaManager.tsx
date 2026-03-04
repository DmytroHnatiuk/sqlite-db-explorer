import { useState } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';
import { sendMessage, generateRequestId } from '../hooks/useExtension';
import type { TableDefinition } from '../shared/messages';
import '../styles/schema.css';

const SQL_TYPES = ['INTEGER', 'TEXT', 'REAL', 'BLOB', 'NUMERIC'];

interface ColumnDef {
  name: string;
  type: string;
  primaryKey: boolean;
  autoIncrement: boolean;
  notNull: boolean;
  unique: boolean;
  defaultValue: string;
}

function emptyColumn(): ColumnDef {
  return { name: '', type: 'TEXT', primaryKey: false, autoIncrement: false, notNull: false, unique: false, defaultValue: '' };
}

export function SchemaManager() {
  const tables = useDatabaseStore(s => s.tables);
  const indexes = useDatabaseStore(s => s.indexes);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newColumns, setNewColumns] = useState<ColumnDef[]>([emptyColumn()]);

  const tableItems = tables.filter(t => t.type === 'table');
  const viewItems = tables.filter(t => t.type === 'view');

  const handleDropTable = (name: string) => {
    if (confirm(`Drop table "${name}"? This cannot be undone.`)) {
      sendMessage({ type: 'dropTable', requestId: generateRequestId(), table: name });
    }
  };

  const handleCreateTable = () => {
    if (!newTableName.trim()) return;
    const validColumns = newColumns.filter(c => c.name.trim());
    if (validColumns.length === 0) return;

    const definition: TableDefinition = {
      name: newTableName.trim(),
      columns: validColumns.map(c => ({
        name: c.name.trim(),
        type: c.type,
        primaryKey: c.primaryKey,
        autoIncrement: c.autoIncrement,
        notNull: c.notNull,
        unique: c.unique,
        defaultValue: c.defaultValue || null,
        foreignKey: null,
      })),
    };

    sendMessage({ type: 'createTable', requestId: generateRequestId(), definition });
    setShowCreateDialog(false);
    setNewTableName('');
    setNewColumns([emptyColumn()]);
  };

  const updateColumn = (index: number, field: keyof ColumnDef, value: any) => {
    setNewColumns(prev => prev.map((col, i) => i === index ? { ...col, [field]: value } : col));
  };

  const addColumn = () => setNewColumns(prev => [...prev, emptyColumn()]);
  const removeColumn = (index: number) => setNewColumns(prev => prev.filter((_, i) => i !== index));

  return (
    <div className="schema">
      <div className="schema__header">
        <span className="schema__title">Schema</span>
        <button className="schema__btn" onClick={() => setShowCreateDialog(true)}>+ New Table</button>
      </div>

      {tableItems.map(table => (
        <div key={table.name} className="schema__table-info">
          <div className="schema__table-header">
            <span>{table.name} ({table.rowCount} rows)</span>
            <button className="schema__btn schema__btn--danger" onClick={() => handleDropTable(table.name)}>Drop</button>
          </div>
          <table className="schema__columns">
            <thead>
              <tr>
                <th>Column</th>
                <th>Type</th>
                <th>Constraints</th>
                <th>Default</th>
              </tr>
            </thead>
            <tbody>
              {table.columns.map(col => (
                <tr key={col.name}>
                  <td>{col.name}</td>
                  <td>{col.type}</td>
                  <td>
                    {col.pk && <span className="schema__badge schema__badge--pk">PK</span>}
                    {col.notnull && <span className="schema__badge schema__badge--nn">NOT NULL</span>}
                  </td>
                  <td>{col.defaultValue ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {viewItems.length > 0 && (
        <>
          <div className="schema__header" style={{ marginTop: 8 }}>
            <span className="schema__title">Views</span>
          </div>
          {viewItems.map(view => (
            <div key={view.name} className="schema__table-info">
              <div className="schema__table-header">
                <span>{view.name}</span>
              </div>
              <table className="schema__columns">
                <thead><tr><th>Column</th><th>Type</th></tr></thead>
                <tbody>
                  {view.columns.map(col => (
                    <tr key={col.name}><td>{col.name}</td><td>{col.type}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </>
      )}

      {indexes.length > 0 && (
        <>
          <div className="schema__header" style={{ marginTop: 8 }}>
            <span className="schema__title">Indexes</span>
          </div>
          {indexes.map(idx => (
            <div key={idx.name} className="schema__table-info">
              <div className="schema__table-header">
                <span>{idx.name} on {idx.tableName} ({idx.columns.join(', ')}){idx.unique ? ' UNIQUE' : ''}</span>
              </div>
            </div>
          ))}
        </>
      )}

      {showCreateDialog && (
        <div className="schema__dialog" onClick={() => setShowCreateDialog(false)}>
          <div className="schema__dialog-content" onClick={e => e.stopPropagation()}>
            <div className="schema__dialog-title">Create New Table</div>

            <div className="schema__form-row">
              <label>Table name:</label>
              <input className="schema__input schema__input--wide" value={newTableName} onChange={e => setNewTableName(e.target.value)} placeholder="table_name" />
            </div>

            <div style={{ marginTop: 12, marginBottom: 8, fontWeight: 600 }}>Columns</div>

            {newColumns.map((col, i) => (
              <div key={i} className="schema__form-row">
                <input className="schema__input" style={{ width: 120 }} value={col.name} onChange={e => updateColumn(i, 'name', e.target.value)} placeholder="column_name" />
                <select className="schema__select" value={col.type} onChange={e => updateColumn(i, 'type', e.target.value)}>
                  {SQL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <label><input type="checkbox" className="schema__checkbox" checked={col.primaryKey} onChange={e => updateColumn(i, 'primaryKey', e.target.checked)} />PK</label>
                <label><input type="checkbox" className="schema__checkbox" checked={col.notNull} onChange={e => updateColumn(i, 'notNull', e.target.checked)} />NN</label>
                <label><input type="checkbox" className="schema__checkbox" checked={col.unique} onChange={e => updateColumn(i, 'unique', e.target.checked)} />UQ</label>
                <input className="schema__input" style={{ width: 80 }} value={col.defaultValue} onChange={e => updateColumn(i, 'defaultValue', e.target.value)} placeholder="default" />
                {newColumns.length > 1 && <button className="schema__btn schema__btn--danger" onClick={() => removeColumn(i)}>x</button>}
              </div>
            ))}

            <button className="schema__btn" onClick={addColumn} style={{ marginTop: 8 }}>+ Add Column</button>

            <div className="schema__dialog-actions">
              <button className="schema__btn" onClick={() => setShowCreateDialog(false)} style={{ background: 'transparent', color: 'var(--vscode-foreground)', border: '1px solid var(--vscode-panel-border)' }}>Cancel</button>
              <button className="schema__btn" onClick={handleCreateTable}>Create Table</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
