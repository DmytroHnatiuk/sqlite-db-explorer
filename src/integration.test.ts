import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { DatabaseConnection } from './database/connection';
import { SchemaInspector } from './database/schema';
import { QueryExecutor } from './database/query';
import { DataMutator } from './database/mutations';
import { SchemaModifier } from './database/schemaModifier';
import { diffSchemas, generateMigrationSql } from './database/diff';
import { exportToCsv, exportToJson, exportToSql } from './utils/export';
import { parseCsv } from './utils/import';

const sakilaSource = path.join(__dirname, '..', 'docs', 'sakila.db');
const demoDbPath = path.join(os.tmpdir(), 'sqlite-explorer-demo.db');
let conn: DatabaseConnection;
let inspector: SchemaInspector;
let executor: QueryExecutor;
let mutator: DataMutator;
let modifier: SchemaModifier;

describe('Integration: sakila.db end-to-end', () => {
  beforeAll(() => {
    if (fs.existsSync(demoDbPath)) fs.unlinkSync(demoDbPath);
    fs.copyFileSync(sakilaSource, demoDbPath);

    conn = DatabaseConnection.open(demoDbPath);
    inspector = new SchemaInspector(conn);
    executor = new QueryExecutor(conn);
    mutator = new DataMutator(conn);
    modifier = new SchemaModifier(conn);
  });

  afterAll(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(demoDbPath)) fs.unlinkSync(demoDbPath);
  });

  // ── Read operations ──────────────────────────────────────────────

  it('reads tables list', () => {
    const tables = inspector.getTables();
    const names = tables.map((t) => t.name);
    expect(names).toContain('actor');
    expect(names).toContain('film');
    expect(names).toContain('customer');
    expect(names).toContain('rental');
    expect(names).toContain('category');
  });

  it('reads columns for a table', () => {
    const cols = inspector.getColumns('actor');
    const colNames = cols.map((c) => c.name);
    expect(colNames).toEqual(['actor_id', 'first_name', 'last_name', 'last_update']);

    const idCol = cols.find((c) => c.name === 'actor_id')!;
    expect(idCol.pk).toBeTruthy();

    const nameCol = cols.find((c) => c.name === 'first_name')!;
    expect(nameCol.notnull).toBeTruthy();
  });

  it('reads table data with pagination — page 1', () => {
    const result = executor.getTableData('actor', { page: 1, pageSize: 10 });
    expect(result.rows).toHaveLength(10);
    expect(result.totalRows).toBe(200);
  });

  it('reads table data with pagination — page 2', () => {
    const result = executor.getTableData('actor', { page: 2, pageSize: 10 });
    expect(result.rows).toHaveLength(10);
    // Should be different actors than page 1
    const page1 = executor.getTableData('actor', { page: 1, pageSize: 10 });
    expect(result.rows[0]['actor_id']).not.toBe(page1.rows[0]['actor_id']);
  });

  it('reads with sorting ASC', () => {
    const result = executor.getTableData('actor', {
      page: 1,
      pageSize: 5,
      sort: { column: 'first_name', direction: 'asc' },
    });
    const names = result.rows.map((r) => r['first_name'] as string);
    for (let i = 1; i < names.length; i++) {
      expect(names[i].localeCompare(names[i - 1])).toBeGreaterThanOrEqual(0);
    }
  });

  it('reads with sorting DESC', () => {
    const result = executor.getTableData('actor', {
      page: 1,
      pageSize: 5,
      sort: { column: 'first_name', direction: 'desc' },
    });
    const names = result.rows.map((r) => r['first_name'] as string);
    for (let i = 1; i < names.length; i++) {
      expect(names[i].localeCompare(names[i - 1])).toBeLessThanOrEqual(0);
    }
  });

  it('reads with filter eq', () => {
    const result = executor.getTableData('actor', {
      page: 1,
      pageSize: 200,
      filters: [{ column: 'first_name', operator: 'eq', value: 'PENELOPE' }],
    });
    expect(result.rows.length).toBeGreaterThanOrEqual(1);
    result.rows.forEach((r) => expect(r['first_name']).toBe('PENELOPE'));
  });

  it('reads with filter like', () => {
    const result = executor.getTableData('actor', {
      page: 1,
      pageSize: 200,
      filters: [{ column: 'last_name', operator: 'like', value: 'AKROYD' }],
    });
    expect(result.rows.length).toBeGreaterThanOrEqual(1);
    result.rows.forEach((r) =>
      expect((r['last_name'] as string).toUpperCase()).toContain('AKROYD')
    );
  });

  it('reads with filter gt', () => {
    const result = executor.getTableData('actor', {
      page: 1,
      pageSize: 200,
      filters: [{ column: 'actor_id', operator: 'gt', value: '195' }],
    });
    expect(result.rows.length).toBe(5);
    result.rows.forEach((r) => expect(r['actor_id'] as number).toBeGreaterThan(195));
  });

  it('reads views', () => {
    const views = inspector.getViews();
    const names = views.map((v) => v.name);
    expect(names).toContain('customer_list');
    expect(names).toContain('film_list');
    expect(names).toContain('staff_list');
  });

  it('reads indexes', () => {
    const indexes = inspector.getIndexes();
    const names = indexes.map((i) => i.name);
    expect(names).toContain('idx_actor_last_name');
    expect(names).toContain('idx_fk_country_id');
  });

  it('reads foreign keys', () => {
    const fks = inspector.getForeignKeys();
    const rentalFk = fks.find(
      (fk) => fk.fromTable === 'rental' && fk.fromColumn === 'customer_id'
    );
    expect(rentalFk).toBeDefined();
    expect(rentalFk!.toTable).toBe('customer');
    expect(rentalFk!.toColumn).toBe('customer_id');
  });

  it('executes raw SELECT query', () => {
    const result = executor.executeQuery(
      "SELECT first_name, last_name FROM actor WHERE first_name = 'PENELOPE' ORDER BY last_name"
    );
    expect(result.rows.length).toBeGreaterThanOrEqual(1);
    expect(result.columns).toContain('first_name');
    expect(result.columns).toContain('last_name');
    result.rows.forEach((r) => expect(r['first_name']).toBe('PENELOPE'));
  });

  // ── Write operations ─────────────────────────────────────────────

  it('inserts rows via DataMutator', () => {
    mutator.applyChanges([
      {
        type: 'insert',
        table: 'category',
        primaryKey: {},
        row: { category_id: 99, name: 'Test Category', last_update: '2024-01-01' },
      },
    ]);
    const result = executor.executeQuery(
      'SELECT * FROM category WHERE category_id = 99'
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]['name']).toBe('Test Category');
  });

  it('updates rows via DataMutator', () => {
    mutator.applyChanges([
      {
        type: 'update',
        table: 'category',
        primaryKey: { category_id: 99 },
        changes: { name: 'Updated Category' },
      },
    ]);
    const result = executor.executeQuery(
      'SELECT name FROM category WHERE category_id = 99'
    );
    expect(result.rows[0]['name']).toBe('Updated Category');
  });

  it('deletes rows via DataMutator', () => {
    mutator.applyChanges([
      {
        type: 'delete',
        table: 'category',
        primaryKey: { category_id: 99 },
      },
    ]);
    const result = executor.executeQuery(
      'SELECT * FROM category WHERE category_id = 99'
    );
    expect(result.rows).toHaveLength(0);
  });

  it('applies batch mutations in a transaction', () => {
    mutator.applyChanges([
      {
        type: 'insert',
        table: 'category',
        primaryKey: {},
        row: { category_id: 100, name: 'Batch A', last_update: '2024-01-01' },
      },
      {
        type: 'insert',
        table: 'category',
        primaryKey: {},
        row: { category_id: 101, name: 'Batch B', last_update: '2024-01-01' },
      },
      {
        type: 'update',
        table: 'category',
        primaryKey: { category_id: 100 },
        changes: { name: 'Batch A Updated' },
      },
    ]);
    const result = executor.executeQuery(
      'SELECT name FROM category WHERE category_id IN (100, 101) ORDER BY category_id'
    );
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]['name']).toBe('Batch A Updated');
    expect(result.rows[1]['name']).toBe('Batch B');
  });

  // ── Schema operations ────────────────────────────────────────────

  it('creates a new table via SchemaModifier', () => {
    modifier.createTable({
      name: 'test_table',
      columns: [
        {
          name: 'id',
          type: 'INTEGER',
          primaryKey: true,
          autoIncrement: true,
          notNull: true,
          unique: false,
          defaultValue: null,
          foreignKey: null,
        },
        {
          name: 'label',
          type: 'TEXT',
          primaryKey: false,
          autoIncrement: false,
          notNull: true,
          unique: true,
          defaultValue: null,
          foreignKey: null,
        },
      ],
    });
    const tables = inspector.getTables();
    expect(tables.map((t) => t.name)).toContain('test_table');
  });

  it('adds a column to an existing table', () => {
    modifier.alterTable('test_table', [
      {
        type: 'addColumn',
        column: 'description',
        definition: {
          name: 'description',
          type: 'TEXT',
          primaryKey: false,
          autoIncrement: false,
          notNull: false,
          unique: false,
          defaultValue: null,
          foreignKey: null,
        },
      },
    ]);
    const cols = inspector.getColumns('test_table');
    expect(cols.map((c) => c.name)).toContain('description');
  });

  it('renames a column', () => {
    modifier.alterTable('test_table', [
      {
        type: 'renameColumn',
        column: 'description',
        newName: 'desc_text',
      },
    ]);
    const cols = inspector.getColumns('test_table');
    expect(cols.map((c) => c.name)).toContain('desc_text');
    expect(cols.map((c) => c.name)).not.toContain('description');
  });

  it('drops a column', () => {
    modifier.alterTable('test_table', [
      {
        type: 'dropColumn',
        column: 'desc_text',
      },
    ]);
    const cols = inspector.getColumns('test_table');
    expect(cols.map((c) => c.name)).not.toContain('desc_text');
  });

  it('creates an index', () => {
    modifier.createIndex('idx_test_label', 'test_table', ['label'], false);
    const indexes = inspector.getIndexes();
    const idx = indexes.find((i) => i.name === 'idx_test_label');
    expect(idx).toBeDefined();
    expect(idx!.tableName).toBe('test_table');
  });

  it('drops an index', () => {
    modifier.dropIndex('idx_test_label');
    const indexes = inspector.getIndexes();
    expect(indexes.find((i) => i.name === 'idx_test_label')).toBeUndefined();
  });

  it('drops a table', () => {
    modifier.dropTable('test_table');
    const tables = inspector.getTables();
    expect(tables.map((t) => t.name)).not.toContain('test_table');
  });

  // ── Export / Import ──────────────────────────────────────────────

  it('exports table data to CSV', () => {
    const data = executor.getTableData('category', { page: 1, pageSize: 100 });
    const csv = exportToCsv(data);
    expect(csv).toContain('category_id');
    expect(csv).toContain('name');
    expect(csv).toContain('Action');
  });

  it('exports table data to JSON', () => {
    const data = executor.getTableData('category', { page: 1, pageSize: 100 });
    const json = exportToJson(data);
    const parsed = JSON.parse(json);
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThan(0);
    expect(parsed[0]).toHaveProperty('name');
  });

  it('exports table data to SQL INSERT statements', () => {
    const data = executor.getTableData('category', { page: 1, pageSize: 100 });
    const sql = exportToSql(data, 'category');
    expect(sql).toContain('INSERT INTO');
    expect(sql).toContain('category');
  });

  it('round-trips CSV export → parseCsv', () => {
    const data = executor.getTableData('actor', { page: 1, pageSize: 50 });
    const csv = exportToCsv(data);
    const parsed = parseCsv(csv);
    expect(parsed.columns).toContain('first_name');
    expect(parsed.columns).toContain('last_name');
    expect(parsed.rows.length).toBe(data.rows.length);
  });

  // ── Diff ─────────────────────────────────────────────────────────

  it('diffs sakila.db against a modified copy', () => {
    const diffDbPath = path.join(os.tmpdir(), 'sqlite-explorer-demo-diff.db');
    if (fs.existsSync(diffDbPath)) fs.unlinkSync(diffDbPath);

    const db2 = new Database(diffDbPath);
    db2.exec(`
      CREATE TABLE actor (
        actor_id INTEGER PRIMARY KEY,
        first_name TEXT,
        last_name TEXT,
        bio TEXT
      );
      CREATE TABLE brand_new_table (
        id INTEGER PRIMARY KEY,
        value TEXT
      );
    `);
    db2.close();

    const conn2 = DatabaseConnection.open(diffDbPath);
    try {
      const diff = diffSchemas(conn, conn2);

      expect(diff.addedTables).toContain('brand_new_table');
      expect(diff.removedTables).toContain('film');
      expect(diff.removedTables).toContain('customer');

      const actorDiff = diff.modifiedTables.find((t) => t.name === 'actor');
      expect(actorDiff).toBeDefined();

      const migrationSql = generateMigrationSql(diff, conn);
      expect(migrationSql.length).toBeGreaterThan(0);
    } finally {
      DatabaseConnection.closeAll();
      if (fs.existsSync(diffDbPath)) fs.unlinkSync(diffDbPath);
    }

    // Re-open main connection for any subsequent tests
    conn = DatabaseConnection.open(demoDbPath);
    inspector = new SchemaInspector(conn);
    executor = new QueryExecutor(conn);
    mutator = new DataMutator(conn);
    modifier = new SchemaModifier(conn);
  });
});
