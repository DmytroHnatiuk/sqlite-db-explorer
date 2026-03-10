// Message types shared between extension host and webview

export interface SortConfig {
  column: string;
  direction: 'asc' | 'desc';
}

export interface FilterConfig {
  column: string;
  operator: 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte' | 'like' | 'is_null' | 'is_not_null';
  value: string;
}

export interface ColumnInfo {
  name: string;
  type: string;
  notnull: boolean;
  defaultValue: string | null;
  pk: boolean;
}

export interface TableInfo {
  name: string;
  type: 'table' | 'view';
  columns: ColumnInfo[];
  rowCount: number;
}

export interface IndexInfo {
  name: string;
  tableName: string;
  unique: boolean;
  columns: string[];
}

export interface ForeignKeyInfo {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

export interface RowChange {
  type: 'update' | 'insert' | 'delete';
  table: string;
  primaryKey: Record<string, unknown>;
  changes?: Record<string, unknown>;
  row?: Record<string, unknown>;
}

export interface TableDefinition {
  name: string;
  columns: Array<{
    name: string;
    type: string;
    primaryKey: boolean;
    autoIncrement: boolean;
    notNull: boolean;
    unique: boolean;
    defaultValue: string | null;
    foreignKey: { table: string; column: string } | null;
  }>;
}

export interface SchemaChange {
  type: 'addColumn' | 'renameColumn' | 'dropColumn';
  column: string;
  newName?: string;
  definition?: TableDefinition['columns'][0];
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  totalRows: number;
  executionTime: number;
}

// Extension -> Webview messages
export type ExtensionMessage =
  | { type: 'databaseOpened'; dbPath: string; tables: TableInfo[]; indexes: IndexInfo[]; foreignKeys: ForeignKeyInfo[] }
  | { type: 'tableData'; requestId: string; data: QueryResult; page: number; pageSize: number }
  | { type: 'queryResult'; requestId: string; data: QueryResult }
  | { type: 'error'; requestId?: string; message: string }
  | { type: 'rowsUpdated'; requestId: string; count: number }
  | { type: 'schemaUpdated'; tables: TableInfo[]; indexes: IndexInfo[]; foreignKeys: ForeignKeyInfo[] }
  | { type: 'exportReady'; requestId: string; content: string; format: string }
  | { type: 'blobData'; requestId: string; data: string; size: number; mimeType: string; column: string }
  | { type: 'blobSaved'; requestId: string };

// Webview -> Extension messages
export type WebviewMessage =
  | { type: 'getTableData'; requestId: string; table: string; page: number; pageSize: number; sort?: SortConfig; filters?: FilterConfig[] }
  | { type: 'executeQuery'; requestId: string; sql: string }
  | { type: 'updateRows'; requestId: string; changes: RowChange[] }
  | { type: 'createTable'; requestId: string; definition: TableDefinition }
  | { type: 'alterTable'; requestId: string; table: string; changes: SchemaChange[] }
  | { type: 'dropTable'; requestId: string; table: string }
  | { type: 'dropView'; requestId: string; name: string }
  | { type: 'createIndex'; requestId: string; name: string; table: string; columns: string[]; unique: boolean }
  | { type: 'dropIndex'; requestId: string; name: string }
  | { type: 'exportData'; requestId: string; format: 'csv' | 'json' | 'sql'; table?: string; sql?: string }
  | { type: 'importData'; requestId: string; format: 'csv' | 'json'; table: string; data: string }
  | { type: 'refreshSchema' }
  | { type: 'webviewReady' }
  | { type: 'getBlobData'; requestId: string; table: string; primaryKey: Record<string, unknown>; column: string }
  | { type: 'saveBlobToFile'; requestId: string; table: string; primaryKey: Record<string, unknown>; column: string; suggestedName: string };
