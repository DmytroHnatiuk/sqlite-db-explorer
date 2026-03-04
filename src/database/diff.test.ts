import { describe, it, expect, afterEach } from 'vitest';
import { diffSchemas, generateMigrationSql } from './diff';
import { DatabaseConnection } from './connection';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('diffSchemas', () => {
  const db1Path = path.join(os.tmpdir(), 'test-diff-1.db');
  const db2Path = path.join(os.tmpdir(), 'test-diff-2.db');

  afterEach(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(db1Path)) fs.unlinkSync(db1Path);
    if (fs.existsSync(db2Path)) fs.unlinkSync(db2Path);
  });

  it('detects added tables', () => {
    const raw1 = new Database(db1Path);
    raw1.exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');
    raw1.close();

    const raw2 = new Database(db2Path);
    raw2.exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');
    raw2.exec('CREATE TABLE posts (id INTEGER PRIMARY KEY)');
    raw2.close();

    const conn1 = DatabaseConnection.open(db1Path);
    const conn2 = DatabaseConnection.open(db2Path);
    const diff = diffSchemas(conn1, conn2);

    expect(diff.addedTables).toEqual(['posts']);
    expect(diff.removedTables).toEqual([]);
  });

  it('detects removed tables', () => {
    const raw1 = new Database(db1Path);
    raw1.exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');
    raw1.exec('CREATE TABLE posts (id INTEGER PRIMARY KEY)');
    raw1.close();

    const raw2 = new Database(db2Path);
    raw2.exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');
    raw2.close();

    const conn1 = DatabaseConnection.open(db1Path);
    const conn2 = DatabaseConnection.open(db2Path);
    const diff = diffSchemas(conn1, conn2);

    expect(diff.removedTables).toEqual(['posts']);
  });

  it('detects added columns', () => {
    const raw1 = new Database(db1Path);
    raw1.exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');
    raw1.close();

    const raw2 = new Database(db2Path);
    raw2.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT)');
    raw2.close();

    const conn1 = DatabaseConnection.open(db1Path);
    const conn2 = DatabaseConnection.open(db2Path);
    const diff = diffSchemas(conn1, conn2);

    expect(diff.modifiedTables).toHaveLength(1);
    expect(diff.modifiedTables[0].addedColumns[0].name).toBe('name');
  });

  it('generates migration SQL', () => {
    const raw1 = new Database(db1Path);
    raw1.exec('CREATE TABLE users (id INTEGER PRIMARY KEY)');
    raw1.exec('CREATE TABLE old_table (id INTEGER PRIMARY KEY)');
    raw1.close();

    const raw2 = new Database(db2Path);
    raw2.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL)');
    raw2.exec('CREATE TABLE new_table (id INTEGER PRIMARY KEY)');
    raw2.close();

    const conn1 = DatabaseConnection.open(db1Path);
    const conn2 = DatabaseConnection.open(db2Path);
    const diff = diffSchemas(conn1, conn2);
    const sql = generateMigrationSql(diff, conn1);

    expect(sql).toContain('DROP TABLE IF EXISTS "old_table"');
    expect(sql).toContain('ALTER TABLE "users" ADD COLUMN "email" TEXT NOT NULL');
  });
});
