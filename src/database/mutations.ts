import { DatabaseConnection } from './connection';
import { quoteId } from './utils';
import type { RowChange } from '../shared/messages';

export class DataMutator {
  constructor(private conn: DatabaseConnection) {}

  applyChanges(changes: RowChange[]): void {
    const db = this.conn.getDb();
    const transaction = db.transaction(() => {
      for (const change of changes) {
        switch (change.type) {
          case 'update': this.updateRow(change); break;
          case 'insert': this.insertRow(change); break;
          case 'delete': this.deleteRow(change); break;
        }
      }
    });
    transaction();
  }

  private updateRow(change: RowChange): void {
    const db = this.conn.getDb();
    if (!change.changes) return;

    const setClauses = Object.keys(change.changes).map(col => `${quoteId(col)} = ?`);
    const whereClause = Object.keys(change.primaryKey).map(col => `${quoteId(col)} = ?`);
    const values = [...Object.values(change.changes), ...Object.values(change.primaryKey)];

    db.prepare(`UPDATE ${quoteId(change.table)} SET ${setClauses.join(', ')} WHERE ${whereClause.join(' AND ')}`).run(...values);
  }

  private insertRow(change: RowChange): void {
    const db = this.conn.getDb();
    if (!change.row) return;

    const columns = Object.keys(change.row).map(c => quoteId(c));
    const placeholders = columns.map(() => '?');
    const values = Object.values(change.row);

    db.prepare(`INSERT INTO ${quoteId(change.table)} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`).run(...values);
  }

  private deleteRow(change: RowChange): void {
    const db = this.conn.getDb();
    const whereClause = Object.keys(change.primaryKey).map(col => `${quoteId(col)} = ?`);
    const values = Object.values(change.primaryKey);

    db.prepare(`DELETE FROM ${quoteId(change.table)} WHERE ${whereClause.join(' AND ')}`).run(...values);
  }
}
