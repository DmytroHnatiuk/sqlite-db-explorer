import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SchemaModifier } from './schemaModifier';
import { DatabaseConnection } from './connection';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('SchemaModifier', () => {
  const testDbPath = path.join(os.tmpdir(), 'test-schema-mod.db');
  let conn: DatabaseConnection;

  beforeEach(() => {
    const db = new Database(testDbPath);
    db.exec('CREATE TABLE existing (id INTEGER PRIMARY KEY, name TEXT)');
    db.close();
    conn = DatabaseConnection.open(testDbPath);
  });

  afterEach(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  it('creates a table', () => {
    const modifier = new SchemaModifier(conn);
    modifier.createTable({
      name: 'users',
      columns: [
        { name: 'id', type: 'INTEGER', primaryKey: true, autoIncrement: true, notNull: false, unique: false, defaultValue: null, foreignKey: null },
        { name: 'name', type: 'TEXT', primaryKey: false, autoIncrement: false, notNull: true, unique: false, defaultValue: null, foreignKey: null },
      ],
    });
    const tables = conn.getDb().prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").all();
    expect(tables).toHaveLength(1);
  });

  it('drops a table', () => {
    const modifier = new SchemaModifier(conn);
    modifier.dropTable('existing');
    const tables = conn.getDb().prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='existing'").all();
    expect(tables).toHaveLength(0);
  });

  it('adds a column', () => {
    const modifier = new SchemaModifier(conn);
    modifier.alterTable('existing', [
      { type: 'addColumn', column: 'email', definition: { name: 'email', type: 'TEXT', primaryKey: false, autoIncrement: false, notNull: false, unique: false, defaultValue: null, foreignKey: null } },
    ]);
    const cols = conn.getDb().prepare('PRAGMA table_info("existing")').all() as any[];
    expect(cols.map(c => c.name)).toContain('email');
  });

  it('creates an index', () => {
    const modifier = new SchemaModifier(conn);
    modifier.createIndex('idx_name', 'existing', ['name'], false);
    const indexes = conn.getDb().prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_name'").all();
    expect(indexes).toHaveLength(1);
  });

  it('drops an index', () => {
    conn.getDb().exec('CREATE INDEX idx_test ON existing(name)');
    const modifier = new SchemaModifier(conn);
    modifier.dropIndex('idx_test');
    const indexes = conn.getDb().prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_test'").all();
    expect(indexes).toHaveLength(0);
  });
});
