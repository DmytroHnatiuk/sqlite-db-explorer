// webview/e2e/fixtures/sampleData.ts
import type { ExtensionMessage } from '../../src/shared/messages';

type DatabaseOpenedMsg = Extract<ExtensionMessage, { type: 'databaseOpened' }>;
type TableDataMsg = Extract<ExtensionMessage, { type: 'tableData' }>;
type QueryResultMsg = Extract<ExtensionMessage, { type: 'queryResult' }>;
type BlobDataMsg = Extract<ExtensionMessage, { type: 'blobData' }>;
type ErrorMsg = Extract<ExtensionMessage, { type: 'error' }>;
type RowsUpdatedMsg = Extract<ExtensionMessage, { type: 'rowsUpdated' }>;

export const sakilaSchema: DatabaseOpenedMsg = {
  type: 'databaseOpened',
  dbPath: '/tmp/sakila.db',
  tables: [
    {
      name: 'actor',
      type: 'table',
      columns: [
        { name: 'actor_id', type: 'INTEGER', notnull: true, defaultValue: null, pk: true },
        { name: 'first_name', type: 'TEXT', notnull: true, defaultValue: null, pk: false },
        { name: 'last_name', type: 'TEXT', notnull: true, defaultValue: null, pk: false },
        { name: 'last_update', type: 'TEXT', notnull: true, defaultValue: null, pk: false },
      ],
      rowCount: 200,
    },
    {
      name: 'film',
      type: 'table',
      columns: [
        { name: 'film_id', type: 'INTEGER', notnull: true, defaultValue: null, pk: true },
        { name: 'title', type: 'TEXT', notnull: true, defaultValue: null, pk: false },
        { name: 'description', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
        { name: 'release_year', type: 'INTEGER', notnull: false, defaultValue: null, pk: false },
      ],
      rowCount: 1000,
    },
    {
      name: 'category',
      type: 'table',
      columns: [
        { name: 'category_id', type: 'INTEGER', notnull: true, defaultValue: null, pk: true },
        { name: 'name', type: 'TEXT', notnull: true, defaultValue: null, pk: false },
        { name: 'last_update', type: 'TEXT', notnull: true, defaultValue: null, pk: false },
      ],
      rowCount: 16,
    },
    {
      name: 'no_pk_table',
      type: 'table',
      columns: [
        { name: 'col_a', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
        { name: 'col_b', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
      ],
      rowCount: 5,
    },
    {
      name: 'customer_list',
      type: 'view',
      columns: [
        { name: 'ID', type: 'INTEGER', notnull: false, defaultValue: null, pk: false },
        { name: 'name', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
        { name: 'city', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
      ],
      rowCount: 0,
    },
    {
      name: 'film_list',
      type: 'view',
      columns: [
        { name: 'FID', type: 'INTEGER', notnull: false, defaultValue: null, pk: false },
        { name: 'title', type: 'TEXT', notnull: false, defaultValue: null, pk: false },
      ],
      rowCount: 0,
    },
  ],
  indexes: [
    { name: 'idx_actor_last_name', tableName: 'actor', unique: false, columns: ['last_name'] },
    { name: 'idx_film_title', tableName: 'film', unique: true, columns: ['title'] },
  ],
  foreignKeys: [
    { fromTable: 'film', fromColumn: 'category_id', toTable: 'category', toColumn: 'category_id' },
  ],
};

export const actorTableData: TableDataMsg = {
  type: 'tableData',
  requestId: 'req_test_1',
  data: {
    columns: ['actor_id', 'first_name', 'last_name', 'last_update'],
    rows: [
      { actor_id: 1, first_name: 'PENELOPE', last_name: 'GUINESS', last_update: '2006-02-15' },
      { actor_id: 2, first_name: 'NICK', last_name: 'WAHLBERG', last_update: '2006-02-15' },
      { actor_id: 3, first_name: 'ED', last_name: 'CHASE', last_update: '2006-02-15' },
      { actor_id: 4, first_name: 'JENNIFER', last_name: 'DAVIS', last_update: '2006-02-15' },
      { actor_id: 5, first_name: 'JOHNNY', last_name: null, last_update: '2006-02-15' },
    ],
    totalRows: 200,
    executionTime: 1.5,
  },
  page: 1,
  pageSize: 100,
};

export const viewTableData: TableDataMsg = {
  type: 'tableData',
  requestId: 'req_test_view',
  data: {
    columns: ['ID', 'name', 'city'],
    rows: [
      { ID: 1, name: 'MARY SMITH', city: 'Sasebo' },
      { ID: 2, name: 'PATRICIA JOHNSON', city: 'San Bernardino' },
    ],
    totalRows: 2,
    executionTime: 0.8,
  },
  page: 1,
  pageSize: 100,
};

export const noPkTableData: TableDataMsg = {
  type: 'tableData',
  requestId: 'req_test_nopk',
  data: {
    columns: ['col_a', 'col_b'],
    rows: [
      { col_a: 'hello', col_b: 'world' },
    ],
    totalRows: 5,
    executionTime: 0.3,
  },
  page: 1,
  pageSize: 100,
};

export const queryResultPayload: QueryResultMsg = {
  type: 'queryResult',
  requestId: 'req_test_query',
  data: {
    columns: ['first_name', 'last_name'],
    rows: [
      { first_name: 'PENELOPE', last_name: 'GUINESS' },
      { first_name: 'NICK', last_name: 'WAHLBERG' },
    ],
    totalRows: 2,
    executionTime: 2.3,
  },
};

export const blobDataPayload: BlobDataMsg = {
  type: 'blobData',
  requestId: 'req_test_blob',
  data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  size: 68,
  mimeType: 'image/png',
  column: 'photo',
};

export const blobDataUnknownMime: BlobDataMsg = {
  type: 'blobData',
  requestId: 'req_test_blob_unknown',
  data: 'AQIDBA==',
  size: 4,
  mimeType: 'application/octet-stream',
  column: 'raw_data',
};

export const blobDataText: BlobDataMsg = {
  type: 'blobData',
  requestId: 'req_test_blob_text',
  data: btoa('Hello, this is plain text content'),
  size: 32,
  mimeType: 'text/plain',
  column: 'notes',
};

export const blobDataJson: BlobDataMsg = {
  type: 'blobData',
  requestId: 'req_test_blob_json',
  data: btoa('{"key":"value","num":42}'),
  size: 23,
  mimeType: 'application/json',
  column: 'config',
};

export const errorPayload: ErrorMsg = {
  type: 'error',
  message: 'Something went wrong',
};

export const scopedErrorPayload: ErrorMsg = {
  type: 'error',
  requestId: 'req_scoped',
  message: 'Query failed: syntax error',
};

export const rowsUpdatedPayload: RowsUpdatedMsg = {
  type: 'rowsUpdated',
  requestId: 'req_test_update',
  count: 3,
};

export const tableDataWithBlob: TableDataMsg = {
  type: 'tableData',
  requestId: 'req_test_blob_table',
  data: {
    columns: ['id', 'name', 'photo'],
    rows: [
      { id: 1, name: 'Alice', photo: { type: 'Buffer', data: [137, 80, 78, 71] } },
      { id: 2, name: 'Bob', photo: null },
    ],
    totalRows: 2,
    executionTime: 0.5,
  },
  page: 1,
  pageSize: 100,
};
