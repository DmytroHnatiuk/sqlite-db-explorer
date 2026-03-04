import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { QueryExecutor } from './query';
import { DatabaseConnection } from './connection';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('QueryExecutor', () => {
  const testDbPath = path.join(os.tmpdir(), 'test-query.db');
  let conn: DatabaseConnection;

  beforeEach(() => {
    const db = new Database(testDbPath);
    db.exec(`
      CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER);
      INSERT INTO users VALUES (1, 'Alice', 30), (2, 'Bob', 25), (3, 'Charlie', 35), (4, 'Diana', 28), (5, 'Eve', 32);
    `);
    db.close();
    conn = DatabaseConnection.open(testDbPath);
  });

  afterEach(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  it('fetches paginated table data', () => {
    const executor = new QueryExecutor(conn);
    const result = executor.getTableData('users', { page: 1, pageSize: 2 });
    expect(result.rows).toHaveLength(2);
    expect(result.totalRows).toBe(5);
    expect(result.columns).toEqual(['id', 'name', 'age']);
  });

  it('fetches second page', () => {
    const executor = new QueryExecutor(conn);
    const result = executor.getTableData('users', { page: 2, pageSize: 2 });
    expect(result.rows).toHaveLength(2);
    expect((result.rows[0] as any).name).toBe('Charlie');
  });

  it('sorts by column', () => {
    const executor = new QueryExecutor(conn);
    const result = executor.getTableData('users', {
      page: 1, pageSize: 5,
      sort: { column: 'age', direction: 'desc' },
    });
    expect((result.rows[0] as any).age).toBe(35);
  });

  it('filters data', () => {
    const executor = new QueryExecutor(conn);
    const result = executor.getTableData('users', {
      page: 1, pageSize: 10,
      filters: [{ column: 'age', operator: 'gt', value: '30' }],
    });
    expect(result.rows).toHaveLength(2);
  });

  it('executes raw SQL', () => {
    const executor = new QueryExecutor(conn);
    const result = executor.executeQuery('SELECT name FROM users WHERE age > 30');
    expect(result.rows).toHaveLength(2);
    expect(result.columns).toEqual(['name']);
  });
});
