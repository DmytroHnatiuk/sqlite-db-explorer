import { useEffect, useCallback, useState, useRef, useMemo } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';
import { sendMessage, generateRequestId, useExtensionMessage } from '../hooks/useExtension';
import type { RowChange } from '../shared/messages';
import { BlobViewer } from './BlobViewer';
import '../styles/datagrid.css';

interface CellEdit {
  rowIndex: number;
  column: string;
  value: unknown;
}

interface NewRow {
  id: number;
  data: Record<string, unknown>;
}

let newRowCounter = 0;

export function DataGrid() {
  const selectedTable = useDatabaseStore(s => s.selectedTable);
  const tables = useDatabaseStore(s => s.tables);
  const tableData = useDatabaseStore(s => s.tableData);
  const currentPage = useDatabaseStore(s => s.currentPage);
  const pageSize = useDatabaseStore(s => s.pageSize);
  const sort = useDatabaseStore(s => s.sort);
  const filters = useDatabaseStore(s => s.filters);
  const loading = useDatabaseStore(s => s.loading);
  const setLoading = useDatabaseStore(s => s.setLoading);
  const setSort = useDatabaseStore(s => s.setSort);
  const setPage = useDatabaseStore(s => s.setPage);
  const setPageSize = useDatabaseStore(s => s.setPageSize);

  const [edits, setEdits] = useState<CellEdit[]>([]);
  const [editingCell, setEditingCell] = useState<{ rowIndex: number; column: string } | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [newRows, setNewRows] = useState<NewRow[]>([]);
  const [deletedRows, setDeletedRows] = useState<Set<number>>(new Set());
  const [blobView, setBlobView] = useState<{ table: string; primaryKey: Record<string, unknown>; column: string } | null>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const tableInfo = useMemo(() => {
    return tables.find(t => t.name === selectedTable);
  }, [tables, selectedTable]);

  const isView = tableInfo?.type === 'view';

  const pkColumns = useMemo(() => {
    if (!tableInfo) return [];
    return tableInfo.columns.filter(c => c.pk).map(c => c.name);
  }, [tableInfo]);

  const hasPk = pkColumns.length > 0;

  const fetchData = useCallback(() => {
    if (!selectedTable) return;
    setLoading(true);
    sendMessage({
      type: 'getTableData',
      requestId: generateRequestId(),
      table: selectedTable,
      page: currentPage,
      pageSize,
      sort,
      filters: filters.length > 0 ? filters : undefined,
    });
  }, [selectedTable, currentPage, pageSize, sort, filters]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Clear edits when table or page changes
  useEffect(() => {
    discardChanges();
  }, [selectedTable, currentPage]);

  // Refresh data when rows are updated (replaces setTimeout hack)
  useExtensionMessage((message) => {
    if (message.type === 'rowsUpdated') {
      fetchData();
    }
  });

  const hasChanges = edits.length > 0 || newRows.length > 0 || deletedRows.size > 0;

  const discardChanges = () => {
    setEdits([]);
    setEditingCell(null);
    setSelectedRows(new Set());
    setNewRows([]);
    setDeletedRows(new Set());
  };

  const getEditedValue = (rowIndex: number, column: string): unknown | undefined => {
    const edit = edits.find(e => e.rowIndex === rowIndex && e.column === column);
    return edit?.value;
  };

  const getCellValue = (rowIndex: number, column: string): unknown => {
    const edited = getEditedValue(rowIndex, column);
    if (edited !== undefined) return edited;
    if (!tableData) return '';
    const row = tableData.rows[rowIndex] as Record<string, unknown>;
    return row?.[column];
  };

  const isCellEdited = (rowIndex: number, column: string): boolean => {
    return edits.some(e => e.rowIndex === rowIndex && e.column === column);
  };

  const startEditing = (rowIndex: number, column: string) => {
    if (isView || !hasPk) return;
    setEditingCell({ rowIndex, column });
  };

  const commitEdit = (rowIndex: number, column: string, rawValue: string) => {
    if (!tableData) return;
    const row = tableData.rows[rowIndex] as Record<string, unknown>;
    const originalValue = row[column];

    let value: unknown = rawValue;
    if (rawValue === '') value = null;
    else if (rawValue === 'NULL') value = null;
    else if (!isNaN(Number(rawValue)) && rawValue.trim() !== '') value = Number(rawValue);

    if (value === originalValue || (value === null && originalValue === null)) {
      // No change, remove any previous edit for this cell
      setEdits(prev => prev.filter(e => !(e.rowIndex === rowIndex && e.column === column)));
    } else {
      setEdits(prev => {
        const filtered = prev.filter(e => !(e.rowIndex === rowIndex && e.column === column));
        return [...filtered, { rowIndex, column, value }];
      });
    }
    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, rowIndex: number, column: string) => {
    if (e.key === 'Enter') {
      commitEdit(rowIndex, column, (e.target as HTMLInputElement).value);
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  const toggleRowSelection = (rowIndex: number) => {
    setSelectedRows(prev => {
      const next = new Set(prev);
      if (next.has(rowIndex)) next.delete(rowIndex);
      else next.add(rowIndex);
      return next;
    });
  };

  const toggleAllRows = () => {
    if (!tableData) return;
    if (selectedRows.size === tableData.rows.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(tableData.rows.map((_, i) => i)));
    }
  };

  const markSelectedForDeletion = () => {
    if (selectedRows.size > 5 && !confirm(`Mark ${selectedRows.size} rows for deletion?`)) return;
    setDeletedRows(prev => {
      const next = new Set(prev);
      selectedRows.forEach(i => next.add(i));
      return next;
    });
    setSelectedRows(new Set());
  };

  const addNewRow = () => {
    if (!tableData || isView) return;
    const emptyRow: Record<string, unknown> = {};
    for (const col of tableData.columns) {
      emptyRow[col] = null;
    }
    setNewRows(prev => [...prev, { id: ++newRowCounter, data: emptyRow }]);
  };

  const updateNewRowCell = (newRowId: number, column: string, rawValue: string) => {
    setNewRows(prev => prev.map(nr => {
      if (nr.id !== newRowId) return nr;
      let value: unknown = rawValue;
      if (rawValue === '' || rawValue === 'NULL') value = null;
      else if (!isNaN(Number(rawValue)) && rawValue.trim() !== '') value = Number(rawValue);
      return { ...nr, data: { ...nr.data, [column]: value } };
    }));
  };

  const removeNewRow = (newRowId: number) => {
    setNewRows(prev => prev.filter(nr => nr.id !== newRowId));
  };

  const saveChanges = () => {
    if (!tableData || !selectedTable) return;

    const changes: RowChange[] = [];

    // Collect updates (edits to existing rows)
    const editsByRow = new Map<number, Record<string, unknown>>();
    for (const edit of edits) {
      if (deletedRows.has(edit.rowIndex)) continue; // skip edits on deleted rows
      if (!editsByRow.has(edit.rowIndex)) editsByRow.set(edit.rowIndex, {});
      editsByRow.get(edit.rowIndex)![edit.column] = edit.value;
    }

    for (const [rowIndex, changedCols] of editsByRow) {
      const row = tableData.rows[rowIndex] as Record<string, unknown>;
      const primaryKey: Record<string, unknown> = {};
      for (const pk of pkColumns) {
        primaryKey[pk] = row[pk];
      }
      changes.push({
        type: 'update',
        table: selectedTable,
        primaryKey,
        changes: changedCols,
      });
    }

    // Collect deletes
    for (const rowIndex of deletedRows) {
      const row = tableData.rows[rowIndex] as Record<string, unknown>;
      const primaryKey: Record<string, unknown> = {};
      for (const pk of pkColumns) {
        primaryKey[pk] = row[pk];
      }
      changes.push({
        type: 'delete',
        table: selectedTable,
        primaryKey,
      });
    }

    // Collect inserts
    for (const newRow of newRows) {
      const nonNullData: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(newRow.data)) {
        if (val !== null) nonNullData[key] = val;
      }
      if (Object.keys(nonNullData).length > 0) {
        changes.push({
          type: 'insert',
          table: selectedTable,
          primaryKey: {},
          row: nonNullData,
        });
      }
    }

    if (changes.length === 0) {
      discardChanges();
      return;
    }

    sendMessage({ type: 'updateRows', requestId: generateRequestId(), changes });
    discardChanges();
  };

  useEffect(() => {
    if (editingCell && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingCell]);

  if (!tableData) return <div className="content__empty">{loading ? 'Loading...' : 'No data'}</div>;

  const totalPages = Math.ceil(tableData.totalRows / pageSize);

  const handleSort = (column: string) => {
    if (sort?.column === column) {
      setSort(sort.direction === 'asc' ? { column, direction: 'desc' } : undefined);
    } else {
      setSort({ column, direction: 'asc' });
    }
  };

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

  const sortIndicator = (col: string) => {
    if (sort?.column !== col) return '';
    return sort.direction === 'asc' ? ' \u25B2' : ' \u25BC';
  };

  const canEdit = !isView && hasPk;

  return (
    <div className="datagrid">
      <div className="datagrid__toolbar">
        <strong>{selectedTable}</strong>
        <span style={{ opacity: 0.6 }}>{tableData.totalRows} rows</span>
        <span style={{ opacity: 0.6 }}>({tableData.executionTime.toFixed(1)}ms)</span>

        {!canEdit && !isView && (
          <span className="datagrid__warning">No primary key — editing disabled</span>
        )}

        <div className="datagrid__toolbar-spacer" />

        {canEdit && (
          <>
            <button className="datagrid__action-btn" onClick={addNewRow}>+ Add Row</button>
            {selectedRows.size > 0 && (
              <button className="datagrid__action-btn datagrid__action-btn--danger" onClick={markSelectedForDeletion}>
                Delete ({selectedRows.size})
              </button>
            )}
          </>
        )}

        {hasChanges && (
          <>
            <button className="datagrid__action-btn datagrid__action-btn--save" onClick={saveChanges}>Save</button>
            <button className="datagrid__action-btn" onClick={discardChanges}>Discard</button>
          </>
        )}
      </div>

      <div className="datagrid__table-wrap">
        <table className="datagrid__table" aria-label={selectedTable ?? 'Data grid'}>
          <thead>
            <tr>
              {canEdit && (
                <th className="datagrid__checkbox-col" onClick={toggleAllRows}>
                  <input
                    type="checkbox"
                    checked={tableData.rows.length > 0 && selectedRows.size === tableData.rows.length}
                    onChange={toggleAllRows}
                    aria-label="Select all rows"
                    readOnly
                  />
                </th>
              )}
              {tableData.columns.map(col => (
                <th
                  key={col}
                  onClick={() => handleSort(col)}
                  aria-sort={sort?.column === col ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                  role="columnheader"
                >
                  {col}{sortIndicator(col)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.rows.map((row, rowIdx) => {
              const isDeleted = deletedRows.has(rowIdx);
              return (
                <tr key={rowIdx} className={isDeleted ? 'datagrid__row--deleted' : ''}>
                  {canEdit && (
                    <td className="datagrid__checkbox-col">
                      <input
                        type="checkbox"
                        checked={selectedRows.has(rowIdx)}
                        onChange={() => toggleRowSelection(rowIdx)}
                        aria-label={`Select row ${rowIdx + 1}`}
                      />
                    </td>
                  )}
                  {tableData.columns.map(col => {
                    const isEditing = editingCell?.rowIndex === rowIdx && editingCell?.column === col;
                    const edited = isCellEdited(rowIdx, col);
                    const cellValue = getCellValue(rowIdx, col);

                    return (
                      <td
                        key={col}
                        className={`${edited ? 'datagrid__cell--edited' : ''} ${canEdit ? 'datagrid__cell--editable' : ''}`}
                        onDoubleClick={() => startEditing(rowIdx, col)}
                      >
                        {isEditing ? (
                          <input
                            ref={editInputRef}
                            className="datagrid__cell-input"
                            defaultValue={cellValue === null ? '' : String(cellValue)}
                            onBlur={(e) => commitEdit(rowIdx, col, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(e, rowIdx, col)}
                          />
                        ) : (
                          renderCell(cellValue, rowIdx, col)
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}

            {/* New rows */}
            {newRows.map(newRow => (
              <tr key={`new-${newRow.id}`} className="datagrid__row--new">
                {canEdit && (
                  <td className="datagrid__checkbox-col">
                    <button className="datagrid__remove-btn" onClick={() => removeNewRow(newRow.id)} title="Remove">×</button>
                  </td>
                )}
                {tableData.columns.map(col => (
                  <td key={col} className="datagrid__cell--edited">
                    <input
                      className="datagrid__cell-input"
                      placeholder="NULL"
                      defaultValue=""
                      onBlur={(e) => updateNewRowCell(newRow.id, col, e.target.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="datagrid__footer">
        <div>
          <button className="datagrid__page-btn" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
            Prev
          </button>
          <span style={{ margin: '0 8px' }}>Page {currentPage} of {totalPages || 1}</span>
          <button className="datagrid__page-btn" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>
            Next
          </button>
        </div>
        <div>
          Rows per page:{' '}
          <select className="datagrid__page-size" value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={500}>500</option>
            <option value={1000}>1000</option>
          </select>
        </div>
      </div>

      {blobView && (
        <BlobViewer
          table={blobView.table}
          primaryKey={blobView.primaryKey}
          column={blobView.column}
          onClose={() => setBlobView(null)}
        />
      )}
    </div>
  );
}
