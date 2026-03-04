import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SchemaInspector } from './schema';
import { DatabaseConnection } from './connection';
import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('SchemaInspector', () => {
  const testDbPath = path.join(os.tmpdir(), 'test-schema.db');
  let conn: DatabaseConnection;

  beforeEach(() => {
    const db = new Database(testDbPath);
    db.exec(`
      CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE);
      CREATE TABLE posts (id INTEGER PRIMARY KEY, title TEXT, user_id INTEGER REFERENCES users(id));
      CREATE INDEX idx_posts_user ON posts(user_id);
      CREATE VIEW user_posts AS SELECT u.name, p.title FROM users u JOIN posts p ON u.id = p.user_id;
      INSERT INTO users (name, email) VALUES ('Alice', 'a@b.com'), ('Bob', 'b@b.com');
    `);
    db.close();
    conn = DatabaseConnection.open(testDbPath);
  });

  afterEach(() => {
    DatabaseConnection.closeAll();
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  });

  it('lists all tables', () => {
    const inspector = new SchemaInspector(conn);
    const tables = inspector.getTables();
    expect(tables).toHaveLength(2);
    expect(tables.map(t => t.name)).toContain('users');
    expect(tables.map(t => t.name)).toContain('posts');
  });

  it('includes column info for tables', () => {
    const inspector = new SchemaInspector(conn);
    const tables = inspector.getTables();
    const users = tables.find(t => t.name === 'users')!;
    expect(users.columns).toHaveLength(3);
    expect(users.columns[0]).toMatchObject({ name: 'id', pk: true });
    expect(users.columns[1]).toMatchObject({ name: 'name', notnull: true });
  });

  it('includes row count', () => {
    const inspector = new SchemaInspector(conn);
    const tables = inspector.getTables();
    const users = tables.find(t => t.name === 'users')!;
    expect(users.rowCount).toBe(2);
  });

  it('lists views', () => {
    const inspector = new SchemaInspector(conn);
    const views = inspector.getViews();
    expect(views).toHaveLength(1);
    expect(views[0].name).toBe('user_posts');
  });

  it('lists indexes', () => {
    const inspector = new SchemaInspector(conn);
    const indexes = inspector.getIndexes();
    const userIdx = indexes.find(i => i.name === 'idx_posts_user');
    expect(userIdx).toBeDefined();
    expect(userIdx!.tableName).toBe('posts');
    expect(userIdx!.columns).toContain('user_id');
  });

  it('lists foreign keys', () => {
    const inspector = new SchemaInspector(conn);
    const fks = inspector.getForeignKeys();
    expect(fks).toHaveLength(1);
    expect(fks[0]).toMatchObject({
      fromTable: 'posts',
      fromColumn: 'user_id',
      toTable: 'users',
      toColumn: 'id',
    });
  });
});
