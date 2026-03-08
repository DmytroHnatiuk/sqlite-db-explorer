import { useState, useMemo } from 'react';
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
  const foreignKeys = useDatabaseStore(s => s.foreignKeys);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTableName, setNewTableName] = useState('');
  const [newColumns, setNewColumns] = useState<ColumnDef[]>([emptyColumn()]);

  const tableItems = tables.filter(t => t.type === 'table');
  const viewItems = tables.filter(t => t.type === 'view');

  // Build a set of unique columns from indexes for badge display
  const uniqueColumns = useMemo(() => {
    const set = new Set<string>();
    for (const idx of indexes) {
      if (idx.unique && idx.columns.length === 1) {
        set.add(`${idx.tableName}.${idx.columns[0]}`);
      }
    }
    return set;
  }, [indexes]);

  // Group foreign keys by source table
  const fksByTable = useMemo(() => {
    const map = new Map<string, typeof foreignKeys>();
    for (const fk of foreignKeys) {
      const list = map.get(fk.fromTable) ?? [];
      list.push(fk);
      map.set(fk.fromTable, list);
    }
    return map;
  }, [foreignKeys]);

  const handleDropTable = (name: string) => {
    if (confirm(`Drop table "${name}"? This cannot be undone.`)) {
      sendMessage({ type: 'dropTable', requestId: generateRequestId(), table: name });
    }
  };

  const handleDropView = (name: string) => {
    if (confirm(`Drop view "${name}"? This cannot be undone.`)) {
      sendMessage({ type: 'dropView', requestId: generateRequestId(), name });
    }
  };

  const handleDropIndex = (name: string) => {
    if (confirm(`Drop index "${name}"? This cannot be undone.`)) {
      sendMessage({ type: 'dropIndex', requestId: generateRequestId(), name });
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

  if (tableItems.length === 0 && viewItems.length === 0) {
    return (
      <div className="schema">
        <div className="schema__header">
          <span className="schema__title">Schema</span>
          <button className="schema__btn" onClick={() => setShowCreateDialog(true)}>+ New Table</button>
        </div>
        <div className="schema__empty">No tables or views found in this database.</div>
      </div>
    );
  }

  return (
    <div className="schema">
      <div className="schema__header">
        <span className="schema__title">Tables</span>
        <span className="schema__count">{tableItems.length}</span>
        <button className="schema__btn" onClick={() => setShowCreateDialog(true)}>+ New Table</button>
      </div>

      {tableItems.map(table => {
        const tableFks = fksByTable.get(table.name) ?? [];
        return (
          <div key={table.name} className="schema__card">
            <div className="schema__card-header">
              <span className="schema__card-name">{table.name}</span>
              <span className="schema__card-meta">{table.rowCount} rows · {table.columns.length} columns</span>
              <button className="schema__btn schema__btn--danger" onClick={() => handleDropTable(table.name)}>Drop</button>
            </div>
            <div className="schema__card-body">
              <div className="schema__row schema__row--header" role="row">
                <span className="schema__cell schema__cell--name" role="columnheader">Column</span>
                <span className="schema__cell schema__cell--type" role="columnheader">Type</span>
                <span className="schema__cell schema__cell--constraints" role="columnheader">Constraints</span>
                <span className="schema__cell schema__cell--default" role="columnheader">Default</span>
              </div>
              {table.columns.map(col => (
                <div key={col.name} className="schema__row">
                  <span className="schema__cell schema__cell--name">{col.name}</span>
                  <span className="schema__cell schema__cell--type"><code>{col.type}</code></span>
                  <span className="schema__cell schema__cell--constraints">
                    {col.pk && <span className="schema__badge schema__badge--pk">PK</span>}
                    {col.notnull && <span className="schema__badge schema__badge--nn">NOT NULL</span>}
                    {uniqueColumns.has(`${table.name}.${col.name}`) && <span className="schema__badge schema__badge--uq">UNIQUE</span>}
                    {tableFks.some(fk => fk.fromColumn === col.name) && <span className="schema__badge schema__badge--fk">FK</span>}
                  </span>
                  <span className="schema__cell schema__cell--default">{col.defaultValue ?? ''}</span>
                </div>
              ))}
            </div>
            {tableFks.length > 0 && (
              <div className="schema__fk-section">
                <div className="schema__fk-title">Foreign Keys</div>
                {tableFks.map((fk, i) => (
                  <div key={i} className="schema__fk-item">
                    {fk.fromColumn} → {fk.toTable}.{fk.toColumn}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {viewItems.length > 0 && (
        <>
          <div className="schema__header schema__header--section">
            <span className="schema__title">Views</span>
            <span className="schema__count">{viewItems.length}</span>
          </div>
          {viewItems.map(view => (
            <div key={view.name} className="schema__card">
              <div className="schema__card-header">
                <span className="schema__card-name">{view.name}</span>
                <span className="schema__card-meta">{view.columns.length} columns</span>
                <button className="schema__btn schema__btn--danger" onClick={() => handleDropView(view.name)}>Drop</button>
              </div>
              <div className="schema__card-body">
                <div className="schema__row schema__row--header">
                  <span className="schema__cell schema__cell--name">Column</span>
                  <span className="schema__cell schema__cell--type">Type</span>
                </div>
                {view.columns.map(col => (
                  <div key={col.name} className="schema__row">
                    <span className="schema__cell schema__cell--name">{col.name}</span>
                    <span className="schema__cell schema__cell--type"><code>{col.type}</code></span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      {indexes.length > 0 && (
        <>
          <div className="schema__header schema__header--section">
            <span className="schema__title">Indexes</span>
            <span className="schema__count">{indexes.length}</span>
          </div>
          {indexes.map(idx => (
            <div key={idx.name} className="schema__card">
              <div className="schema__card-header">
                <span className="schema__card-name">
                  {idx.name}
                  {idx.unique && <span className="schema__badge schema__badge--uq" style={{ marginLeft: 8 }}>UNIQUE</span>}
                </span>
                <span className="schema__card-meta">on {idx.tableName} ({idx.columns.join(', ')})</span>
                <button className="schema__btn schema__btn--danger" onClick={() => handleDropIndex(idx.name)}>Drop</button>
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
