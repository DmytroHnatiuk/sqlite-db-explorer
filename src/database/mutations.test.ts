import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DataMutator } from './mutations';
import { DatabaseConnection } from './connection';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('DataMutator', () => {
  const testDbPath = path.join(os.tmpdir(), 'test-mutations.db');
  let conn: DatabaseConnection;

  beforeEach(() => {
    const db = new Database(testDbPath);
    db.exec(`
      CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, email TEXT);
      INSERT INTO users VALUES (1, 'Alice', 'a@b.com'), (2, 'Bob', 'b@b.com');
    `);
    db.close();
    conn = DatabaseConnection.open(testDbPath);
  });

  afterEach(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  it('updates a row', () => {
    const mutator = new DataMutator(conn);
    mutator.applyChanges([{
      type: 'update',
      table: 'users',
      primaryKey: { id: 1 },
      changes: { name: 'Alice Updated' },
    }]);
    const row = conn.getDb().prepare('SELECT name FROM users WHERE id = 1').get() as any;
    expect(row.name).toBe('Alice Updated');
  });

  it('inserts a row', () => {
    const mutator = new DataMutator(conn);
    mutator.applyChanges([{
      type: 'insert',
      table: 'users',
      primaryKey: {},
      row: { id: 3, name: 'Charlie', email: 'c@c.com' },
    }]);
    const count = (conn.getDb().prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
    expect(count).toBe(3);
  });

  it('deletes a row', () => {
    const mutator = new DataMutator(conn);
    mutator.applyChanges([{
      type: 'delete',
      table: 'users',
      primaryKey: { id: 2 },
    }]);
    const count = (conn.getDb().prepare('SELECT COUNT(*) as c FROM users').get() as any).c;
    expect(count).toBe(1);
  });

  it('applies batch changes in a transaction', () => {
    const mutator = new DataMutator(conn);
    mutator.applyChanges([
      { type: 'update', table: 'users', primaryKey: { id: 1 }, changes: { name: 'A2' } },
      { type: 'insert', table: 'users', primaryKey: {}, row: { id: 3, name: 'C', email: 'c@c.com' } },
      { type: 'delete', table: 'users', primaryKey: { id: 2 } },
    ]);
    const rows = conn.getDb().prepare('SELECT * FROM users ORDER BY id').all() as any[];
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe('A2');
    expect(rows[1].name).toBe('C');
  });
});
