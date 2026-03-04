import { describe, it, expect, afterEach } from 'vitest';
import { DatabaseConnection } from './connection';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('DatabaseConnection', () => {
  const testDbPath = path.join(os.tmpdir(), 'test-sqlite-explorer.db');

  afterEach(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  it('opens a database and returns connection', () => {
    const db = new Database(testDbPath);
    db.exec('CREATE TABLE test (id INTEGER PRIMARY KEY, name TEXT)');
    db.close();

    const conn = DatabaseConnection.open(testDbPath);
    expect(conn).toBeDefined();
    expect(conn.isOpen()).toBe(true);
  });

  it('closes a database connection', () => {
    const db = new Database(testDbPath);
    db.exec('CREATE TABLE test (id INTEGER PRIMARY KEY)');
    db.close();

    const conn = DatabaseConnection.open(testDbPath);
    conn.close();
    expect(conn.isOpen()).toBe(false);
  });

  it('throws on invalid path', () => {
    expect(() => DatabaseConnection.open('/nonexistent/path.db')).toThrow();
  });
});
