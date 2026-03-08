import { DatabaseConnection } from './connection';
import { quoteId } from './utils';
import type { TableInfo, ColumnInfo, IndexInfo, ForeignKeyInfo } from '../shared/messages';

export class SchemaInspector {
  constructor(private conn: DatabaseConnection) {}

  getTables(): TableInfo[] {
    const db = this.conn.getDb();
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all() as { name: string }[];

    return tables.map(t => ({
      name: t.name,
      type: 'table' as const,
      columns: this.getColumns(t.name),
      rowCount: this.getRowCount(t.name),
    }));
  }

  getViews(): TableInfo[] {
    const db = this.conn.getDb();
    const views = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='view' ORDER BY name"
    ).all() as { name: string }[];

    return views.map(v => ({
      name: v.name,
      type: 'view' as const,
      columns: this.getColumns(v.name),
      rowCount: 0,
    }));
  }

  getColumns(tableName: string): ColumnInfo[] {
    const db = this.conn.getDb();
    const columns = db.prepare(`PRAGMA table_info(${quoteId(tableName)})`).all() as Array<{
      name: string; type: string; notnull: number; dflt_value: string | null; pk: number;
    }>;

    return columns.map(c => ({
      name: c.name,
      type: c.type,
      notnull: c.notnull === 1,
      defaultValue: c.dflt_value,
      pk: c.pk > 0,
    }));
  }

  getIndexes(): IndexInfo[] {
    const db = this.conn.getDb();
    const indexes = db.prepare(
      "SELECT name, tbl_name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all() as { name: string; tbl_name: string }[];

    return indexes.map(idx => {
      const info = db.prepare(`PRAGMA index_info(${quoteId(idx.name)})`).all() as { name: string }[];
      const xinfo = db.prepare(`PRAGMA index_list(${quoteId(idx.tbl_name)})`).all() as { name: string; unique: number }[];
      const unique = xinfo.find(x => x.name === idx.name)?.unique === 1;

      return {
        name: idx.name,
        tableName: idx.tbl_name,
        unique: unique ?? false,
        columns: info.map(i => i.name),
      };
    });
  }

  getForeignKeys(): ForeignKeyInfo[] {
    const db = this.conn.getDb();
    const tables = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    ).all() as { name: string }[];

    const fks: ForeignKeyInfo[] = [];
    for (const table of tables) {
      const keys = db.prepare(`PRAGMA foreign_key_list(${quoteId(table.name)})`).all() as Array<{
        table: string; from: string; to: string;
      }>;
      for (const fk of keys) {
        fks.push({
          fromTable: table.name,
          fromColumn: fk.from,
          toTable: fk.table,
          toColumn: fk.to,
        });
      }
    }
    return fks;
  }

  private getRowCount(tableName: string): number {
    const db = this.conn.getDb();
    const result = db.prepare(`SELECT COUNT(*) as count FROM ${quoteId(tableName)}`).get() as { count: number };
    return result.count;
  }
}
