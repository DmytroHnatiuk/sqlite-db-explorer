import { useEffect, useCallback } from 'react';
import { useDatabaseStore } from '../stores/databaseStore';
import { sendMessage, generateRequestId } from '../hooks/useExtension';
import '../styles/datagrid.css';

export function DataGrid() {
  const selectedTable = useDatabaseStore(s => s.selectedTable);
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

  if (!tableData) return <div className="content__empty">{loading ? 'Loading...' : 'No data'}</div>;

  const totalPages = Math.ceil(tableData.totalRows / pageSize);

  const handleSort = (column: string) => {
    if (sort?.column === column) {
      setSort(sort.direction === 'asc' ? { column, direction: 'desc' } : undefined);
    } else {
      setSort({ column, direction: 'asc' });
    }
  };

  const renderCell = (value: unknown) => {
    if (value === null) return <span className="datagrid__null">NULL</span>;
    if (value instanceof ArrayBuffer || (typeof value === 'object' && value !== null && 'type' in (value as any) && (value as any).type === 'Buffer')) {
      return <span className="datagrid__blob">[BLOB]</span>;
    }
    return String(value);
  };

  const sortIndicator = (col: string) => {
    if (sort?.column !== col) return '';
    return sort.direction === 'asc' ? ' \u25B2' : ' \u25BC';
  };

  return (
    <div className="datagrid">
      <div className="datagrid__toolbar">
        <strong>{selectedTable}</strong>
        <span style={{ opacity: 0.6 }}>{tableData.totalRows} rows</span>
        <span style={{ opacity: 0.6 }}>({tableData.executionTime.toFixed(1)}ms)</span>
      </div>

      <div className="datagrid__table-wrap">
        <table className="datagrid__table">
          <thead>
            <tr>
              {tableData.columns.map(col => (
                <th key={col} onClick={() => handleSort(col)}>
                  {col}{sortIndicator(col)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.rows.map((row, i) => (
              <tr key={i}>
                {tableData.columns.map(col => (
                  <td key={col}>{renderCell((row as Record<string, unknown>)[col])}</td>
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
    </div>
  );
}
