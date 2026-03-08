import { DatabaseConnection } from './connection';
import { quoteId } from './utils';
import type { TableDefinition, SchemaChange } from '../shared/messages';

export class SchemaModifier {
  constructor(private conn: DatabaseConnection) {}

  createTable(definition: TableDefinition): void {
    const db = this.conn.getDb();
    const columnDefs = definition.columns.map(col => {
      const parts = [quoteId(col.name), col.type];
      if (col.primaryKey) {
        parts.push('PRIMARY KEY');
        if (col.autoIncrement) parts.push('AUTOINCREMENT');
      }
      if (col.notNull) parts.push('NOT NULL');
      if (col.unique) parts.push('UNIQUE');
      if (col.defaultValue !== null) parts.push(`DEFAULT ${col.defaultValue}`);
      if (col.foreignKey) parts.push(`REFERENCES ${quoteId(col.foreignKey.table)}(${quoteId(col.foreignKey.column)})`);
      return parts.join(' ');
    });

    db.exec(`CREATE TABLE ${quoteId(definition.name)} (${columnDefs.join(', ')})`);
  }

  dropTable(name: string): void {
    this.conn.getDb().exec(`DROP TABLE IF EXISTS ${quoteId(name)}`);
  }

  dropView(name: string): void {
    this.conn.getDb().exec(`DROP VIEW IF EXISTS ${quoteId(name)}`);
  }

  alterTable(table: string, changes: SchemaChange[]): void {
    const db = this.conn.getDb();
    for (const change of changes) {
      switch (change.type) {
        case 'addColumn': {
          if (!change.definition) break;
          const parts = [quoteId(change.definition.name), change.definition.type];
          if (change.definition.notNull) parts.push('NOT NULL');
          if (change.definition.defaultValue !== null) parts.push(`DEFAULT ${change.definition.defaultValue}`);
          db.exec(`ALTER TABLE ${quoteId(table)} ADD COLUMN ${parts.join(' ')}`);
          break;
        }
        case 'renameColumn': {
          if (!change.newName) break;
          db.exec(`ALTER TABLE ${quoteId(table)} RENAME COLUMN ${quoteId(change.column)} TO ${quoteId(change.newName)}`);
          break;
        }
        case 'dropColumn': {
          db.exec(`ALTER TABLE ${quoteId(table)} DROP COLUMN ${quoteId(change.column)}`);
          break;
        }
      }
    }
  }

  createIndex(name: string, table: string, columns: string[], unique: boolean): void {
    const uniqueStr = unique ? 'UNIQUE ' : '';
    const colList = columns.map(c => quoteId(c)).join(', ');
    this.conn.getDb().exec(`CREATE ${uniqueStr}INDEX ${quoteId(name)} ON ${quoteId(table)} (${colList})`);
  }

  dropIndex(name: string): void {
    this.conn.getDb().exec(`DROP INDEX IF EXISTS ${quoteId(name)}`);
  }
}
