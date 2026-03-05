import { DatabaseConnection } from './connection';
import type { TableDefinition, SchemaChange } from '../shared/messages';

export class SchemaModifier {
  constructor(private conn: DatabaseConnection) {}

  createTable(definition: TableDefinition): void {
    const db = this.conn.getDb();
    const columnDefs = definition.columns.map(col => {
      const parts = [`"${col.name}"`, col.type];
      if (col.primaryKey) {
        parts.push('PRIMARY KEY');
        if (col.autoIncrement) parts.push('AUTOINCREMENT');
      }
      if (col.notNull) parts.push('NOT NULL');
      if (col.unique) parts.push('UNIQUE');
      if (col.defaultValue !== null) parts.push(`DEFAULT ${col.defaultValue}`);
      if (col.foreignKey) parts.push(`REFERENCES "${col.foreignKey.table}"("${col.foreignKey.column}")`);
      return parts.join(' ');
    });

    db.exec(`CREATE TABLE "${definition.name}" (${columnDefs.join(', ')})`);
  }

  dropTable(name: string): void {
    this.conn.getDb().exec(`DROP TABLE IF EXISTS "${name}"`);
  }

  dropView(name: string): void {
    this.conn.getDb().exec(`DROP VIEW IF EXISTS "${name}"`);
  }

  alterTable(table: string, changes: SchemaChange[]): void {
    const db = this.conn.getDb();
    for (const change of changes) {
      switch (change.type) {
        case 'addColumn': {
          if (!change.definition) break;
          const parts = [`"${change.definition.name}"`, change.definition.type];
          if (change.definition.notNull) parts.push('NOT NULL');
          if (change.definition.defaultValue !== null) parts.push(`DEFAULT ${change.definition.defaultValue}`);
          db.exec(`ALTER TABLE "${table}" ADD COLUMN ${parts.join(' ')}`);
          break;
        }
        case 'renameColumn': {
          if (!change.newName) break;
          db.exec(`ALTER TABLE "${table}" RENAME COLUMN "${change.column}" TO "${change.newName}"`);
          break;
        }
        case 'dropColumn': {
          db.exec(`ALTER TABLE "${table}" DROP COLUMN "${change.column}"`);
          break;
        }
      }
    }
  }

  createIndex(name: string, table: string, columns: string[], unique: boolean): void {
    const uniqueStr = unique ? 'UNIQUE ' : '';
    const colList = columns.map(c => `"${c}"`).join(', ');
    this.conn.getDb().exec(`CREATE ${uniqueStr}INDEX "${name}" ON "${table}" (${colList})`);
  }

  dropIndex(name: string): void {
    this.conn.getDb().exec(`DROP INDEX IF EXISTS "${name}"`);
  }
}
