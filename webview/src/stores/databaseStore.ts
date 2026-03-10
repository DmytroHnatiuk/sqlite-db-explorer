import { create } from 'zustand';
import type { TableInfo, IndexInfo, ForeignKeyInfo, QueryResult, SortConfig, FilterConfig } from '../shared/messages';
import { saveState, loadState } from '../hooks/useExtension';

export type ViewMode = 'data' | 'sql' | 'schema' | 'er-diagram';

interface DatabaseState {
  dbPath: string | null;
  tables: TableInfo[];
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];
  selectedTable: string | null;
  viewMode: ViewMode;
  tableData: QueryResult | null;
  currentPage: number;
  pageSize: number;
  sort: SortConfig | undefined;
  filters: FilterConfig[];
  queryResults: QueryResult | null;
  loading: boolean;
  error: string | null;

  setDatabase: (dbPath: string, tables: TableInfo[], indexes: IndexInfo[], foreignKeys: ForeignKeyInfo[]) => void;
  selectTable: (name: string) => void;
  setViewMode: (mode: ViewMode) => void;
  setTableData: (data: QueryResult, page: number, pageSize: number) => void;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  setSort: (sort: SortConfig | undefined) => void;
  setFilters: (filters: FilterConfig[]) => void;
  setQueryResults: (results: QueryResult) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

interface PersistedState {
  selectedTable: string | null;
  viewMode: ViewMode;
  pageSize: number;
}

const persisted = loadState<PersistedState>();

function persist(partial: Partial<PersistedState>) {
  const state = useDatabaseStore.getState();
  saveState({
    selectedTable: partial.selectedTable ?? state.selectedTable,
    viewMode: partial.viewMode ?? state.viewMode,
    pageSize: partial.pageSize ?? state.pageSize,
  });
}

export const useDatabaseStore = create<DatabaseState>((set) => ({
  dbPath: null,
  tables: [],
  indexes: [],
  foreignKeys: [],
  selectedTable: persisted?.selectedTable ?? null,
  viewMode: persisted?.viewMode ?? 'data',
  tableData: null,
  currentPage: 1,
  pageSize: persisted?.pageSize ?? 100,
  sort: undefined,
  filters: [],
  queryResults: null,
  loading: false,
  error: null,

  setDatabase: (dbPath, tables, indexes, foreignKeys) => set({ dbPath, tables, indexes, foreignKeys, error: null }),
  selectTable: (name) => { set({ selectedTable: name, currentPage: 1, sort: undefined, filters: [], tableData: null }); persist({ selectedTable: name }); },
  setViewMode: (mode) => { set({ viewMode: mode }); persist({ viewMode: mode }); },
  setTableData: (data, page, pageSize) => set({ tableData: data, currentPage: page, pageSize, loading: false }),
  setPage: (page) => set({ currentPage: page }),
  setPageSize: (size) => { set({ pageSize: size, currentPage: 1 }); persist({ pageSize: size }); },
  setSort: (sort) => set({ sort }),
  setFilters: (filters) => set({ filters }),
  setQueryResults: (results) => set({ queryResults: results, loading: false }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error, loading: false }),
}));

/** Build schema map for CodeMirror SQL autocomplete: { tableName: [columnNames] } */
export function getSchemaMap(): Record<string, string[]> {
  const { tables } = useDatabaseStore.getState();
  const schema: Record<string, string[]> = {};
  for (const table of tables) {
    schema[table.name] = table.columns.map(c => c.name);
  }
  return schema;
}
